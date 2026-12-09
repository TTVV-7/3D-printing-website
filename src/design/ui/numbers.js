// Numbers typed into the editor's fields.

// A typed number, sums allowed: + - * / and brackets. NaN if it isn't one.
export function evalNumber(text) {
  const src = String(text ?? "").replace(/,/g, ".").replace(/\s+/g, "");
  if (!src || !/^[-+*/().0-9]+$/.test(src)) return NaN;
  let i = 0;
  const peek = () => src[i];
  function number() {
    const m = /^\d*\.?\d+(?:e[-+]?\d+)?|^\d+\./i.exec(src.slice(i));
    if (!m) throw new Error();
    i += m[0].length;
    return Number(m[0]);
  }
  function factor() {
    if (peek() === "-") {
      i++;
      return -factor();
    }
    if (peek() === "+") {
      i++;
      return factor();
    }
    if (peek() === "(") {
      i++;
      const v = expr();
      if (peek() !== ")") throw new Error();
      i++;
      return v;
    }
    return number();
  }
  function term() {
    let v = factor();
    while (peek() === "*" || peek() === "/") {
      const op = src[i++];
      const r = factor();
      v = op === "*" ? v * r : v / r;
    }
    return v;
  }
  function expr() {
    let v = term();
    while (peek() === "+" || peek() === "-") {
      const op = src[i++];
      const r = term();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  try {
    const v = expr();
    return i === src.length && Number.isFinite(v) ? v : NaN;
  } catch {
    return NaN;
  }
}
