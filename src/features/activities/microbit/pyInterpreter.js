/**
 * A small MicroPython interpreter for the Micro:bit Robot Lab.
 *
 * It runs the subset of Python a learner meets in the lab: numbers, strings,
 * lists, booleans, variables, arithmetic and comparisons, if/elif/else,
 * while, for ... in range(...), def/return, break/continue/pass, and calls,
 * attributes and indexing. Errors are reported like Python reports them
 * (SyntaxError, IndentationError, NameError, ...) with a line number, so the
 * hint system can explain them.
 *
 * Execution is a generator: every statement costs a little simulated time,
 * and sleep() yields, so the robot simulator can interleave the program with
 * physics and a `while True:` loop never freezes the browser.
 */

export class PyError extends Error {
  constructor(kind, message, line, extra = {}) {
    super(message);
    this.kind = kind; // SyntaxError | IndentationError | NameError | TypeError | ...
    this.line = line;
    Object.assign(this, extra);
  }
}

// ---------------------------------------------------------------------------
// Lexer
// ---------------------------------------------------------------------------
const KEYWORDS = new Set(['if', 'elif', 'else', 'while', 'for', 'in', 'def', 'return', 'break', 'continue', 'pass',
  'and', 'or', 'not', 'True', 'False', 'None', 'import', 'from', 'as', 'global', 'is']);
const OPS = ['**=', '//=', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '//', '**',
  '+', '-', '*', '/', '%', '<', '>', '=', '(', ')', '[', ']', ',', ':', '.', ';', '{', '}'];

export function tokenize(source) {
  const tokens = [];
  const lines = source.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const indents = [0];
  let depth = 0; // bracket depth: newlines inside brackets are ignored

  lines.forEach((text, i) => {
    const line = i + 1;
    let pos = 0;
    if (depth === 0) {
      const stripped = text.replace(/#.*$/, '');
      if (!stripped.trim()) return; // blank or comment-only line
      const indent = text.match(/^ */)[0].length;
      if (indent > indents[indents.length - 1]) {
        indents.push(indent);
        tokens.push({ type: 'INDENT', line });
      } else {
        while (indent < indents[indents.length - 1]) {
          indents.pop();
          tokens.push({ type: 'DEDENT', line });
        }
        if (indent !== indents[indents.length - 1]) {
          throw new PyError('IndentationError', 'unindent does not match any outer indentation level', line);
        }
      }
      pos = indent;
    }
    while (pos < text.length) {
      const ch = text[pos];
      if (ch === ' ') { pos += 1; continue; }
      if (ch === '#') break;
      const col = pos + 1;
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(text[pos + 1] || ''))) {
        const m = text.slice(pos).match(/^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/);
        tokens.push({ type: 'NUMBER', value: Number(m[0]), isFloat: /[.eE]/.test(m[0]), line, col });
        pos += m[0].length;
        continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        const m = text.slice(pos).match(/^[A-Za-z_][A-Za-z0-9_]*/);
        tokens.push({ type: KEYWORDS.has(m[0]) ? 'KW' : 'NAME', value: m[0], line, col });
        pos += m[0].length;
        continue;
      }
      if (ch === '"' || ch === "'") {
        let j = pos + 1; let value = '';
        while (j < text.length && text[j] !== ch) {
          if (text[j] === '\\' && j + 1 < text.length) {
            const n = text[j + 1];
            value += n === 'n' ? '\n' : n === 't' ? '\t' : n;
            j += 2;
          } else { value += text[j]; j += 1; }
        }
        if (j >= text.length) throw new PyError('SyntaxError', 'unterminated string literal', line, { col, hint: 'string' });
        tokens.push({ type: 'STRING', value, line, col });
        pos = j + 1;
        continue;
      }
      const op = OPS.find((o) => text.startsWith(o, pos));
      if (!op) throw new PyError('SyntaxError', `invalid character '${ch}'`, line, { col });
      if (op === '(' || op === '[' || op === '{') depth += 1;
      if (op === ')' || op === ']' || op === '}') depth = Math.max(0, depth - 1);
      tokens.push({ type: 'OP', value: op, line, col });
      pos += op.length;
    }
    if (depth === 0) tokens.push({ type: 'NEWLINE', line });
  });
  if (depth > 0) throw new PyError('SyntaxError', "'(' was never closed", lines.length, { hint: 'paren' });
  const last = lines.length;
  while (indents.length > 1) { indents.pop(); tokens.push({ type: 'DEDENT', line: last }); }
  tokens.push({ type: 'EOF', line: last });
  return tokens;
}

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------
const BLOCK_WORDS = ['if', 'elif', 'else', 'while', 'for', 'def'];

export function parse(source) {
  const tokens = tokenize(source);
  let i = 0;
  const peek = (o = 0) => tokens[i + o];
  const next = () => tokens[i++];
  const isOp = (v, t = peek()) => t.type === 'OP' && t.value === v;
  const isKw = (v, t = peek()) => t.type === 'KW' && t.value === v;
  const fail = (msg, t = peek(), extra) => { throw new PyError('SyntaxError', msg, t.line, extra); };
  const expectOp = (v, msg) => { if (!isOp(v)) fail(msg || `expected '${v}'`); return next(); };

  function block(header) {
    if (!isOp(':')) fail(`expected ':' at the end of the ${header} line`, peek(), { hint: 'colon', header });
    next();
    if (peek().type !== 'NEWLINE') {
      // one-line body: `if x: y = 1`
      const s = simpleStatement();
      return [s];
    }
    next();
    if (peek().type !== 'INDENT') throw new PyError('IndentationError', `expected an indented block after the ${header} line`, peek().line, { hint: 'indent', header });
    next();
    const body = [];
    while (peek().type !== 'DEDENT' && peek().type !== 'EOF') body.push(statement());
    if (peek().type === 'DEDENT') next();
    return body;
  }

  function statement() {
    const t = peek();
    if (t.type === 'INDENT') throw new PyError('IndentationError', 'unexpected indent', t.line, { hint: 'indent' });
    if (isKw('if')) {
      next();
      const branches = [{ test: condition(), body: block('if'), line: t.line }];
      let orelse = null;
      while (isKw('elif')) { const l = next().line; branches.push({ test: condition(), body: block('elif'), line: l }); }
      if (isKw('else')) { next(); orelse = block('else'); }
      return { type: 'If', branches, orelse, line: t.line };
    }
    if (isKw('elif') || isKw('else')) fail(`'${t.value}' needs a matching 'if' above it at the same indentation`, t, { hint: 'orphan-else' });
    if (isKw('while')) { next(); const test = condition(); return { type: 'While', test, body: block('while'), line: t.line }; }
    if (isKw('for')) {
      next();
      const target = next();
      if (target.type !== 'NAME') fail('expected a variable name after for', target);
      if (!isKw('in')) fail("expected 'in' in the for loop", peek(), { hint: 'for-in' });
      next();
      const iter = expression();
      return { type: 'For', target: target.value, iter, body: block('for'), line: t.line };
    }
    if (isKw('def')) {
      next();
      const name = next();
      if (name.type !== 'NAME') fail('expected a function name after def', name);
      expectOp('(', "expected '(' after the function name");
      const params = [];
      while (!isOp(')')) {
        const p = next();
        if (p.type !== 'NAME') fail('expected a parameter name', p);
        params.push(p.value);
        if (isOp(',')) next(); else break;
      }
      expectOp(')', "expected ')' to close the parameter list");
      return { type: 'Def', name: name.value, params, body: block('def'), line: t.line };
    }
    // A name that is almost a block keyword, followed by a colon: `elso:`, `whle True:`
    if (t.type === 'NAME' && (isOp(':', peek(1)) || peek(1).type === 'NAME' || peek(1).type === 'KW')) {
      const near = closest(t.value, BLOCK_WORDS, 2);
      if (near) fail(`invalid syntax - did you mean '${near}'?`, t, { hint: 'typo-keyword', suggestion: near, found: t.value });
    }
    const s = simpleStatement();
    return s;
  }

  function simpleStatement() {
    const t = peek();
    let s;
    if (isKw('pass')) { next(); s = { type: 'Pass', line: t.line }; }
    else if (isKw('break')) { next(); s = { type: 'Break', line: t.line }; }
    else if (isKw('continue')) { next(); s = { type: 'Continue', line: t.line }; }
    else if (isKw('return')) {
      next();
      s = { type: 'Return', value: peek().type === 'NEWLINE' ? null : expression(), line: t.line };
    } else if (isKw('import')) {
      next(); const mod = next();
      while (isOp('.')) { next(); next(); }
      if (isKw('as')) { next(); next(); }
      s = { type: 'Import', module: mod.value, line: t.line };
    } else if (isKw('from')) {
      next(); const mod = next();
      if (!isKw('import')) fail("expected 'import' after 'from microbit'", peek(), { hint: 'import' });
      next();
      const names = [];
      if (isOp('*')) { next(); names.push('*'); } else {
        do { names.push(next().value); } while (isOp(',') && next());
      }
      s = { type: 'Import', module: mod.value, names, line: t.line };
    } else if (isKw('global')) {
      next(); const names = [next().value];
      while (isOp(',')) { next(); names.push(next().value); }
      s = { type: 'Global', names, line: t.line };
    } else {
      const expr = expression();
      const op = peek();
      if (op.type === 'OP' && ['=', '+=', '-=', '*=', '/=', '//=', '%=', '**='].includes(op.value)) {
        if (!['Name', 'Index', 'Attr'].includes(expr.type)) fail("can't assign to this expression", op);
        next();
        s = { type: 'Assign', target: expr, op: op.value, value: expression(), line: t.line };
      } else {
        s = { type: 'Expr', expr, line: t.line };
      }
    }
    if (isOp(';')) next();
    if (peek().type === 'NEWLINE') next();
    else if (peek().type !== 'EOF' && peek().type !== 'DEDENT') {
      const bad = peek();
      if (bad.type === 'OP' && bad.value === ':') fail('invalid syntax: unexpected colon', bad, { hint: 'stray-colon' });
      fail('invalid syntax', bad, { hint: 'unexpected', found: bad.value });
    }
    return s;
  }

  // precedence climbing
  function expression() { return orExpr(); }
  function orExpr() {
    let left = andExpr();
    while (isKw('or')) { const l = next().line; left = { type: 'BoolOp', op: 'or', left, right: andExpr(), line: l }; }
    return left;
  }
  function andExpr() {
    let left = notExpr();
    while (isKw('and')) { const l = next().line; left = { type: 'BoolOp', op: 'and', left, right: notExpr(), line: l }; }
    return left;
  }
  function notExpr() {
    if (isKw('not')) { const l = next().line; return { type: 'Unary', op: 'not', operand: notExpr(), line: l }; }
    return comparison();
  }
  function comparison() {
    const left = arith();
    const ops = []; const rights = [];
    for (;;) {
      const t = peek();
      if (t.type === 'OP' && ['==', '!=', '<', '>', '<=', '>='].includes(t.value)) { next(); ops.push(t.value); rights.push(arith()); }
      else if (isKw('in')) { next(); ops.push('in'); rights.push(arith()); }
      else if (isKw('is')) { next(); if (isKw('not')) { next(); ops.push('is not'); } else ops.push('is'); rights.push(arith()); }
      else if (isKw('not') && isKw('in', peek(1))) { next(); next(); ops.push('not in'); rights.push(arith()); }
      else if (t.type === 'OP' && t.value === '=' && ops.length === 0 && inCondition) {
        fail("use '==' to compare - a single '=' stores a value", t, { hint: 'single-equals' });
      } else break;
    }
    return ops.length ? { type: 'Compare', left, ops, rights, line: left.line } : left;
  }
  function arith() {
    let left = term();
    while (isOp('+') || isOp('-')) { const t = next(); left = { type: 'Bin', op: t.value, left, right: term(), line: t.line }; }
    return left;
  }
  function term() {
    let left = unary();
    while (isOp('*') || isOp('/') || isOp('//') || isOp('%')) { const t = next(); left = { type: 'Bin', op: t.value, left, right: unary(), line: t.line }; }
    return left;
  }
  function unary() {
    if (isOp('-') || isOp('+')) { const t = next(); return { type: 'Unary', op: t.value, operand: unary(), line: t.line }; }
    return power();
  }
  function power() {
    const base = postfix();
    if (isOp('**')) { const t = next(); return { type: 'Bin', op: '**', left: base, right: unary(), line: t.line }; }
    return base;
  }
  function postfix() {
    let e = atom();
    for (;;) {
      if (isOp('(')) {
        const t = next();
        const args = []; const kwargs = {};
        while (!isOp(')')) {
          if (peek().type === 'NAME' && isOp('=', peek(1))) { const k = next().value; next(); kwargs[k] = expression(); }
          else args.push(expression());
          if (isOp(',')) next(); else break;
        }
        expectOp(')', "expected ')' to close the call");
        e = { type: 'Call', func: e, args, kwargs, line: t.line };
      } else if (isOp('.')) {
        next();
        const n = next();
        if (n.type !== 'NAME') fail('expected a name after the dot', n);
        e = { type: 'Attr', obj: e, name: n.value, line: n.line };
      } else if (isOp('[')) {
        const t = next();
        const index = expression();
        expectOp(']', "expected ']'");
        e = { type: 'Index', obj: e, index, line: t.line };
      } else return e;
    }
  }
  function atom() {
    const t = next();
    if (t.type === 'NUMBER') return { type: 'Num', value: t.value, isFloat: t.isFloat, line: t.line };
    if (t.type === 'STRING') return { type: 'Str', value: t.value, line: t.line };
    if (t.type === 'NAME') return { type: 'Name', name: t.value, line: t.line };
    if (t.type === 'KW') {
      if (t.value === 'True') return { type: 'Const', value: true, line: t.line };
      if (t.value === 'False') return { type: 'Const', value: false, line: t.line };
      if (t.value === 'None') return { type: 'Const', value: null, line: t.line };
      i -= 1;
      fail(`invalid syntax near '${t.value}'`, t, { hint: 'keyword-position', found: t.value });
    }
    if (t.type === 'OP' && t.value === '(') { const e = expression(); expectOp(')', "expected ')'"); return e; }
    if (t.type === 'OP' && t.value === '[') {
      const items = [];
      while (!isOp(']')) { items.push(expression()); if (isOp(',')) next(); else break; }
      expectOp(']', "expected ']' to close the list");
      return { type: 'List', items, line: t.line };
    }
    if (t.type === 'NEWLINE' || t.type === 'EOF') fail('invalid syntax: this line ends too early', t, { hint: 'incomplete' });
    i -= 1;
    return fail(`invalid syntax near '${t.value ?? t.type}'`, t, { hint: 'unexpected', found: t.value });
  }

  // `if x = 1:` is a classic mistake; '=' is only flagged inside if/elif/while headers.
  let inCondition = false;
  function condition() {
    inCondition = true;
    try { return expression(); } finally { inCondition = false; }
  }

  const body = [];
  while (peek().type !== 'EOF') {
    if (peek().type === 'NEWLINE') { next(); continue; }
    if (peek().type === 'DEDENT') { next(); continue; }
    body.push(statement());
  }
  return { type: 'Module', body };
}

/** Levenshtein distance, for "did you mean" suggestions. */
export function editDistance(a, b) {
  const m = a.length; const n = b.length;
  const d = Array.from({ length: m + 1 }, (_, r) => [r, ...Array(n).fill(0)]);
  for (let c = 1; c <= n; c += 1) d[0][c] = c;
  for (let r = 1; r <= m; r += 1) {
    for (let c = 1; c <= n; c += 1) {
      d[r][c] = Math.min(d[r - 1][c] + 1, d[r][c - 1] + 1, d[r - 1][c - 1] + (a[r - 1] === b[c - 1] ? 0 : 1));
    }
  }
  return d[m][n];
}

export function closest(word, candidates, maxDist = 2) {
  let best = null; let bestD = Infinity;
  candidates.forEach((c) => {
    if (c === word) return;
    const dist = word.toLowerCase() === c.toLowerCase() ? 0.5 : editDistance(word, c);
    if (dist < bestD) { bestD = dist; best = c; }
  });
  return bestD <= maxDist ? best : null;
}

// ---------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------
export const builtin = (name, fn, opts = {}) => ({ __builtin: true, name, fn, ...opts });
class BreakSignal {}
class ContinueSignal {}
class ReturnSignal { constructor(value) { this.value = value; } }

export function pyRepr(v, nested = false) {
  if (v === null || v === undefined) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'number') return Number.isInteger(v) && !(v && v.__float) ? String(v) : String(v);
  if (typeof v === 'string') return nested ? `'${v}'` : v;
  if (Array.isArray(v)) return `[${v.map((x) => pyRepr(x, true)).join(', ')}]`;
  if (v.__float !== undefined) return String(v);
  if (v.__repr) return v.__repr();
  if (v.__builtin) return `<function ${v.name}>`;
  if (v.__func) return `<function ${v.name}>`;
  return String(v);
}

const truthy = (v) => !(v === null || v === false || v === 0 || v === '' || (Array.isArray(v) && v.length === 0));
const typeName = (v) => (v === null ? 'NoneType' : typeof v === 'boolean' ? 'bool' : typeof v === 'number' ? (Number.isInteger(v) ? 'int' : 'float')
  : typeof v === 'string' ? 'str' : Array.isArray(v) ? 'list' : v.__type || 'object');

// ---------------------------------------------------------------------------
// Interpreter
// ---------------------------------------------------------------------------
/**
 * Create a program runner. `globals` provides the micro:bit API. Returns a
 * generator that yields { sleep: ms } when the program sleeps and
 * { tick: n } every `sliceSize` statements. Throws PyError on errors.
 */
export function* run(ast, globals, { sliceSize = 50 } = {}) {
  const scope = { vars: Object.create(null), parent: null, globals: null };
  scope.globals = scope;
  Object.entries(globals).forEach(([k, v]) => { scope.vars[k] = v; });
  let counter = 0;

  function lookup(sc, name, line) {
    for (let s = sc; s; s = s.parent) if (name in s.vars) return s.vars[name];
    const all = new Set(Object.keys(scope.vars));
    for (let s = sc; s; s = s.parent) Object.keys(s.vars).forEach((k) => all.add(k));
    const suggestion = closest(name, [...all], 2);
    throw new PyError('NameError', `name '${name}' is not defined`, line, { name, suggestion });
  }

  function* call(fn, args, kwargs, line) {
    if (fn && fn.__builtin) {
      const out = fn.fn(args, kwargs, line);
      if (out && typeof out.next === 'function') return yield* out;
      return out;
    }
    if (fn && fn.__func) {
      if (args.length !== fn.params.length) {
        throw new PyError('TypeError', `${fn.name}() takes ${fn.params.length} argument${fn.params.length === 1 ? '' : 's'} but ${args.length} ${args.length === 1 ? 'was' : 'were'} given`, line);
      }
      const local = { vars: Object.create(null), parent: fn.closure, globals: scope, globalNames: new Set() };
      fn.params.forEach((p, k) => { local.vars[p] = args[k]; });
      try {
        yield* execBody(fn.body, local);
      } catch (sig) {
        if (sig instanceof ReturnSignal) return sig.value;
        throw sig;
      }
      return null;
    }
    throw new PyError('TypeError', `'${typeName(fn)}' object is not callable`, line, { hint: 'not-callable' });
  }

  function* evaluate(e, sc) {
    switch (e.type) {
      case 'Num': return e.value;
      case 'Str': return e.value;
      case 'Const': return e.value;
      case 'Name': return lookup(sc, e.name, e.line);
      case 'List': { const out = []; for (const it of e.items) out.push(yield* evaluate(it, sc)); return out; }
      case 'Unary': {
        const v = yield* evaluate(e.operand, sc);
        if (e.op === 'not') return !truthy(v);
        if (typeof v !== 'number') throw new PyError('TypeError', `bad operand type for unary ${e.op}: '${typeName(v)}'`, e.line);
        return e.op === '-' ? -v : v;
      }
      case 'BoolOp': {
        const l = yield* evaluate(e.left, sc);
        if (e.op === 'and') return truthy(l) ? yield* evaluate(e.right, sc) : l;
        return truthy(l) ? l : yield* evaluate(e.right, sc);
      }
      case 'Bin': return binop(e.op, yield* evaluate(e.left, sc), yield* evaluate(e.right, sc), e.line);
      case 'Compare': {
        let left = yield* evaluate(e.left, sc);
        for (let k = 0; k < e.ops.length; k += 1) {
          const right = yield* evaluate(e.rights[k], sc);
          if (!compare(e.ops[k], left, right, e.line)) return false;
          left = right;
        }
        return true;
      }
      case 'Attr': {
        const obj = yield* evaluate(e.obj, sc);
        if (obj && typeof obj === 'object' && obj.__attrs && e.name in obj.__attrs) return obj.__attrs[e.name];
        if (typeof obj === 'string' && e.name === 'upper') return builtin('upper', () => obj.toUpperCase());
        if (typeof obj === 'string' && e.name === 'lower') return builtin('lower', () => obj.toLowerCase());
        if (Array.isArray(obj) && e.name === 'append') return builtin('append', ([x]) => { obj.push(x); return null; });
        if (Array.isArray(obj) && e.name === 'pop') return builtin('pop', ([k]) => obj.splice(k ?? obj.length - 1, 1)[0] ?? null);
        const attrs = obj && obj.__attrs ? Object.keys(obj.__attrs) : [];
        const suggestion = closest(e.name, attrs, 3);
        const label = obj && obj.__name ? obj.__name : `'${typeName(obj)}' object`;
        throw new PyError('AttributeError', `${label} has no attribute '${e.name}'`, e.line, { name: e.name, suggestion, object: obj && obj.__name });
      }
      case 'Index': {
        const obj = yield* evaluate(e.obj, sc);
        const idx = yield* evaluate(e.index, sc);
        if (!(Array.isArray(obj) || typeof obj === 'string')) throw new PyError('TypeError', `'${typeName(obj)}' object is not subscriptable`, e.line);
        if (typeof idx !== 'number' || !Number.isInteger(idx)) throw new PyError('TypeError', 'indices must be integers', e.line);
        const k = idx < 0 ? obj.length + idx : idx;
        if (k < 0 || k >= obj.length) throw new PyError('IndexError', `${Array.isArray(obj) ? 'list' : 'string'} index out of range`, e.line);
        return obj[k];
      }
      case 'Call': {
        const fn = yield* evaluate(e.func, sc);
        const args = [];
        for (const a of e.args) args.push(yield* evaluate(a, sc));
        const kwargs = {};
        for (const [k, v] of Object.entries(e.kwargs)) kwargs[k] = yield* evaluate(v, sc);
        return yield* call(fn, args, kwargs, e.line);
      }
      default:
        throw new PyError('SyntaxError', 'unsupported expression', e.line);
    }
  }

  function binop(op, a, b, line) {
    const num = (x) => typeof x === 'number' || typeof x === 'boolean';
    if (op === '+' && typeof a === 'string' && typeof b === 'string') return a + b;
    if (op === '+' && Array.isArray(a) && Array.isArray(b)) return [...a, ...b];
    if (op === '*' && typeof a === 'string' && Number.isInteger(b)) return a.repeat(Math.max(0, b));
    if (op === '*' && Array.isArray(a) && Number.isInteger(b)) return Array.from({ length: Math.max(0, b) }, () => a).flat();
    if (!num(a) || !num(b)) {
      const hint = (typeof a === 'string' || typeof b === 'string') && op === '+' ? 'str-plus-int' : 'types';
      throw new PyError('TypeError', `unsupported operand type(s) for ${op}: '${typeName(a)}' and '${typeName(b)}'`, line, { hint });
    }
    const x = Number(a); const y = Number(b);
    switch (op) {
      case '+': return x + y;
      case '-': return x - y;
      case '*': return x * y;
      case '/': if (y === 0) throw new PyError('ZeroDivisionError', 'division by zero', line); return x / y;
      case '//': if (y === 0) throw new PyError('ZeroDivisionError', 'integer division by zero', line); return Math.floor(x / y);
      case '%': if (y === 0) throw new PyError('ZeroDivisionError', 'modulo by zero', line); return ((x % y) + y) % y;
      case '**': return x ** y;
      default: throw new PyError('SyntaxError', `unknown operator ${op}`, line);
    }
  }

  function compare(op, a, b, line) {
    switch (op) {
      case '==': return a === b || (Array.isArray(a) && Array.isArray(b) && pyRepr(a) === pyRepr(b));
      case '!=': return !compare('==', a, b, line);
      case 'is': return a === b;
      case 'is not': return a !== b;
      case 'in': return Array.isArray(b) ? b.includes(a) : typeof b === 'string' ? b.includes(a) : false;
      case 'not in': return !compare('in', a, b, line);
      default: {
        const ok = (typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string');
        if (!ok) throw new PyError('TypeError', `'${op}' not supported between '${typeName(a)}' and '${typeName(b)}'`, line);
        return op === '<' ? a < b : op === '>' ? a > b : op === '<=' ? a <= b : a >= b;
      }
    }
  }

  function* assign(target, value, sc, line) {
    if (target.type === 'Name') {
      let dest = sc;
      if (sc.globalNames && sc.globalNames.has(target.name)) dest = scope;
      dest.vars[target.name] = value;
      return;
    }
    if (target.type === 'Index') {
      const obj = yield* evaluate(target.obj, sc);
      const idx = yield* evaluate(target.index, sc);
      if (!Array.isArray(obj)) throw new PyError('TypeError', `'${typeName(obj)}' object does not support item assignment`, line);
      const k = idx < 0 ? obj.length + idx : idx;
      if (k < 0 || k >= obj.length) throw new PyError('IndexError', 'list assignment index out of range', line);
      obj[k] = value;
      return;
    }
    throw new PyError('AttributeError', "can't set attributes here", line);
  }

  function* exec(s, sc) {
    counter += 1;
    if (counter % sliceSize === 0) yield { tick: sliceSize, line: s.line };
    switch (s.type) {
      case 'Expr': yield* evaluate(s.expr, sc); return;
      case 'Assign': {
        let value = yield* evaluate(s.value, sc);
        if (s.op !== '=') value = binop(s.op.slice(0, -1), yield* evaluate(s.target, sc), value, s.line);
        yield* assign(s.target, value, sc, s.line);
        return;
      }
      case 'If': {
        for (const b of s.branches) {
          if (truthy(yield* evaluate(b.test, sc))) { yield* execBody(b.body, sc); return; }
        }
        if (s.orelse) yield* execBody(s.orelse, sc);
        return;
      }
      case 'While': {
        while (truthy(yield* evaluate(s.test, sc))) {
          try { yield* execBody(s.body, sc); } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
          counter += 1;
          if (counter % sliceSize === 0) yield { tick: sliceSize, line: s.line };
        }
        return;
      }
      case 'For': {
        const it = yield* evaluate(s.iter, sc);
        const items = Array.isArray(it) ? it : typeof it === 'string' ? [...it] : it && it.__range ? it.__range : null;
        if (!items) throw new PyError('TypeError', `'${typeName(it)}' object is not iterable`, s.line);
        for (const v of items) {
          yield* assign({ type: 'Name', name: s.target }, v, sc, s.line);
          try { yield* execBody(s.body, sc); } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        return;
      }
      case 'Def':
        sc.vars[s.name] = { __func: true, name: s.name, params: s.params, body: s.body, closure: sc };
        return;
      case 'Return': throw new ReturnSignal(s.value ? yield* evaluate(s.value, sc) : null);
      case 'Break': throw new BreakSignal();
      case 'Continue': throw new ContinueSignal();
      case 'Pass': return;
      case 'Global': if (!sc.globalNames) sc.globalNames = new Set(); s.names.forEach((n) => sc.globalNames.add(n)); return;
      case 'Import': {
        if (globals.__importHook) globals.__importHook(s, sc.vars);
        return;
      }
      default: throw new PyError('SyntaxError', `unsupported statement ${s.type}`, s.line);
    }
  }

  function* execBody(body, sc) {
    for (const s of body) {
      try {
        yield* exec(s, sc);
      } catch (err) {
        if (err instanceof PyError && err.line == null) err.line = s.line;
        throw err;
      }
    }
  }

  try {
    yield* execBody(ast.body, scope);
  } catch (sig) {
    if (sig instanceof ReturnSignal) throw new PyError('SyntaxError', "'return' outside function", null);
    if (sig instanceof BreakSignal) throw new PyError('SyntaxError', "'break' outside loop", null);
    if (sig instanceof ContinueSignal) throw new PyError('SyntaxError', "'continue' not properly in loop", null);
    throw sig;
  }
}

export const pyTypeName = typeName;
export const pyTruthy = truthy;
