# NanoSQL — Zero-Dependency Node.js SQL Query Parser & Execution Engine

A lightweight in-memory SQL query engine in pure Node.js featuring a lexical tokenizer, recursive-descent `SELECT` AST parser, boolean `WHERE` predicate evaluator, `ORDER BY` sorter, and column projection.

## Architecture & Modules
- **SQL Lexer, Parser & Executor (`sql.js`)**: `tokenize()`, `parseSelect()` AST builder, and `NanoSQL` table execution engine supporting `=`, `!=`, `<`, `<=`, `>`, `>=`, `AND`/`OR`, `ORDER BY ASC|DESC`, and `LIMIT`.
- **Automated Regression Suite (`sql.test.js`)**: `node:test` verification covering filtered sorting/limit queries and syntax/schema error handling.
