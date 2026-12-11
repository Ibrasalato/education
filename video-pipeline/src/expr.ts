// Tiny, safe math expression parser for graph scenes (no eval / Function).
// Supports: numbers, x, pi, e, + - * / ^ (or **), parentheses, implicit multiplication (2x, 3(x+1), x(x-1)),
// unary minus (-x^2 = -(x^2)), and sin cos tan sqrt abs ln log exp.

type Node =
  | { k: 'num'; v: number }
  | { k: 'x' }
  | { k: 'neg'; a: Node }
  | { k: 'bin'; op: '+' | '-' | '*' | '/' | '^'; a: Node; b: Node }
  | { k: 'fn'; name: FnName; a: Node };

const FNS = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  exp: Math.exp,
} as const;
type FnName = keyof typeof FNS;

type Tok = { t: 'num'; v: number } | { t: 'id'; v: string } | { t: 'op'; v: string };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t') {
      i++;
    } else if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      const v = Number(src.slice(i, j));
      if (!Number.isFinite(v)) throw new Error(`bad number "${src.slice(i, j)}"`);
      out.push({ t: 'num', v });
      i = j;
    } else if (/[a-zA-Z]/.test(c)) {
      let j = i;
      while (j < src.length && /[a-zA-Z]/.test(src[j])) j++;
      const word = src.slice(i, j).toLowerCase();
      // "xx" or "2xsin" style runs: split leading x's off known words.
      if (word === 'x' || word === 'pi' || word === 'e' || word in FNS) out.push({ t: 'id', v: word });
      else if (/^x+$/.test(word)) for (const _ of word) out.push({ t: 'id', v: 'x' });
      else throw new Error(`unknown name "${word}"`);
      i = j;
    } else if (c === '*' && src[i + 1] === '*') {
      out.push({ t: 'op', v: '^' });
      i += 2;
    } else if ('+-*/^()'.includes(c)) {
      out.push({ t: 'op', v: c });
      i++;
    } else {
      throw new Error(`unexpected character "${c}"`);
    }
  }
  return out;
}

class Parser {
  private pos = 0;
  constructor(private readonly toks: Tok[]) {}

  parse(): Node {
    if (this.toks.length === 0) throw new Error('empty expression');
    const n = this.expr();
    if (this.pos < this.toks.length) throw new Error('unexpected trailing input');
    return n;
  }

  private peek(): Tok | undefined {
    return this.toks[this.pos];
  }
  private isOp(v: string): boolean {
    const t = this.peek();
    return t?.t === 'op' && t.v === v;
  }

  private expr(): Node {
    let n = this.term();
    while (this.isOp('+') || this.isOp('-')) {
      const op = (this.toks[this.pos++] as { v: '+' | '-' }).v;
      n = { k: 'bin', op, a: n, b: this.term() };
    }
    return n;
  }

  private startsFactor(): boolean {
    const t = this.peek();
    return !!t && (t.t === 'num' || t.t === 'id' || (t.t === 'op' && t.v === '('));
  }

  private term(): Node {
    let n = this.unary();
    for (;;) {
      if (this.isOp('*') || this.isOp('/')) {
        const op = (this.toks[this.pos++] as { v: '*' | '/' }).v;
        n = { k: 'bin', op, a: n, b: this.unary() };
      } else if (this.startsFactor()) {
        n = { k: 'bin', op: '*', a: n, b: this.power() };
      } else return n;
    }
  }

  private unary(): Node {
    if (this.isOp('-')) {
      this.pos++;
      return { k: 'neg', a: this.unary() };
    }
    if (this.isOp('+')) {
      this.pos++;
      return this.unary();
    }
    return this.power();
  }

  private power(): Node {
    const base = this.primary();
    if (this.isOp('^')) {
      this.pos++;
      return { k: 'bin', op: '^', a: base, b: this.unary() };
    }
    return base;
  }

  private primary(): Node {
    const t = this.toks[this.pos++];
    if (!t) throw new Error('unexpected end of expression');
    if (t.t === 'num') return { k: 'num', v: t.v };
    if (t.t === 'id') {
      if (t.v === 'x') return { k: 'x' };
      if (t.v === 'pi') return { k: 'num', v: Math.PI };
      if (t.v === 'e') return { k: 'num', v: Math.E };
      if (!this.isOp('(')) throw new Error(`"${t.v}" needs parentheses`);
      this.pos++;
      const a = this.expr();
      if (!this.isOp(')')) throw new Error('missing ")"');
      this.pos++;
      return { k: 'fn', name: t.v as FnName, a };
    }
    if (t.v === '(') {
      const n = this.expr();
      if (!this.isOp(')')) throw new Error('missing ")"');
      this.pos++;
      return n;
    }
    throw new Error(`unexpected "${t.v}"`);
  }
}

function evalNode(n: Node, x: number): number {
  switch (n.k) {
    case 'num':
      return n.v;
    case 'x':
      return x;
    case 'neg':
      return -evalNode(n.a, x);
    case 'fn':
      return FNS[n.name](evalNode(n.a, x));
    case 'bin': {
      const a = evalNode(n.a, x);
      const b = evalNode(n.b, x);
      switch (n.op) {
        case '+':
          return a + b;
        case '-':
          return a - b;
        case '*':
          return a * b;
        case '/':
          return a / b;
        case '^':
          return Math.pow(a, b);
      }
    }
  }
}

export type CompiledFn = (x: number) => number;

/** Parses once; throws a readable Error on bad input. */
export function parseExpression(src: string): CompiledFn {
  if (src.length > 200) throw new Error('expression too long');
  const ast = new Parser(tokenize(src)).parse();
  return (x: number) => evalNode(ast, x);
}

/** Samples f over [x0, x1]; non-finite values break the curve into segments. */
export function sampleFunction(f: CompiledFn, x0: number, x1: number, n = 240): { x: number; y: number }[][] {
  const segments: { x: number; y: number }[][] = [];
  let cur: { x: number; y: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = f(x);
    if (Number.isFinite(y)) cur.push({ x, y });
    else if (cur.length) {
      segments.push(cur);
      cur = [];
    }
  }
  if (cur.length) segments.push(cur);
  return segments;
}
