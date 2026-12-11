function tokenize(sql) {
  const tokens = [];
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "," || ch === "(" || ch === ")" || ch === "*") {
      tokens.push({ type: "SYM", value: ch });
      i++;
      continue;
    }
    if (ch === "!" || ch === "=" || ch === "<" || ch === ">") {
      const two = sql.slice(i, i + 2);
      if (two === "!=" || two === "<=" || two === ">=") {
        tokens.push({ type: "OP", value: two });
        i += 2;
      } else {
        tokens.push({ type: "OP", value: ch });
        i++;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = ch;
      let end = i + 1;
      while (end < sql.length && sql[end] !== quote) end++;
      if (end >= sql.length) throw new Error("Unterminated string literal");
      tokens.push({ type: "STR", value: sql.slice(i + 1, end) });
      i = end + 1;
      continue;
    }
    if (/\d/.test(ch)) {
      let end = i;
      while (end < sql.length && /[\d.]/.test(sql[end])) end++;
      tokens.push({ type: "NUM", value: Number(sql.slice(i, end)) });
      i = end;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let end = i;
      while (end < sql.length && /[a-zA-Z0-9_]/.test(sql[end])) end++;
      const word = sql.slice(i, end);
      const upper = word.toUpperCase();
      const keywords = new Set(["SELECT", "FROM", "WHERE", "AND", "OR", "ORDER", "BY", "ASC", "DESC", "LIMIT"]);
      tokens.push({ type: keywords.has(upper) ? "KW" : "IDENT", value: keywords.has(upper) ? upper : word });
      i = end;
      continue;
    }
    throw new Error(`Unexpected character "${ch}" at position ${i}`);
  }
  return tokens;
}

function parseSelect(sql) {
  const tokens = tokenize(sql);
  let pos = 0;
  const peek = () => tokens[pos];
  const consume = (type, value) => {
    const tok = tokens[pos];
    if (!tok || (type && tok.type !== type) || (value && tok.value !== value)) {
      throw new Error(`Expected ${value || type}, got ${tok ? tok.value : "EOF"}`);
    }
    pos++;
    return tok;
  };

  consume("KW", "SELECT");
  const columns = [];
  if (peek()?.value === "*") {
    consume("SYM", "*");
    columns.push("*");
  } else {
    columns.push(consume("IDENT").value);
    while (peek()?.value === ",") {
      consume("SYM", ",");
      columns.push(consume("IDENT").value);
    }
  }

  consume("KW", "FROM");
  const table = consume("IDENT").value;

  const where = [];
  if (peek()?.value === "WHERE") {
    consume("KW", "WHERE");
    while (pos < tokens.length && peek().type !== "KW") {
      const field = consume("IDENT").value;
      const op = consume("OP").value;
      const valTok = peek();
      if (!valTok || (valTok.type !== "STR" && valTok.type !== "NUM")) {
        throw new Error(`Expected literal value after ${op}`);
      }
      pos++;
      const combinator = peek()?.value === "AND" || peek()?.value === "OR" ? consume("KW").value : null;
      where.push({ field, op, value: valTok.value, combinator });
      if (!combinator) break;
    }
  }

  let orderBy = null;
  if (peek()?.value === "ORDER") {
    consume("KW", "ORDER");
    consume("KW", "BY");
    const field = consume("IDENT").value;
    let dir = "ASC";
    if (peek()?.value === "ASC" || peek()?.value === "DESC") {
      dir = consume("KW").value;
    }
    orderBy = { field, dir };
  }

  let limit = null;
  if (peek()?.value === "LIMIT") {
    consume("KW", "LIMIT");
    limit = consume("NUM").value;
  }

  if (pos < tokens.length) throw new Error(`Unexpected trailing token: ${peek().value}`);
  return { table, columns, where, orderBy, limit };
}

function evalCond(row, { field, op, value }) {
  const left = row[field];
  switch (op) {
    case "=": return left === value;
    case "!=": return left !== value;
    case ">": return left > value;
    case "<": return left < value;
    case ">=": return left >= value;
    case "<=": return left <= value;
    default: throw new Error(`Unsupported operator: ${op}`);
  }
}

class NanoSQL {
  constructor() {
    this.tables = new Map();
  }

  createTable(name, rows = []) {
    this.tables.set(name, rows.map((r) => ({ ...r })));
    return this;
  }

  query(sql) {
    const ast = parseSelect(sql);
    const source = this.tables.get(ast.table);
    if (!source) throw new Error(`Unknown table: ${ast.table}`);

    let rows = source.filter((row) => {
      if (ast.where.length === 0) return true;
      let acc = evalCond(row, ast.where[0]);
      for (let i = 0; i < ast.where.length - 1; i++) {
        const comb = ast.where[i].combinator;
        const nextRes = evalCond(row, ast.where[i + 1]);
        acc = comb === "OR" ? acc || nextRes : acc && nextRes;
      }
      return acc;
    });

    if (ast.orderBy) {
      const { field, dir } = ast.orderBy;
      const factor = dir === "DESC" ? -1 : 1;
      rows = [...rows].sort((a, b) => (a[field] < b[field] ? -1 * factor : a[field] > b[field] ? 1 * factor : 0));
    }

    if (ast.limit !== null) {
      rows = rows.slice(0, ast.limit);
    }

    if (ast.columns[0] === "*") return rows.map((r) => ({ ...r }));
    return rows.map((r) => Object.fromEntries(ast.columns.map((c) => [c, r[c]])));
  }
}

if (require.main === module) {
  const db = new NanoSQL().createTable("transactions", [
    { id: 1, user: "njeri", city: "Nairobi", amount: 4500 },
    { id: 2, user: "otieno", city: "Kisumu", amount: 1200 },
    { id: 3, user: "amina", city: "Nairobi", amount: 8900 },
    { id: 4, user: "kamau", city: "Mombasa", amount: 6100 },
  ]);

  const q = "SELECT user, amount FROM transactions WHERE city = 'Nairobi' AND amount >= 4000 ORDER BY amount DESC LIMIT 2";
  console.log("SQL:", q);
  console.table(db.query(q));
}

module.exports = { NanoSQL, tokenize, parseSelect };
