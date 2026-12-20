importScripts("sql-asm.js");
const ready = initSqlJs();
const quote = (s) => '"' + s.replaceAll('"', '""') + '"';
onmessage = async ({ data: { tables, query } }) => {
  try {
    let SQL = await ready,
      db = new SQL.Database();
    for (let { name, cols, rows, types } of tables) {
      db.run(
        "CREATE TABLE " +
          quote(name) +
          " (" +
          cols.map((c, i) => quote(c) + " " + types[i]).join(",") +
          ")",
      );
      let st = db.prepare(
        "INSERT INTO " + quote(name) + " VALUES (" + cols.map(() => "?") + ")",
      );
      for (let row of rows) st.run(row);
      st.free();
    }
    db.run("PRAGMA query_only=ON");
    function read(q) {
      let st = db.prepare(q),
        cols = st.getColumnNames(),
        rows = [];
      try {
        while (st.step()) {
          if (rows.length >= 5000)
            throw Error("Use LIMIT to return up to 5,000 rows.");
          rows.push(st.get());
        }
      } finally {
        st.free();
      }
      return { cols, rows };
    }
    let depth = 0,
      parts = [],
      end = false;
    for (let m of query.matchAll(
      /--[^\n]*|\/\*[\s\S]*?\*\/|'(?:''|[^'])*'|"(?:""|[^"])*"|`[^`]*`|\[[^\]]*\]|[();]|\b(?:(?:left|right|full|inner|cross|natural)\s+(?:outer\s+)?join|group\s+by|order\s+by)\b|[\w$]+|\S/gi,
    )) {
      let w = m[0].toUpperCase().replace(/\s+/g, " ");
      if (/^--|^\/\*/.test(w)) continue;
      if (end) throw Error("Run one SELECT statement at a time.");
      if (w === ";") {
        end = true;
        query = query.slice(0, m.index);
        continue;
      }
      if (w === "(") depth++;
      if (w === ")") depth--;
      if (
        !depth &&
        (!parts.length ||
          /^(SELECT|FROM|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|UNION|EXCEPT|INTERSECT|WINDOW|.*JOIN)$/.test(
            w,
          ))
      )
        parts.push({ w, i: m.index });
    }
    if (!["SELECT", "WITH", "VALUES"].includes(parts[0]?.w))
      throw Error("Enter a SELECT query. Use Add table to define your data.");
    let result = read(query),
      steps = [];
    let add = (key, sql, out) => steps.push({ key, sql: sql.trim(), out });
    let from = parts.findIndex((p) => p.w === "FROM"),
      sel = parts.findIndex((p) => p.w === "SELECT");
    if (
      from > sel &&
      sel >= 0 &&
      !parts.some((p) =>
        ["UNION", "EXCEPT", "INTERSECT", "WINDOW"].includes(p.w),
      )
    ) {
      let prefix = query.slice(0, parts[sel].i),
        projection = query.slice(parts[sel].i, parts[from].i),
        projected = false;
      for (let j = from; j < parts.length; j++) {
        let { w, i } = parts[j],
          end = parts[j + 1]?.i,
          chunk = query.slice(i, end),
          base = query.slice(parts[from].i, i);
        try {
          if (!projected && ["ORDER BY", "LIMIT"].includes(w)) {
            add("SELECT", projection, read(prefix + projection + base));
            projected = true;
          }
          let grouped = ["GROUP BY", "HAVING"].includes(w);
          if (grouped) projected = true;
          add(
            w,
            chunk,
            read(
              prefix +
                (projected ? projection : "SELECT * ") +
                query.slice(parts[from].i, end),
            ),
          );
        } catch {}
      }
      if (!projected) add("SELECT", projection, result);
    }
    if (
      !steps.length ||
      JSON.stringify(steps.at(-1).out) !== JSON.stringify(result)
    )
      add("RESULT", query, result);
    postMessage({ steps });
    db.close();
  } catch (e) {
    postMessage({ error: e.message });
  }
};
