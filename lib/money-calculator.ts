const TOKEN_PATTERN = /(?:\d+\.?\d*|\.\d+)|[()+\-*/]/g;

/** 安全解析四則算式，不使用 eval；非法或除以零會回傳 null。 */
export function evaluateExpression(expression: string): number | null {
  const normalized = expression.replace(/[×x]/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
  const tokens = normalized.match(TOKEN_PATTERN);
  if (!tokens || tokens.join("") !== normalized.replace(/\s/g, "")) return null;

  let cursor = 0;
  const parseExpression = (): number => {
    let value = parseTerm();
    while (tokens[cursor] === "+" || tokens[cursor] === "-") {
      const operator = tokens[cursor++];
      const right = parseTerm();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  };
  const parseTerm = (): number => {
    let value = parseFactor();
    while (tokens[cursor] === "*" || tokens[cursor] === "/") {
      const operator = tokens[cursor++];
      const right = parseFactor();
      if (operator === "/" && right === 0) throw new Error("division_by_zero");
      value = operator === "*" ? value * right : value / right;
    }
    return value;
  };
  const parseFactor = (): number => {
    const token = tokens[cursor];
    if (token === "+" || token === "-") {
      cursor += 1;
      const value = parseFactor();
      return token === "-" ? -value : value;
    }
    if (token === "(") {
      cursor += 1;
      const value = parseExpression();
      if (tokens[cursor] !== ")") throw new Error("missing_parenthesis");
      cursor += 1;
      return value;
    }
    if (!token || !/^(?:\d+\.?\d*|\.\d+)$/.test(token)) throw new Error("invalid_number");
    cursor += 1;
    return Number(token);
  };

  try {
    const result = parseExpression();
    if (cursor !== tokens.length || !Number.isFinite(result)) return null;
    return Math.round((result + Number.EPSILON) * 100) / 100;
  } catch {
    return null;
  }
}

export function appendDigit(expression: string, digit: string) {
  if (!expression || /[+\-*/]$/.test(expression)) {
    return `${expression}${digit === "00" ? "0" : digit}`;
  }
  const trailing = expression.match(/(?:\d+\.?\d*|\.\d+)$/)?.[0];
  if (trailing === "0") {
    if (digit === "00") return expression;
    return `${expression.slice(0, -1)}${digit}`;
  }
  return `${expression}${digit}`;
}

export function appendDecimal(expression: string) {
  if (!expression || /[+\-*/]$/.test(expression)) return `${expression}0.`;
  const trailing = expression.match(/(?:\d+\.?\d*|\.\d+)$/)?.[0] ?? "";
  return trailing.includes(".") ? expression : `${expression}.`;
}

export function appendOperator(expression: string, operator: string, allowNegative: boolean) {
  if (!expression) return operator === "-" && allowNegative ? "-" : "0";
  if (/[+\-*/]$/.test(expression)) {
    if (expression.endsWith("-") && expression.length > 1 && /[+*/-]$/.test(expression.slice(0, -1))) {
      const beforeUnarySign = expression.slice(0, -2);
      const nextOperator = operator === "-" && allowNegative ? "-" : operator;
      return beforeUnarySign ? `${beforeUnarySign}${nextOperator}` : nextOperator === "-" ? "-" : "0";
    }
    return `${expression.slice(0, -1)}${operator}`;
  }
  return `${expression}${operator}`;
}

export function toggleLastSign(expression: string) {
  if (!expression) return "-";
  if (/[+*/]$/.test(expression)) return `${expression}-`;
  if (expression.endsWith("-")) return expression.slice(0, -1);

  const match = expression.match(/(?:\d+\.?\d*|\.\d+)$/);
  if (!match || match.index === undefined) return expression;
  const before = expression.slice(0, match.index);
  const hasUnaryMinus = before.endsWith("-") && (before.length === 1 || /[+*/(-]$/.test(before.slice(0, -1)));
  return hasUnaryMinus ? `${before.slice(0, -1)}${match[0]}` : `${before}-${match[0]}`;
}
