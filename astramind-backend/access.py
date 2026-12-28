"""
access.py — Who may call the API, and which repositories they may touch

require_access is attached in main.py to every router except auth and contact.
It needs a signed-in GitHub user, and it checks that every repository or
conversation the request names belongs to that user. Anything else is a 404,
so callers cannot find out which ids exist.
"""

from __future__ import annotations

import hashlib
import os
import time
from typing import Any, Dict, List, Tuple

import httpx
from fastapi import HTTPException, Request

from database_client import db

COOKIE_NAME = "astramind_pat"
LOGIN_CACHE_SECONDS = 300  # a token revoked on GitHub stops working here within 5 minutes
_logins: Dict[str, Tuple[str, float]] = {}  # sha256(PAT) → (GitHub login, expiry)


async def current_login(request: Request) -> str:
    """Return the GitHub login behind the session cookie, or raise 401."""
    pat = request.cookies.get(COOKIE_NAME)
    if not pat:
        raise HTTPException(status_code=401, detail="Sign in with GitHub to continue.")

    key = hashlib.sha256(pat.encode()).hexdigest()
    now = time.monotonic()
    cached = _logins.get(key)
    if cached and cached[1] > now:
        return cached[0]

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            gh_resp = await client.get(
                "https://api.github.com/user",
                headers={
                    "Authorization": f"token {pat}",
                    "Accept": "application/vnd.github+json",
                },
            )
    except httpx.HTTPError:
        raise HTTPException(status_code=503, detail="Could not reach GitHub to check your session. Try again.")
    if gh_resp.status_code == 401:
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    if gh_resp.status_code != 200:
        raise HTTPException(status_code=503, detail="GitHub could not check your session. Try again.")

    for old in [k for k, (_, expiry) in _logins.items() if expiry <= now]:
        del _logins[old]
    login = gh_resp.json()["login"]
    _logins[key] = (login, now + LOGIN_CACHE_SECONDS)
    return login


REPO_KEYS = ("repo_id",)
CONVERSATION_KEYS = ("conv_id", "conversation_id")


async def _named_ids(request: Request, keys: tuple) -> List[str]:
    """Collect the values of `keys` from the path, the query string and the JSON body."""
    body: Any = None
    if request.method in ("POST", "PUT", "PATCH"):
        try:
            body = await request.json()  # Starlette caches this, so the route sees the same body
        except ValueError:
            body = None  # FastAPI rejects a malformed body itself
    found: List[Any] = []
    for key in keys:
        found.append(request.path_params.get(key))
        found.extend(request.query_params.getlist(key))
        if isinstance(body, dict):
            found.append(body.get(key))
    return [v for v in found if isinstance(v, str) and v]


def owns(repo: Dict[str, Any] | None, login: str) -> bool:
    """GitHub logins are case-insensitive. A repository without an owner belongs to nobody."""
    return bool(repo) and (repo.get("github_user") or "").lower() == login.lower()


async def require_access(request: Request) -> None:
    login = await current_login(request)
    request.state.login = login

    for repo_id in await _named_ids(request, REPO_KEYS):
        if not owns(await db.get_repository(repo_id), login):
            raise HTTPException(status_code=404, detail=f"Repository {repo_id} not found.")

    for conv_id in await _named_ids(request, CONVERSATION_KEYS):
        conv = await db.get_conversation(conv_id)
        if conv is None or not owns(await db.get_repository(conv["repo_id"]), login):
            raise HTTPException(status_code=404, detail=f"Conversation {conv_id} not found.")


def has_source(repo: Dict[str, Any]) -> bool:
    """True if the repository's files are on disk. A leftover .git folder alone does not count."""
    try:
        return any(name != ".git" for name in os.listdir(repo.get("repo_path") or ""))
    except OSError:
        return False


def require_source(repo: Dict[str, Any]) -> None:
    """Stop tools that read files from reporting "nothing found" when there was nothing to read."""
    if not has_source(repo):
        raise HTTPException(
            status_code=409,
            detail="The files of this repository are not on the server, so there is nothing to check. "
                   "Index it again to use this tool.",
        )
