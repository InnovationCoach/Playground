/**
 * A small, safe calculator for the maths scratchpad: + − × ÷ ^ √ and brackets, with decimals.
 * Hand-written parser (no eval, no Function). Returns { value } or { error }.
 */
const OPS = { '×': '*', 'x': '*', '÷': '/', '−': '-', '–': '-', 'ʸ': '^', '**': '^', ',': '' };

function tokenize(src) {
  let s = String(src || '').trim();
  for (const [k, v] of Object.entries(OPS)) s = s.split(k).join(v);
  s = s.replace(/sqrt/gi, '√');
  const out = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === ' ') { i += 1; continue; }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j += 1;
      const raw = s.slice(i, j);
      if ((raw.match(/\./g) || []).length > 1) throw new Error('Check the decimal point.');
      out.push({ t: 'num', v: Number(raw) });
      i = j;
      continue;
    }
    if ('+-*/^()√%'.includes(ch)) { out.push({ t: ch }); i += 1; continue; }
    throw new Error(`“${ch}” is not something the calculator knows.`);
  }
  return out;
}

export function calculate(src) {
  let toks;
  try { toks = tokenize(src); } catch (e) { return { error: e.message }; }
  if (!toks.length) return { error: 'Type a calculation, for example 36 ÷ 2.5.' };
  let pos = 0;
  const peek = () => toks[pos];
  const take = (t) => { if (peek()?.t === t) { pos += 1; return true; } return false; };

  function expr() {
    let v = term();
    for (;;) {
      if (take('+')) v += term();
      else if (take('-')) v -= term();
      else return v;
    }
  }
  function term() {
    let v = unary();
    for (;;) {
      if (take('*')) v *= unary();
      else if (take('/')) { const d = unary(); if (d === 0) throw new Error('You cannot divide by 0.'); v /= d; }
      else if (peek() && (peek().t === 'num' || peek().t === '(' || peek().t === '√')) v *= unary(); // 2(3) or 2√9
      else return v;
    }
  }
  // A minus sign binds looser than a power, as in maths: -3^2 = -9.
  function unary() {
    if (take('-')) return -unary();
    if (take('+')) return unary();
    return power();
  }
  function power() {
    const base = atom();
    if (take('^')) return base ** unary(); // right-associative: 2^3^2 = 2^9
    return base;
  }
  function atom() {
    if (take('√')) { const v = unary(); if (v < 0) throw new Error('No square root of a negative number here.'); return Math.sqrt(v); }
    return postfix(primary());
  }
  function postfix(v) { return take('%') ? v / 100 : v; }
  function primary() {
    const tok = peek();
    if (!tok) throw new Error('The calculation stops too early.');
    if (tok.t === 'num') { pos += 1; return tok.v; }
    if (take('(')) { const v = expr(); if (!take(')')) throw new Error('A bracket is missing.'); return v; }
    throw new Error('Something is missing between the numbers.');
  }

  try {
    const value = expr();
    if (pos < toks.length) return { error: 'Something is missing between the numbers.' };
    if (!Number.isFinite(value)) return { error: 'That number is too big to show.' };
    return { value: Math.round(value * 1e9) / 1e9 };
  } catch (e) {
    return { error: e.message };
  }
}

export const UNIT_HELP = [
  { id: 'm-cm', label: 'm ↔ cm', text: '1 m = 100 cm. Metres to centimetres: × 100. Centimetres to metres: ÷ 100.' },
  { id: 'kmh-ms', label: 'km/h ↔ m/s', text: '1 m/s = 3.6 km/h. km/h to m/s: ÷ 3.6. m/s to km/h: × 3.6.' },
  { id: 'kwh', label: 'kW × h = kWh', text: 'Energy (kWh) = power (kW) × time (hours). 2 kW for 3 h = 6 kWh.' },
  { id: 'l-ml', label: 'L ↔ mL', text: '1 L = 1000 mL. Litres to millilitres: × 1000.' },
  { id: 'h-min', label: 'h ↔ min', text: '1 hour = 60 minutes. 0.5 h = 30 min. Minutes to hours: ÷ 60.' }
];
