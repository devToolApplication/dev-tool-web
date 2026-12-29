/**
 * Bản sao của FlowExpression ở ai-agent-mcrs, để trình thiết kế báo lỗi và tính dữ liệu trên từng dây
 * giống máy chủ. Đổi cú pháp ở máy chủ thì đổi ở đây.
 */
export type ExpressionErrorCode = 'EXPRESSION_INVALID' | 'EXPRESSION_UNKNOWN_VARIABLE' | 'EXPRESSION_TYPE';

export interface ParsedExpression {
  readonly comparedResults: readonly string[];
  readonly comparedRounds: readonly number[];
  /** Có thể đúng với kết quả này không, khi chưa biết `round`. */
  mayMatch(result: string): boolean;
  /** Chắc chắn đúng với kết quả này, dù `round` là bao nhiêu. */
  mustMatch(result: string): boolean;
  matches(round: number, result: string): boolean;
}

export type ExpressionParse =
  | { readonly expression: ParsedExpression; readonly error: null }
  | { readonly expression: null; readonly error: ExpressionErrorCode };

type ValueType = 'boolean' | 'number' | 'string';
type Value = boolean | number | string | undefined;

interface Term {
  readonly type: ValueType;
  readonly literal?: string | number;
  readonly isResult?: boolean;
  readonly isRound?: boolean;
  readonly evaluate: (result?: string, round?: number) => Value;
}

const MAX_LENGTH = 500;
const MAX_NESTING = 20;
const TOKEN = /\s*(==|!=|<=|>=|&&|\|\||[<>!()]|"(?:\\["\\]|[^"\\])*"|[0-9]+|[\p{L}_][\p{L}\p{N}_]*)/uy;

class ExpressionFailure extends Error {
  constructor(readonly code: ExpressionErrorCode) {
    super(code);
  }
}

function fail(code: ExpressionErrorCode = 'EXPRESSION_INVALID'): never {
  throw new ExpressionFailure(code);
}

function tokenize(source: string): string[] {
  const tokens: string[] = [];
  const text = source.trimEnd();
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    tokens.push(TOKEN.exec(text)?.[1] ?? fail());
  }
  return tokens;
}

const bool = (evaluate: Term['evaluate']): Term => ({ type: 'boolean', evaluate });

function requireBoolean(...terms: Term[]): void {
  if (terms.some((term) => term.type !== 'boolean')) fail('EXPRESSION_TYPE');
}

function compare(operator: string, left: Value, right: Value): Value {
  if (left === undefined || right === undefined) return undefined;
  switch (operator) {
    case '==': return left === right;
    case '!=': return left !== right;
    case '<': return left < right;
    case '<=': return left <= right;
    case '>': return left > right;
    default: return left >= right;
  }
}

export function parseExpression(source: string): ExpressionParse {
  const comparedResults = new Set<string>();
  const comparedRounds = new Set<number>();
  let tokens: string[] = [];
  let index = 0;

  const take = (token: string): boolean => {
    if (tokens[index] !== token) return false;
    index += 1;
    return true;
  };

  const primary = (): Term => {
    const token = tokens[index++] ?? fail();
    if (token.startsWith('"')) {
      const literal = token.slice(1, -1).replace(/\\(["\\])/g, '$1');
      return { type: 'string', literal, evaluate: () => literal };
    }
    if (/^[0-9]/.test(token)) {
      const literal = Number(token);
      return { type: 'number', literal, evaluate: () => literal };
    }
    if (token === 'true' || token === 'false') return bool(() => token === 'true');
    if (token === 'result') return { type: 'string', isResult: true, evaluate: (result) => result };
    if (token === 'round') return { type: 'number', isRound: true, evaluate: (_result, round) => round };
    return fail(/^[\p{L}_]/u.test(token) ? 'EXPRESSION_UNKNOWN_VARIABLE' : 'EXPRESSION_INVALID');
  };

  const unary = (nesting: number): Term => {
    if (take('!')) {
      if (nesting >= MAX_NESTING) fail();
      const operand = unary(nesting + 1);
      requireBoolean(operand);
      return bool((result, round) => {
        const value = operand.evaluate(result, round);
        return value === undefined ? undefined : !value;
      });
    }
    if (take('(')) {
      if (nesting >= MAX_NESTING) fail();
      const inner = either(nesting + 1);
      if (!take(')')) fail();
      return inner;
    }
    return primary();
  };

  const comparison = (nesting: number): Term => {
    let left = unary(nesting);
    while (['==', '!=', '<', '<=', '>', '>='].includes(tokens[index] ?? '')) {
      const operator = tokens[index++] as string;
      const right = unary(nesting);
      if (left.type !== right.type || (!['==', '!='].includes(operator) && left.type !== 'number')) fail('EXPRESSION_TYPE');
      if (left.isResult && typeof right.literal === 'string') comparedResults.add(right.literal);
      if (right.isResult && typeof left.literal === 'string') comparedResults.add(left.literal);
      if (left.isRound && typeof right.literal === 'number') comparedRounds.add(right.literal);
      if (right.isRound && typeof left.literal === 'number') comparedRounds.add(left.literal);
      const first = left;
      left = bool((result, round) => compare(operator, first.evaluate(result, round), right.evaluate(result, round)));
    }
    return left;
  };

  /** Logic ba giá trị: `decisive` ở một vế là đủ kết luận, dù vế kia chưa biết. */
  const combine = (first: Term, second: Term, decisive: boolean): Term => {
    requireBoolean(first, second);
    return bool((result, round) => {
      const left = first.evaluate(result, round);
      const right = second.evaluate(result, round);
      if (left === decisive || right === decisive) return decisive;
      return left === undefined || right === undefined ? undefined : !decisive;
    });
  };

  const both = (nesting: number): Term => {
    let term = comparison(nesting);
    while (take('&&')) term = combine(term, comparison(nesting), false);
    return term;
  };

  const either = (nesting: number): Term => {
    let term = both(nesting);
    while (take('||')) term = combine(term, both(nesting), true);
    return term;
  };

  try {
    if (source.length > MAX_LENGTH) fail();
    tokens = tokenize(source);
    const root = either(0);
    if (index !== tokens.length) fail();
    requireBoolean(root);
    return {
      expression: {
        comparedResults: [...comparedResults],
        comparedRounds: [...comparedRounds],
        mayMatch: (result) => root.evaluate(result, undefined) !== false,
        mustMatch: (result) => root.evaluate(result, undefined) === true,
        matches: (round, result) => root.evaluate(result, round) === true,
      },
      error: null,
    };
  } catch (failure) {
    if (failure instanceof ExpressionFailure) return { expression: null, error: failure.code };
    throw failure;
  }
}
