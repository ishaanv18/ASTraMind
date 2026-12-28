// A small parser for one line of Python. It names nodes the way tree-sitter does and,
// like tree-sitter, never throws: anything it cannot place goes under an ERROR node.

const TOKEN = /\s+|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?)|(\d+(?:\.\d+)?)|([A-Za-z_]\w*)|(->|==|!=|<=|>=|\*\*|\/\/|[^\s\w])/y;
const KEYWORDS = new Set(['async', 'def', 'return', 'if', 'else', 'for', 'in', 'await', 'raise', 'not', 'and', 'or', 'is', 'import', 'from', 'while', 'class', 'None', 'True', 'False']);

export function tokenize(src) {
  const out = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const start = TOKEN.lastIndex;
    const m = TOKEN.exec(src);
    if (!m) break;
    const [text, str, num, word, op] = m;
    if (str) out.push({ kind: 'string', text, start });
    else if (num) out.push({ kind: num.includes('.') ? 'float' : 'integer', text, start });
    else if (word) out.push({ kind: KEYWORDS.has(word) ? 'keyword' : 'identifier', text, start });
    else if (op) out.push({ kind: 'punct', text, start });
  }
  return out.map((t, index) => ({ ...t, index, end: t.start + t.text.length }));
}

const BINARY = { or: 1, and: 2, in: 4, is: 4, '==': 4, '!=': 4, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 6, '-': 6, '*': 7, '/': 7, '//': 7, '%': 7, '**': 9 };

export function parse(src) {
  const toks = tokenize(src);
  let i = 0;
  const peek = () => toks[i]?.text;
  const isStr = () => toks[i]?.kind === 'string';
  const at = (t) => !isStr() && peek() === t;
  const leaf = () => { const t = toks[i++]; return { type: t.kind, token: t, children: [] }; };
  const node = (type, children) => ({ type, children: children.filter(Boolean) });
  const eat = (t) => (at(t) ? leaf() : null);

  const list = (close) => {
    const kids = [leaf()];
    while (i < toks.length && !at(close)) {
      if (at(',')) { kids.push(leaf()); continue; }
      const before = i;
      let item = expr(0);
      if (item && at('=')) item = node('keyword_argument', [item, leaf(), expr(0)]);
      else if (item && at(':')) item = node('typed_parameter', [item, leaf(), expr(0)]);
      kids.push(item);
      if (i === before) kids.push(node('ERROR', [leaf()]));
    }
    kids.push(eat(close));
    return kids;
  };

  const atom = () => {
    const t = toks[i];
    if (!t) return null;
    if (at('(')) return node('parenthesized', list(')'));
    if (at('[')) return node('list', list(']'));
    if (at('{')) return node('dictionary', list('}'));
    if (at('await')) return node('await', [leaf(), expr(8)]);
    if (at('not')) return node('not_operator', [leaf(), expr(3)]);
    if (at('-')) return node('unary_operator', [leaf(), expr(8)]);
    if (t.kind === 'punct') return null;
    if (t.kind === 'keyword' && !['None', 'True', 'False'].includes(t.text)) return null;
    return leaf();
  };

  function expr(min) {
    let left = atom();
    if (!left) return null;
    for (;;) {
      if (at('(')) left = node('call', [left, node('argument_list', list(')'))]);
      else if (at('.')) left = node('attribute', [left, leaf(), toks[i] && toks[i].kind !== 'punct' ? leaf() : null]);
      else if (at('[')) left = node('subscript', [left, ...list(']')]);
      else {
        const p = !isStr() && BINARY[peek()];
        if (!p || p <= min) break;
        const type = p <= 2 ? 'boolean_operator' : p === 4 ? 'comparison' : 'binary_operator';
        left = node(type, [left, leaf(), expr(p)]);
      }
    }
    return left;
  }

  function statement() {
    if (at('async') || at('def')) {
      const kids = [eat('async'), eat('def')];
      if (toks[i]?.kind === 'identifier') kids.push(leaf());
      if (at('(')) kids.push(node('parameters', list(')')));
      if (at('->')) kids.push(leaf(), expr(0));
      kids.push(eat(':'), block());
      return node('function_definition', kids);
    }
    if (at('if') || at('while')) {
      const type = `${peek()}_statement`;
      return node(type, [leaf(), expr(0), eat(':'), block()]);
    }
    if (at('for')) return node('for_statement', [leaf(), expr(4), eat('in'), expr(0), eat(':'), block()]);
    if (at('return')) return node('return_statement', [leaf(), expr(0)]);
    if (at('raise')) return node('raise_statement', [leaf(), expr(0)]);
    if (at('import')) return node('import_statement', [leaf(), expr(0)]);
    if (at('from')) return node('import_from', [leaf(), expr(0), eat('import'), expr(0)]);
    const left = expr(0);
    if (left && at('=')) return node('assignment', [left, leaf(), expr(0)]);
    return left;
  }
  function block() { return i < toks.length ? node('block', [statement()]) : null; }

  const kids = [];
  while (i < toks.length) {
    const before = i;
    kids.push(statement());
    if (i === before) kids.push(node('ERROR', [leaf()]));
  }
  return { root: node('module', kids), tokens: toks };
}

// Trunk at the bottom, tokens at the top. x is in characters, y runs from 0 (token) to 1 (trunk).
export function layout(root) {
  const nodes = [];
  const measure = (n, parentId, path) => {
    n.id = path;
    if (n.token) {
      Object.assign(n, { h: 0, x: (n.token.start + n.token.end) / 2, leaves: 1, parentId });
    } else {
      n.children.forEach((c, k) => measure(c, path, `${path}.${k}`));
      const ks = n.children;
      Object.assign(n, {
        h: ks.length ? Math.max(...ks.map((k) => k.h)) + 1 : 1,
        x: ks.length ? ks.reduce((s, k) => s + k.x * k.leaves, 0) / ks.reduce((s, k) => s + k.leaves, 0) : 0,
        leaves: ks.reduce((s, k) => s + k.leaves, 0) || 1,
        parentId,
      });
    }
    nodes.push(n);
  };
  measure(root, null, 'r');
  const max = root.h || 1;
  nodes.forEach((n) => { n.y = n.h / max; });
  return { nodes, byId: Object.fromEntries(nodes.map((n) => [n.id, n])), max };
}
