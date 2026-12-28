"""
routers/deps.py — Dependency Risk Radar (Feature 5)
POST /api/v1/deps/analyze — parse deps, fetch metadata, CVE check, stream AI risk report
"""

from __future__ import annotations

import asyncio
import logging
import re
from datetime import date
from typing import Any, Dict, List, Optional, Tuple

import httpx
from fastapi import APIRouter, HTTPException
from ai_client import ai
from config import settings
from database_client import db
from models.schemas import DependencyInfo, DepsAnalyzeRequest, DepsAnalyzeResponse
from parser.tree_sitter_parser import CodeParser

router = APIRouter()
logger = logging.getLogger("astramind.routers.deps")

DEPS_ANALYSIS_SYSTEM = (
    "Dependency security expert. Be CONCISE. Use bullet points only, no prose.\n\n"
    "## Risk Score\n"
    "Score: X/100\nReason: one sentence max.\n\n"
    "## Real CVEs Found\n"
    "Only list CVEs that appear in the report above. Format: `CVE-ID | package@version | severity | fix: upgrade to X`\n"
    "If no CVEs in report, write: No CVEs found in OSV database for these packages.\n\n"
    "## Upgrade Recommendations\n"
    "For each OUTDATED package: `package: current -> latest (action)`\n\n"
    "## Action Plan\n"
    "1. [step]\n2. [step]\n3. [step]"
)



# ══════════════════════════════════════════════════════════════════════════════
# Dependency file parsers
# ══════════════════════════════════════════════════════════════════════════════

def _parse_requirements_txt(content: str) -> List[Tuple[str, Optional[str]]]:
    """Parse requirements.txt → [(package_name, version_or_None)]."""
    deps: List[Tuple[str, Optional[str]]] = []
    for line in content.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or line.startswith("-"):
            continue
        # Handle: package==1.0, package>=1.0, package~=1.0, package
        match = re.match(r"^([A-Za-z0-9_\-\.]+)\s*(?:[><=!~^]+\s*([^\s;#]+))?", line)
        if match:
            name = match.group(1).strip()
            version = match.group(2).strip() if match.group(2) else None
            # Clean semver operators
            if version:
                version = re.sub(r"^[><=!~^]+", "", version).strip()
            deps.append((name, version))
    return deps


def _parse_package_json(content: str) -> List[Tuple[str, Optional[str]]]:
    """Parse package.json → [(package_name, version_or_None)]."""
    import json as json_mod
    deps: List[Tuple[str, Optional[str]]] = []
    try:
        data = json_mod.loads(content)
    except json_mod.JSONDecodeError:
        return deps

    for section in ("dependencies", "devDependencies", "peerDependencies"):
        for name, version in data.get(section, {}).items():
            clean = re.sub(r"^[><=!~^]", "", str(version)).strip()
            deps.append((name, clean or None))
    return deps


def _parse_pyproject_toml(content: str) -> List[Tuple[str, Optional[str]]]:
    """Parse pyproject.toml → [(package_name, version_or_None)]."""
    deps: List[Tuple[str, Optional[str]]] = []
    # Match lines like: package = ">=1.0" or package = {version = "^1.0"}
    simple = re.findall(r'^([A-Za-z0-9_\-\.]+)\s*=\s*"([^"]+)"', content, re.MULTILINE)
    for name, version in simple:
        if name in ("name", "version", "description", "authors", "readme", "python"):
            continue
        clean = re.sub(r"^[><=!~^]+", "", version).strip()
        deps.append((name, clean or None))
    return deps


def _parse_pom_xml(content: str) -> List[Tuple[str, Optional[str]]]:
    """Parse Maven pom.xml → [(groupId:artifactId, version_or_None)]. OSV needs both parts."""
    deps: List[Tuple[str, Optional[str]]] = []
    # Extract <dependency> blocks
    dep_blocks = re.findall(r'<dependency>(.*?)</dependency>', content, re.DOTALL)
    for block in dep_blocks:
        group_match = re.search(r'<groupId>([^<]+)</groupId>', block)
        artifact_match = re.search(r'<artifactId>([^<]+)</artifactId>', block)
        version_match = re.search(r'<version>([^<]+)</version>', block)
        if group_match and artifact_match:
            name = f"{group_match.group(1).strip()}:{artifact_match.group(1).strip()}"
            version = version_match.group(1).strip() if version_match else None
            deps.append((name, version))
    return deps


def _auto_parse(content: str, file_type: Optional[str]) -> Tuple[List[Tuple[str, Optional[str]]], str]:
    """Auto-detect format and parse. Returns (dependencies, file_type)."""
    if not file_type:
        # Heuristic detection
        if '"dependencies"' in content or '"devDependencies"' in content:
            file_type = "package_json"
        elif "[tool.poetry" in content or "[project]" in content:
            file_type = "pyproject"
        elif "<artifactId>" in content or "<dependency>" in content:
            file_type = "pom"
        else:
            file_type = "requirements"

    if file_type == "package_json":
        return _parse_package_json(content), file_type
    elif file_type == "pyproject":
        return _parse_pyproject_toml(content), file_type
    elif file_type == "pom":
        return _parse_pom_xml(content), file_type
    return _parse_requirements_txt(content), file_type


# ══════════════════════════════════════════════════════════════════════════════
# External API calls (all free, no auth)
# ══════════════════════════════════════════════════════════════════════════════

async def _fetch_pypi_info(client: httpx.AsyncClient, name: str) -> Dict[str, Any]:
    """Fetch latest version, license, last release date from PyPI JSON API."""
    try:
        resp = await client.get(
            f"https://pypi.org/pypi/{name}/json",
            timeout=8.0,
        )
        if resp.status_code != 200:
            return {}
        data = resp.json()
        info = data.get("info", {})
        releases = data.get("releases", {})
        # Get date of latest version upload
        latest = info.get("version", "")
        last_date = ""
        if latest and latest in releases:
            release_files = releases[latest]
            if release_files:
                last_date = release_files[0].get("upload_time", "")[:10]
        return {
            "latest_version": latest,
            "license": info.get("license") or "unknown",
            "last_release_date": last_date,
        }
    except Exception as exc:
        logger.debug("PyPI fetch failed for %s: %s", name, exc)
        return {}


async def _fetch_npm_info(client: httpx.AsyncClient, name: str) -> Dict[str, Any]:
    """Fetch latest version, license, last modified from npm registry."""
    try:
        resp = await client.get(
            f"https://registry.npmjs.org/{name}",
            timeout=8.0,
        )
        if resp.status_code != 200:
            return {}
        data = resp.json()
        dist_tags = data.get("dist-tags", {})
        latest = dist_tags.get("latest", "")
        time_data = data.get("time", {})
        last_date = ""
        if latest and latest in time_data:
            last_date = time_data[latest][:10]
        versions = data.get("versions", {})
        license_info = "unknown"
        if latest and latest in versions:
            license_info = versions[latest].get("license", "unknown")
        return {
            "latest_version": latest,
            "license": str(license_info),
            "last_release_date": last_date,
        }
    except Exception as exc:
        logger.debug("npm fetch failed for %s: %s", name, exc)
        return {}


async def _fetch_maven_info(client: httpx.AsyncClient, name: str) -> Dict[str, Any]:
    """Fetch latest version and metadata from Maven Central for groupId:artifactId."""
    group_id, artifact_id = name.split(":", 1)
    try:
        resp = await client.get(
            f"https://search.maven.org/solrsearch/select?q=g:%22{group_id}%22+AND+a:%22{artifact_id}%22&rows=1&wt=json",
            timeout=8.0,
        )
        if resp.status_code != 200:
            return {}
        data = resp.json()
        docs = data.get("response", {}).get("docs", [])
        if not docs:
            return {}
        doc = docs[0]
        return {
            "latest_version": doc.get("latestVersion", ""),
            "license": doc.get("p", "unknown"),
            "last_release_date": "",
        }
    except Exception as exc:
        logger.debug("Maven Central fetch failed for %s: %s", name, exc)
        return {}


SEVERITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN"]  # worst first

_CVSS_WEIGHTS = {
    "AV": {"N": 0.85, "A": 0.62, "L": 0.55, "P": 0.2},
    "AC": {"L": 0.77, "H": 0.44},
    "UI": {"N": 0.85, "R": 0.62},
    "C": {"H": 0.56, "L": 0.22, "N": 0.0},
    "I": {"H": 0.56, "L": 0.22, "N": 0.0},
    "A": {"H": 0.56, "L": 0.22, "N": 0.0},
}


def _cvss3_score(vector: str) -> float:
    """Base score of a CVSS v3 vector, by the formula in section 7.1 of the specification."""
    m = dict(part.split(":", 1) for part in vector.split("/"))
    w = {k: table[m[k]] for k, table in _CVSS_WEIGHTS.items()}
    changed = m["S"] == "C"
    privileges = ({"N": 0.85, "L": 0.68, "H": 0.5} if changed else {"N": 0.85, "L": 0.62, "H": 0.27})[m["PR"]]

    iss = 1 - (1 - w["C"]) * (1 - w["I"]) * (1 - w["A"])
    impact = 7.52 * (iss - 0.029) - 3.25 * (iss - 0.02) ** 15 if changed else 6.42 * iss
    if impact <= 0:
        return 0.0
    total = impact + 8.22 * w["AV"] * w["AC"] * privileges * w["UI"]
    if changed:
        total *= 1.08
    # The specification rounds up to one decimal, using integers to avoid float noise
    scaled = round(min(total, 10) * 100_000)
    return scaled / 100_000 if scaled % 10_000 == 0 else (scaled // 10_000 + 1) / 10


def _severity(vuln: Dict[str, Any]) -> str:
    """Severity from the CVSS v3 vector, else the database's own rating, else UNKNOWN."""
    for sev in vuln.get("severity") or []:
        if sev.get("type") == "CVSS_V3":
            try:
                score = _cvss3_score(sev["score"])
            except (KeyError, ValueError):
                break
            return "CRITICAL" if score >= 9 else "HIGH" if score >= 7 else "MEDIUM" if score >= 4 else "LOW"
    rating = str((vuln.get("database_specific") or {}).get("severity", "")).upper()
    rating = "MEDIUM" if rating == "MODERATE" else rating
    return rating if rating in SEVERITIES else "UNKNOWN"


def _merge_advisories(vulns: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """One entry per vulnerability, worst first. OSV lists the same one under PYSEC and GHSA ids."""
    merged: List[Dict[str, Any]] = []
    by_id: Dict[str, Dict[str, Any]] = {}
    for v in vulns:
        ids = [v.get("id", ""), *(v.get("aliases") or [])]
        summary = (v.get("summary") or v.get("details") or "")[:200]
        severity = _severity(v)
        entry = next((by_id[i] for i in ids if i in by_id), None)
        if entry is None:
            entry = {
                "id": v.get("id", ""),
                "cve_ids": [],
                "severity": severity,
                "summary": summary,
                "published": (v.get("published") or "")[:10],
            }
            merged.append(entry)
        elif SEVERITIES.index(severity) < SEVERITIES.index(entry["severity"]):
            entry["severity"] = severity
        entry["summary"] = entry["summary"] or summary
        entry["cve_ids"] += [i for i in ids if i.startswith("CVE-") and i not in entry["cve_ids"]]
        by_id.update({i: entry for i in ids})
    return sorted(merged, key=lambda e: SEVERITIES.index(e["severity"]))


async def _check_cves(
    client: httpx.AsyncClient, name: str, version: Optional[str], ecosystem: str
) -> Optional[List[Dict[str, Any]]]:
    """
    Query OSV.dev for known vulnerabilities of a package.
    Returns None if the check could not be made, which is not the same as finding nothing.
    """
    payload: Dict[str, Any] = {"package": {"name": name, "ecosystem": ecosystem}}
    if version:
        payload["version"] = version
    vulns: List[Dict[str, Any]] = []
    try:
        while True:
            resp = await client.post("https://api.osv.dev/v1/query", json=payload, timeout=8.0)
            resp.raise_for_status()
            data = resp.json()
            vulns += data.get("vulns", [])
            if not data.get("next_page_token"):
                return _merge_advisories(vulns)
            payload["page_token"] = data["next_page_token"]
    except Exception as exc:
        logger.warning("[DEPS] OSV check failed for %s: %s", name, exc)
        return None


def _plain_version(spec: Optional[str]) -> Optional[str]:
    """'2.0,<3' → '2.0'. None for '*', 'latest', '${property}' and other specs without a version."""
    match = re.match(r"[\^~><=!v\s]*(\d[\w.+!-]*)", spec or "")
    return match.group(1) if match else None


async def _lookup(
    client: httpx.AsyncClient, name: str, spec: Optional[str], file_type: str
) -> DependencyInfo:
    """Registry metadata and advisories for one package."""
    fetch, ecosystem = {
        "package_json": (_fetch_npm_info, "npm"),
        "pom": (_fetch_maven_info, "Maven"),
    }.get(file_type, (_fetch_pypi_info, "PyPI"))

    version = _plain_version(spec)
    if version:
        meta, cves = await asyncio.gather(
            fetch(client, name), _check_cves(client, name, version, ecosystem)
        )
    else:
        # Not pinned: an install would get the latest version, so check that one
        meta = await fetch(client, name)
        cves = await _check_cves(client, name, meta.get("latest_version"), ecosystem)

    last_release = meta.get("last_release_date") or None
    days_since: Optional[int] = None
    if last_release:
        try:
            days_since = (date.today() - date.fromisoformat(last_release)).days
        except ValueError:
            pass

    return DependencyInfo(
        name=name,
        current_version=spec,
        latest_version=meta.get("latest_version"),
        license=meta.get("license"),
        last_release_date=last_release,
        cves=cves or [],
        cves_checked=cves is not None,
        days_since_release=days_since,
    )


async def _lookup_all(deps: List[Tuple[str, Optional[str]]], file_type: str) -> List[DependencyInfo]:
    async with httpx.AsyncClient(
        headers={"User-Agent": "astramind/1.0"},
        follow_redirects=True,
    ) as client:
        return list(await asyncio.gather(*(_lookup(client, n, v, file_type) for n, v in deps)))


# ══════════════════════════════════════════════════════════════════════════════
# Endpoint
# ══════════════════════════════════════════════════════════════════════════════

@router.post(
    "/deps/analyze",
    summary="Dependency risk analysis: CVEs, outdated packages, AI risk report (SSE)",
)
async def analyze_dependencies(request: DepsAnalyzeRequest):
    """
    Parses a requirements.txt / package.json / pyproject.toml,
    fetches live metadata from PyPI/npm, checks OSV.dev for CVEs,
    then streams an AI risk report with:
    - Overall risk score 0-100
    - Top 3 critical CVEs to fix immediately
    - Replacement packages for risky deps
    - Safe auto-upgrade candidates
    """
    logger.info(
        "[DEPS] repo_id=%s file_type=%s content_len=%s",
        request.repo_id,
        request.file_type,
        len(request.file_content or ""),
    )

    # Resolve file content
    dep_content: Optional[str] = request.file_content
    file_type: Optional[str] = request.file_type

    if not dep_content and request.repo_id:
        # Try to auto-detect dependency file in indexed repo
        try:
            repo = await db.get_repository(request.repo_id)
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Database error: {exc}")
        if repo is None:
            raise HTTPException(status_code=404, detail=f"Repository {request.repo_id} not found.")

        repo_path = repo.get("repo_path", "")
        CANDIDATE_FILES = [
            ("requirements.txt", "requirements"),
            ("requirements/base.txt", "requirements"),
            ("package.json", "package_json"),
            ("pyproject.toml", "pyproject"),
        ]
        import os
        for fname, ftype in CANDIDATE_FILES:
            fpath = CodeParser.resolve(repo_path, fname)
            if fpath and os.path.exists(fpath):
                try:
                    with open(fpath, "r", encoding="utf-8") as fh:
                        dep_content = fh.read()
                    file_type = ftype
                    logger.info("[DEPS] Auto-detected: %s (%s)", fname, ftype)
                    break
                except OSError:
                    continue

    if not dep_content:
        raise HTTPException(
            status_code=422,
            detail="Provide file_content or a repo_id with an indexed repository containing a dependency file.",
        )

    # Parse dependencies
    raw_deps, file_type = _auto_parse(dep_content, file_type)
    if not raw_deps:
        raise HTTPException(
            status_code=400,
            detail="No dependencies found in the provided file content.",
        )

    # Cap at 30 packages to stay within free rate limits
    raw_deps = raw_deps[:30]
    logger.info("[DEPS] Fetching metadata for %d packages...", len(raw_deps))

    dep_infos = await _lookup_all(raw_deps, file_type)

    # Build report for AI
    report_lines = [f"# Dependency Report ({len(dep_infos)} packages)\n"]
    for dep in dep_infos:
        cve_summary = ""
        if dep.cves:
            cve_summary = f" | ⚠ {len(dep.cves)} CVE(s), worst first: " + ", ".join(
                f"{c['id']}({c['severity']})" for c in dep.cves[:3]
            )
        elif not dep.cves_checked:
            cve_summary = " | CVE CHECK FAILED, status unknown"
        outdated = ""
        if dep.current_version and dep.latest_version and dep.current_version != dep.latest_version:
            outdated = f" | OUTDATED: {dep.current_version} → {dep.latest_version}"
        abandoned = ""
        if dep.days_since_release and dep.days_since_release > 365:
            abandoned = f" | STALE: {dep.days_since_release}d since last release"

        report_lines.append(
            f"- **{dep.name}** {dep.current_version or 'unpinned'}"
            f" | License: {dep.license or 'unknown'}"
            + outdated
            + abandoned
            + cve_summary
        )

    report_text = "\n".join(report_lines)
    user_prompt = (
        f"{report_text}\n\n"
        "Provide your risk assessment now."
    )

    logger.info(
        "[DEPS] Metadata collected. CVE packages: %d. Calling AI.",
        sum(1 for d in dep_infos if d.cves),
    )

    try:
        ai_analysis = await ai.call(DEPS_ANALYSIS_SYSTEM, user_prompt, max_tokens=900)
    except Exception as exc:
        ai_analysis = f"AI analysis failed: {exc}"

    return {
        "dependencies": [d.model_dump() for d in dep_infos],
        "total": len(dep_infos),
        "cve_count": sum(len(d.cves) for d in dep_infos),
        "unchecked_count": sum(not d.cves_checked for d in dep_infos),
        "analysis": ai_analysis,
    }


@router.post(
    "/deps/metadata",
    response_model=DepsAnalyzeResponse,
    summary="Get raw dependency metadata without AI analysis",
)
async def get_deps_metadata(request: DepsAnalyzeRequest) -> DepsAnalyzeResponse:
    """
    Returns parsed dependency information (versions, licenses, CVEs, staleness)
    without streaming. Useful for populating a dashboard table.
    """
    logger.info("[DEPS/META] Fetching raw metadata only.")

    dep_content = request.file_content
    if not dep_content:
        raise HTTPException(status_code=422, detail="file_content is required for this endpoint.")

    raw_deps, file_type = _auto_parse(dep_content, request.file_type)
    raw_deps = raw_deps[:30]
    if not raw_deps:
        raise HTTPException(status_code=400, detail="No dependencies found.")

    dep_infos = await _lookup_all(raw_deps, file_type)
    return DepsAnalyzeResponse(dependencies=dep_infos, total=len(dep_infos))
