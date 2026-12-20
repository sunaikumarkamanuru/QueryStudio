const $ = (s) => document.getElementById(s),
  icons = () => lucide.createIcons(),
  icon = (n) => '<i data-lucide="' + n + '"></i>',
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
const sql = $("sql"),
  modal = $("modal"),
  read = (key, fallback) =>
    JSON.parse(localStorage.getItem("qp." + key) ?? "null") ?? fallback;
function save(key, val) {
  localStorage.setItem("qp." + key, JSON.stringify(val));
}
const tracks = parse(
  "tracks",
  `track,artist,genre,streams
Solar Drift,Nova Lane,Electronic,8420
Paper Moon,June West,Indie,3210
Afterglow,Aria Vale,Pop,9750
Blue Hour,Kai Reed,Ambient,4680
Orbit,Atlas Grey,Electronic,7120
Slow Bloom,June West,Indie,5930
Daylight,Mira Sol,Pop,8860`,
);
const openingQuery =
  "SELECT track, artist, streams\nFROM tracks\nWHERE streams >= 5000\nORDER BY streams DESC;";
let tables = read("tables", [tracks, ...demo]),
  trash = read("trash", []),
  progress = read("progress", { lessons: [], wins: [] }),
  hist = read("history", []),
  mode = "learn",
  idx = 0,
  pos = 0,
  steps = [],
  final,
  active = [],
  timer,
  speed = 1,
  version = 0,
  challengeText = "",
  toastTimer;
const rows = (t) => t.rows.length + (t.rows.length === 1 ? " row" : " rows"),
  quote = (s) => '"' + s.replaceAll('"', '""') + '"';
if (read("dark", false)) document.body.classList.add("dark");
function theme() {
  save("dark", document.body.classList.toggle("dark"));
}
function toast(msg) {
  $("toast").textContent = msg;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3800);
}
function show(title, html) {
  stop();
  modal.innerHTML =
    "<div class=bar>" +
    title +
    '<span class=flex></span><button title="Close" onclick="modal.close()">' +
    icon("x") +
    "</button></div>" +
    html;
  icons();
  modal.showModal();
  modal.scrollTop = 0;
}
function manage() {
  show(
    "Studio tables",
    `<div class=line><button class=primary onclick="edit()">+ Add table</button><button onclick="restoreSamples()">Restore missing samples</button><button onclick="bin()">Trash (${trash.length})</button></div><p>Changes apply to Studio. Lessons and challenges use separate sample tables.</p>` +
      tables
        .map(
          (t, i) =>
            `<div class=row><div class=flex><b>${esc(t.name)}</b> · ${rows(t)}<p>${t.cols.map(esc).join(", ")}</p></div><button onclick="practice(${i})">Query</button><button onclick="edit(${i})">Edit</button><button class=danger onclick="removeTable(${i})">Delete</button></div>`,
        )
        .join("") +
      (tables.length
        ? ""
        : "<p>No tables yet. Add a table or restore samples.</p>"),
  );
}
function edit(i = -1) {
  let t = tables[i];
  show(
    t ? "Edit table" : "Add table",
    `<label>Table name<input id=tn placeholder="students" value="${esc(t?.name || "")}"></label><label>Columns and rows<textarea id=raw placeholder="id,name,marks&#10;1,Asha,85&#10;2,Ravi,92">${t ? esc(Papa.unparse([t.cols, ...t.rows])) : ""}</textarea></label><p>Paste CSV or spreadsheet cells with headers. Empty cells and NULL become SQL NULL. Numbers are detected automatically. Up to 5,000 rows.</p><input type=file id=file accept=".csv,.tsv,.txt"><p class=danger id=msg></p><div class=actions><button onclick="manage()">Cancel</button><button class=primary onclick="commit(${i})">Save table</button></div>`,
  );
  $("file").onchange = async () => {
    let f = $("file").files[0];
    if (f) {
      $("raw").value = await f.text();
      if (!$("tn").value)
        $("tn").value = f.name.split(".")[0].replace(/\W/g, "_");
    }
  };
}
function persist(a, b) {
  try {
    let old = read("tables", null),
      prev = read("trash", []);
    try {
      localStorage.removeItem("qp.trash");
      save("tables", a);
      save("trash", b);
    } catch (e) {
      localStorage.removeItem("qp.tables");
      save("trash", prev);
      if (old) save("tables", old);
      throw e;
    }
    tables = a;
    trash = b;
    schema();
    return true;
  } catch {
    show(
      "Storage full",
      "Clear old items from Trash or import a smaller file.",
    );
    return false;
  }
}
function commit(i) {
  try {
    let t = parse($("tn").value.trim(), $("raw").value);
    if (
      /^sqlite_/i.test(t.name) ||
      tables.some(
        (x, j) => j !== i && x.name.toLowerCase() === t.name.toLowerCase(),
      )
    )
      throw Error("Choose another table name.");
    let a = tables.slice();
    if (i < 0) i = a.length;
    a[i] = t;
    if (persist(a, trash)) practice(i);
  } catch (e) {
    $("msg").textContent = e.message;
  }
}
function removeTable(i) {
  let t = tables[i];
  show(
    "Move to Trash?",
    `<p><b>${esc(t.name)}</b> has ${rows(t)} and ${t.cols.length} columns. Queries that reference it may stop working. You can restore the table from Trash.</p><div class=actions><button onclick="manage()">Cancel</button><button class=danger onclick="dropTable(${i})">Move to Trash</button></div>`,
  );
}
function dropTable(i) {
  let affected = sql.value.toLowerCase().includes(tables[i].name.toLowerCase());
  if (
    !persist(
      tables.filter((_, j) => j !== i),
      [tables[i], ...trash],
    )
  )
    return;
  if (mode === "practice" && affected) {
    version++;
    reset();
    $("status").textContent = "Table removed · Query preserved for editing";
  }
  show(
    "Table removed",
    "<p>" +
      esc(trash[0].name) +
      ' was moved to Trash.</p><div class=actions><button onclick="manage()">Done</button><button class=primary onclick="restore(0)">Undo deletion</button></div>',
  );
}
function bin() {
  show(
    "Trash",
    '<button onclick="manage()">← Tables</button>' +
      trash
        .map(
          (t, i) =>
            `<div class=row><span class=flex>${esc(t.name)} · ${rows(t)}</span><button onclick="restore(${i})">Restore</button><button class=danger onclick="purge(${i})">Delete forever</button></div>`,
        )
        .join("") +
      (trash.length ? "" : "<p>Trash is empty.</p>"),
  );
}
function purge(i) {
  show(
    "Permanently delete " + esc(trash[i].name) + "?",
    `<p>This cannot be undone.</p><div class=actions><button onclick="bin()">Cancel</button><button class=danger onclick="if(persist(tables,trash.filter((_,j)=>j!==${i})))bin()">Delete forever</button></div>`,
  );
}
function restore(i) {
  let t = { ...trash[i] };
  while (tables.some((x) => x.name.toLowerCase() === t.name.toLowerCase()))
    t.name += "_restored";
  if (
    persist(
      [...tables, t],
      trash.filter((_, j) => i !== j),
    )
  )
    practice(tables.length - 1);
}
function restoreSamples() {
  if (
    persist(
      [
        ...tables,
        ...[tracks, ...demo].filter(
          (d) => !tables.some((t) => t.name.toLowerCase() === d.name),
        ),
      ],
      trash,
    )
  )
    manage();
}
function catalog(kind = "learn") {
  show(
    { learn: "Learn SQL", challenge: "Challenges", cheat: "Cheatsheets" }[kind],
    '<input id=search placeholder="Search lessons, clauses…"><div id=items></div>',
  );
  function filter() {
    let groups = chapters
      .map((ch, n) => {
        let items = course
          .map(([c, title, desc, q], i) =>
            c == n &&
            [ch, title, desc, q]
              .join(" ")
              .toLowerCase()
              .includes($("search").value.toLowerCase())
              ? `<button class=item onclick="load(${i},'${kind === "challenge" ? "challenge" : "learn"}')">${(kind === "challenge" ? progress.wins : progress.lessons).includes(i) ? "✓ " : ""}${i + 1}. ${esc(title)}<p>${esc(desc)}</p>${kind === "cheat" ? "<code>" + esc(q) + "</code>" : ""}</button>`
              : "",
          )
          .join("");
        return items ? "<h3>" + ch + "</h3>" + items : "";
      })
      .join("");
    $("items").innerHTML = groups || "No matching lessons.";
  }
  $("search").oninput = filter;
  filter();
  $("search").focus();
}
function stats() {
  show(
    "Your progress",
    ["lessons", "wins"]
      .map(
        (key, i) =>
          `<h3>${i ? "Challenges solved" : "Lessons completed"} · ${progress[key].length} / ${course.length}</h3><progress max=${course.length} value=${progress[key].length}></progress>`,
      )
      .join("") +
      chapters
        .map((ch, n) => {
          let ids = course
            .map((a, i) => (a[0] == n ? i : -1))
            .filter((i) => i >= 0);
          return (
            "<div class=row><span class=flex>" +
            ch +
            "</span>" +
            ids.filter((i) => progress.lessons.includes(i)).length +
            "/" +
            ids.length +
            " lessons · " +
            ids.filter((i) => progress.wins.includes(i)).length +
            " solved</div>"
          );
        })
        .join("") +
      "<p>Progress is saved in this browser.</p>",
  );
}
function historyBox() {
  show(
    "Query history",
    hist
      .map(
        (q, i) =>
          '<button class=item onclick="practice(null,hist[' +
          i +
          '])">' +
          esc(q) +
          "</button>",
      )
      .join("") || "No practice queries yet.",
  );
}
function paint() {
  $("lines").textContent = sql.value
    .split("\n")
    .map((_, i) => i + 1)
    .join("\n");
  $("color").innerHTML =
    esc(sql.value).replace(
      /'[^']*'|\b(select|as|from|where|join|on|left|inner|order|group|by|having|desc|asc|and|or|limit|distinct|with|in|not|null|is|like|offset|case|when|then|else|end|count|avg|sum|over|partition)\b|\b\d+\b/gi,
      (v, k) => (k ? "<b>" + v + "</b>" : "<em>" + v + "</em>"),
    ) + "\n";
  sql.onscroll();
}
sql.onscroll = () => {
  $("lines").scrollTop = sql.scrollTop;
  $("color").scrollTop = sql.scrollTop;
  $("color").scrollLeft = sql.scrollLeft;
};
sql.oninput = () => {
  paint();
  stop();
  if (mode === "practice") save("draft", sql.value);
  $("status").textContent = "Edited · Run to update";
};
function execute(query, data) {
  return new Promise((resolve, reject) => {
    let w = new Worker("engine.js"),
      id = setTimeout(
        () => finish(null, "Query timed out. Try limiting the rows."),
        10000,
      );
    function finish(result, error) {
      clearTimeout(id);
      w.terminate();
      if (error) reject(Error(error));
      else resolve(result);
    }
    w.onmessage = (e) => finish(e.data.steps, e.data.error);
    w.onerror = (e) =>
      finish(
        null,
        e.message || "SQLite could not load. Use a local web server.",
      );
    w.postMessage({ query, tables: data });
  });
}
const story = [
  "Waiting for data",
  "Send SQL",
  "Render cards",
  "Data changes",
  "Refresh",
];
const explanations = [
  "The app has no rows yet. Press Play or Next to request the products.",
  "The query travels to the database. SELECT * requests all columns.",
  "Each returned row fills one card. Compare the price and rating with the source.",
  "Lamp now costs 35 and a Vase was added. The app still holds the old result until the next request.",
  "Running the same query again brings back the updated price and the seventh product.",
];
function load(i, kind = "learn") {
  modal.close();
  mode = kind;
  idx = i;
  challengeText = "";
  nav();
  sql.value = kind === "challenge" ? "SELECT  FROM products;" : course[i][3];
  paint();
  if (kind === "challenge") {
    version++;
    reset();
    $("info").innerHTML =
      "<span class=eyebrow>Challenge " +
      (i + 1) +
      "</span><h3>" +
      course[i][1] +
      "</h3><p>" +
      esc(course[i][2]) +
      "</p>";
    $("scene").innerHTML = demo
      .map((t) => lane("Database", grid(t, t.name), "source"))
      .join("");
    icons();

    return;
  }
  if (i === 0) {
    version++;
    reset();
    active = [demo[0]];
    steps = story.map((key, j) => ({
      key,
      out:
        j === 4
          ? updated
          : j >= 2
            ? demo[0]
            : { cols: j ? demo[0].cols : [], rows: [] },
    }));
    final = demo[0];
    render();
    return;
  }
  run();
}
function practice(i = null, q = null) {
  modal.close();
  mode = "practice";
  nav();
  sql.value =
    q ??
    (i !== null
      ? "SELECT * FROM " + quote(tables[i].name) + ";"
      : read("draft", "") ||
        (tables.length ? "SELECT * FROM " + quote(tables[0].name) + ";" : ""));
  paint();
  if (sql.value) run();
  else {
    version++;
    reset();
  }
}
function reset() {
  stop();
  cancelFlights();
  view = 0;
  metric = -1;
  steps = [];
  pos = 0;
  final = null;
  for (let id of ["views", "caption", "track", "info", "total", "status"])
    $(id).innerHTML = "";
  $("scene").innerHTML =
    "<div class=empty>Choose a table or run a SELECT query.</div>";
  $("prev").disabled = $("next").disabled = $("play").disabled = true;
}
async function run() {
  let query = sql.value.trim(),
    v = ++version;
  if (mode === "learn" && (idx === 0 || query !== course[idx][3])) {
    mode = "practice";
    nav();
  }
  $("editor").classList.remove("big");
  reset();
  $("status").textContent = "Running…";
  let data = mode === "practice" ? tables : demo;
  try {
    let res = await execute(query, data);
    if (v !== version) return;
    if (mode === "challenge") {
      let target = (await execute(course[idx][3], demo)).at(-1).out;
      if (v !== version) return;
      let got = res.at(-1).out,
        ok =
          got.cols.length === target.cols.length &&
          JSON.stringify(got.rows) === JSON.stringify(target.rows) &&
          (idx !== 3 ||
            JSON.stringify(got.cols) === JSON.stringify(target.cols));
      challengeText = ok
        ? "✓ Result matches"
        : "Try again · Check columns, values and order";
      if (ok) record("wins");
    }
    if (mode === "practice") {
      hist = [query, ...hist.filter((x) => x !== query)].slice(0, 30);
      save("history", hist);
      save("draft", query);
    }
    steps = res;
    if (query === openingQuery) pos = 1;
    final = steps.at(-1).out;
    active = data.filter((t) =>
      query.toLowerCase().includes(t.name.toLowerCase()),
    );
    if (mode === "practice" && active.length) {
      const current = tables.indexOf(active[0]);
      const panel = $("schema");
      Array.from(panel.children).forEach((el, i) => (el.open = i === current));
      const first = panel.children[current];
      if (first)
        panel.scrollTop +=
          first.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    }
    render();
  } catch (e) {
    if (v !== version) return;
    $("status").textContent = "Query error";
    $("info").innerHTML =
      "<b>" +
      esc(e.message) +
      "</b><p>" +
      esc(
        mode === "challenge"
          ? course[idx][2]
          : "Check the table and column names.",
      ) +
      "</p>";
    $("scene").innerHTML =
      "<div class=empty>Correct the query and run again.</div>";
  }
}
function record(key) {
  if (!progress[key].includes(idx)) {
    progress[key].push(idx);
    save("progress", progress);
  }
}
function table(t, limit = 5000, marks = []) {
  if (!t?.cols.length) return "<div class=empty>Waiting for a query…</div>";
  return (
    "<table><thead><tr>" +
    t.cols.map((c) => "<th>" + esc(c) + "</th>").join("") +
    "</tr></thead><tbody>" +
    t.rows
      .slice(0, limit)
      .map(
        (r, i) =>
          '<tr class="' +
          (marks[i] || "") +
          '">' +
          r
            .map(
              (v) =>
                "<td>" +
                (v === null ? "<small>NULL</small>" : esc(v)) +
                "</td>",
            )
            .join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table>" +
    (!t.rows.length
      ? "<div class=empty>No matching rows</div>"
      : t.rows.length > limit
        ? "<div class=empty>Showing " +
          limit +
          " of " +
          t.rows.length +
          "</div>"
        : "")
  );
}
function grid(t, title, marks = []) {
  return (
    "<div class=grid><div class=title>" +
    icon("table-2") +
    esc(title) +
    "<span class=flex></span><small>" +
    rows(t) +
    "</small></div><div class=scroll>" +
    table(t, 50, marks) +
    "</div></div>"
  );
}
function lane(label, body, cls) {
  return (
    '<div class="lane ' +
    cls +
    '"><div class=label>' +
    label +
    "</div>" +
    body +
    "</div>"
  );
}
function appCards(t, title, waiting) {
  let cols = t.cols.map((x) => x.toLowerCase()),
    name = cols.findIndex((x) => /^(name|title|item|product)$/.test(x));
  if (name < 0)
    name = Math.max(0, t.rows[0]?.findIndex((x) => typeof x === "string") ?? 0);
  let amount = cols.indexOf("price");
  if (amount < 0) amount = cols.length - 1;
  let html = t.rows
    .slice(0, 50)
    .map((r) => {
      let sub = r
        .map((v, j) =>
          j === name || j === amount || cols[j] === "id"
            ? ""
            : (cols[j] === "rating" ? "★ " : "") + String(v ?? "NULL"),
        )
        .filter(Boolean)
        .join(" · ");
      let right =
        amount === name
          ? ""
          : (cols[amount] === "price" ? "$" : "") + (r[amount] ?? "NULL");
      return (
        "<div class=card>" +
        icon(
          {
            Lamp: "lamp",
            Desk: "monitor",
            Chair: "armchair",
            Mug: "coffee",
            Rug: "layout-grid",
            Shelf: "library",
            Vase: "flower",
          }[r[name]] || "box",
        ) +
        "<span class=flex>" +
        esc(r[name] ?? "NULL") +
        "<small>" +
        esc(sub) +
        "</small></span>" +
        esc(right) +
        "</div>"
      );
    })
    .join("");
  return (
    "<div class=phone><div class=browser>preview.local / data</div><h3>" +
    esc(title) +
    "</h3><div class=cards>" +
    (waiting
      ? "<div class=skeleton></div>".repeat(5)
      : html || "<p>No records</p>") +
    "</div></div>"
  );
}
function intro() {
  return mode === "learn" && idx === 0;
}
let view = 0,
  metric = -1,
  shown = null;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function wave() {
  const w = $("wave");
  w.innerHTML =
    '<defs><linearGradient id="spectrum"><stop stop-color="#5e32ed"/><stop offset=".42" stop-color="#8865ff"/><stop offset=".74" stop-color="#da8fff"/><stop offset="1" stop-color="#53b8fc"/></linearGradient></defs>';
  for (let i = 0; i < 66; i++) {
    const u = i / 65,
      p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute(
      "d",
      "M0 " +
        (82 + 52 * u) +
        " C 168 " +
        (158 - 195 * u) +
        " 143 " +
        (-95 + 255 * u) +
        " 318 " +
        (99 + 36 * u) +
        " S 465 " +
        (-100 + 340 * u) +
        " 670 " +
        (75 - 45 * u),
    );
    p.setAttribute("stroke", "url(#spectrum)");
    p.setAttribute("stroke-width", "1.05");
    p.setAttribute("opacity", ".72");
    p.setAttribute("fill", "none");
    w.append(p);
    if (!reduced.matches)
      p.animate(
        [
          { transform: "translateY(-5px)" },
          { transform: "translateY(7px)" },
          { transform: "translateY(-5px)" },
        ],
        {
          duration: 6800,
          iterations: Infinity,
          delay: -i * 49,
          easing: "ease-in-out",
        },
      );
  }
}
function summaryProgress() {
  $("progress").innerHTML =
    'Course progress<progress max="' +
    course.length +
    '" value="' +
    progress.lessons.length +
    '"></progress><span>' +
    progress.lessons.length +
    " of " +
    course.length +
    " lessons</span>";
}
function schema() {
  let data = mode === "practice" ? tables : demo;
  $("count").textContent = data.length;
  $("schema").innerHTML =
    data
      .map(
        (t, i) =>
          `<details ${i === 0 ? "open" : ""}><summary>${icon("chevron-right")}${icon("table-2")}${esc(t.name)}<span class=flex></span><small>${rows(t)}</small></summary>${t.cols.map((c, j) => `<button class=column title="Insert column" onclick="insertCol(${i},${j})">${icon(t.types[j] === "TEXT" ? "type" : "hash")}${esc(c)}<span class=flex></span><small>${t.types[j]}</small></button>`).join("")}</details>`,
      )
      .join("") || "<p class=empty>Add a table to get started.</p>";
  icons();
}
function insertCol(i, j) {
  const c = (mode === "practice" ? tables : demo)[i].cols[j];
  sql.setRangeText(quote(c), sql.selectionStart, sql.selectionEnd, "end");
  sql.focus();
  sql.oninput();
}
function nav() {
  $("nav").innerHTML = [
    ["Studio", "panels-top-left", "practice()", "practice"],
    ["History", "history", "historyBox()"],
    ["Lessons", "book-open", "catalog()", "learn"],
    ["Challenges", "trophy", "catalog('challenge')", "challenge"],
    ["Cheatsheets", "notebook-text", "catalog('cheat')"],
    ["Progress", "chart-no-axes-column", "stats()"],
  ]
    .map(
      ([name, sym, action, m], i) =>
        (i === 2 ? "<div class=divider>LEARNING</div>" : "") +
        '<button class="' +
        (mode === m ? "active" : "") +
        '" onclick="' +
        action +
        '">' +
        icon(sym) +
        name +
        "</button>",
    )
    .join("");
  $("heading").textContent =
    mode === "practice"
      ? "Query studio"
      : mode === "learn"
        ? "SQL lessons"
        : "Challenges";
  $("chapter").textContent =
    mode === "practice" ? "Examples ▾" : idx + 1 + ". " + course[idx][1] + " ▾";
  $("chapter").onclick = () => catalog(mode === "practice" ? "learn" : mode);
  summaryProgress();
  schema();
}
function cancelFlights() {
  shown = null;
}

function focusMode() {
  document.body.classList.toggle("focus");
}
function switchView(i) {
  view = i;
  render();
}
const covers = [
  ["#8d60ff", "#2f1668"],
  ["#feab56", "#f35472"],
  ["#3bdbd7", "#1644a7"],
  ["#ff8abd", "#9536c0"],
  ["#ffc553", "#f76739"],
  ["#9bcaff", "#3552cc"],
  ["#2ad3bb", "#115952"],
];
function numeric(t) {
  return t.cols
    .map((_, i) => i)
    .filter(
      (i) =>
        t.rows.some((r) => r[i] != null) &&
        t.rows.every((r) => r[i] == null || typeof r[i] === "number"),
    );
}
function plot(t) {
  let nums = numeric(t);
  if (!nums.length)
    return "<div class=empty>Choose a step with numeric values to plot a chart.</div>";
  if (!nums.includes(metric)) metric = nums.at(-1);
  let label = t.cols.findIndex((_, i) => !nums.includes(i)),
    max = Math.max(...t.rows.map((r) => Math.abs(r[metric]))) || 1;
  return (
    '<div class=plot><div>Measure &nbsp;<select aria-label="Measure" onchange="metric=Number(this.value);render()">' +
    nums
      .map(
        (i) =>
          '<option value="' +
          i +
          '" ' +
          (i === metric ? "selected" : "") +
          ">" +
          esc(t.cols[i]) +
          "</option>",
      )
      .join("") +
    "</select></div>" +
    t.rows
      .slice(0, 40)
      .map(
        (r, i) =>
          "<div class=line><span>" +
          esc(r[label] ?? "#" + (i + 1)) +
          '</span><div class=flex><i style="width:' +
          (Math.abs(r[metric]) * 100) / max +
          "%;animation-delay:" +
          Math.min(i * 55, 500) +
          "ms;" +
          (r[metric] < 0 ? "background:#ec7092" : "") +
          '"></i></div>' +
          esc(r[metric] ?? "NULL") +
          "</div>",
      )
      .join("") +
    (t.rows.length > 40 ? "First 40 rows" : "") +
    "</div>"
  );
}
function rich(t, marks) {
  const m = numeric(t)
    .filter((i) => !/^id$|_id$/i.test(t.cols[i]))
    .at(-1);
  const max = Math.max(...t.rows.map((r) => Math.abs(r[m] || 0))) || 1;
  const music =
    t.cols.includes("track") && active.some((x) => x.name === "tracks");
  const markup = table(t, 150, marks);
  $("scene").innerHTML = markup;
  const trs = [...$("scene").querySelectorAll("tbody tr")];
  trs.forEach((tr, i) => {
    const r = t.rows[i];
    Array.from(tr.cells).forEach((td, j) => {
      let c = t.cols[j],
        v = r[j];
      if (music && c === "track") {
        let n = tracks.rows.findIndex((x) => x[0] === v),
          [a, b] = covers[(n < 0 ? i : n) % covers.length];
        td.innerHTML =
          '<span class=art style="--a:' +
          a +
          ";--b:" +
          b +
          '"></span>' +
          td.innerHTML;
      }
      if (c === "genre" || c === "category") {
        const colors = [
          ["#eee9ff", "#7044cb"],
          ["#e2f7f0", "#11785e"],
          ["#ffeadc", "#ae511e"],
          ["#e0efff", "#2870c4"],
          ["#ffe6ef", "#ae316c"],
        ];
        let n = ["Electronic", "Indie", "Pop", "Ambient", "Jazz"].indexOf(v),
          [bg, fg] = colors[n < 0 ? String(v).length % 5 : n];
        td.innerHTML =
          '<span class=tag style="background:' +
          bg +
          ";color:" +
          fg +
          '">' +
          td.innerHTML +
          "</span>";
      }
      if (j === m && v != null)
        td.innerHTML =
          '<span class=meter><i style="width:' +
          (Math.abs(v) / max) * 100 +
          '%"></i></span>' +
          td.innerHTML;
    });
  });
}
function render() {
  if (!steps.length) return;
  const scene = $("scene"),
    s = steps[pos],
    previous = steps[pos - 1]?.out,
    out = s.out,
    last = pos === steps.length - 1,
    special = intro();
  const old = new Map();
  if (shown)
    scene.querySelectorAll("tbody tr").forEach((tr, i) => {
      const key = JSON.stringify(shown.rows[i]);
      if (!old.has(key)) old.set(key, []);
      old.get(key).push(tr.getBoundingClientRect().top);
    });
  if (special) final = out;
  let filter =
    !special &&
    previous &&
    ["WHERE", "LIMIT", "HAVING"].includes(s.key) &&
    previous.cols.length === out.cols.length;
  let t = filter && view === 0 ? previous : out,
    marks = [];
  if (filter) {
    let counts = new Map();
    out.rows.forEach((r) => {
      let k = JSON.stringify(r);
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    marks = previous.rows.map((r) => {
      let k = JSON.stringify(r);
      if (!counts.get(k)) return "miss";
      counts.set(k, counts.get(k) - 1);
      return "match";
    });
  }
  if (special && view === 0) t = pos >= 3 ? updated : demo[0];
  if (special && pos >= 3) marks = ["match", "", "", "", "", "", "match"];
  let label = special
    ? "Products"
    : active.length === 1
      ? active[0].name
      : "Query data";
  $("caption").innerHTML =
    icon("table-2") +
    esc(label) +
    " <small>" +
    (filter ? out.rows.length + " of " + rows(previous) : rows(t)) +
    "</small>";
  $("views").innerHTML = ["Table", "Chart", "App preview"]
    .map(
      (a, i) =>
        '<button title="' +
        a +
        '" aria-label="' +
        a +
        '" class="' +
        (i === view ? "active" : "") +
        '" onclick="switchView(' +
        i +
        ')">' +
        icon(["table-2", "chart-column", "panels-top-left"][i]) +
        "</button>",
    )
    .join("");
  if (view === 1) scene.innerHTML = plot(t);
  else if (view === 2)
    scene.innerHTML = appCards(out, label, special && pos < 2);
  else if (special && pos >= 2)
    scene.innerHTML =
      "<div class=story>" +
      grid(t, "products", marks) +
      appCards(out, label, false) +
      "</div>";
  else rich(t, marks);
  scene.scrollTop = 0;
  if (!reduced.matches) {
    scene.querySelectorAll("tbody tr,.card").forEach((el, i) => {
      if (i > 35) return;
      const y = old.get(JSON.stringify(t.rows[i]))?.shift(),
        dy = y === undefined ? 0 : y - el.getBoundingClientRect().top;
      const dropping = el.classList.contains("miss");
      const frames = dropping
        ? [
            { opacity: 1, transform: "none" },
            { opacity: 0.5, transform: "translateX(12px)" },
            { opacity: 1, transform: "none" },
          ]
        : [
            {
              opacity: dy ? 1 : 0,
              transform: dy
                ? "translateY(" + dy + "px)"
                : "translateY(14px) scale(.985)",
            },
            { opacity: 1, transform: "none" },
          ];
      el.animate(frames, {
        duration: (dy ? 820 : 520) / speed,
        delay: Math.min(65 * i, 550) / speed,
        easing: "cubic-bezier(.2,.78,.25,1)",
        fill: "backwards",
      });
    });
  }
  shown = view === 0 ? t : null;
  $("track").innerHTML = steps
    .map(
      (x, i) =>
        '<button class="' +
        (pos === i ? "active" : pos > i ? "past" : "") +
        '" onclick="jump(' +
        i +
        ')"><small>' +
        (pos > i ? "✓" : i + 1) +
        "</small>" +
        esc(x.key) +
        "</button>",
    )
    .join(icon("chevron-right"));
  const track = $("track"),
    button = track.querySelector(".active");
  track.scrollLeft +=
    button.getBoundingClientRect().left -
    track.getBoundingClientRect().left -
    track.clientWidth / 2 +
    button.offsetWidth / 2;
  $("total").textContent = "Result · " + rows(final);
  $("status").textContent = "Step " + (pos + 1) + " of " + steps.length;
  const titles = {
    FROM: "Read the source table",
    WHERE: "Filter rows",
    SELECT: "Select columns",
    "ORDER BY": "Sort rows",
    "GROUP BY": "Group and summarize",
    HAVING: "Filter groups",
    LIMIT: "Limit the result",
    RESULT: "Complete query",
  };
  let explanation = filter
    ? out.rows.length +
      " of " +
      rows(previous) +
      " match. " +
      (view === 0
        ? "Dimmed rows are excluded."
        : "Showing matching rows only.") +
      ""
    : s.key === "FROM"
      ? "Start with " + rows(out) + " before applying the next clause."
      : s.key === "SELECT"
        ? "The result now contains " + out.cols.length + " selected columns."
        : s.key === "ORDER BY"
          ? "Rows move into the requested order."
          : "This step returns " + rows(out) + ".";
  $("info").innerHTML = special
    ? "<h3>" + story[pos] + "</h3><p>" + explanations[pos] + "</p>"
    : "<h3>" +
      esc(mode === "challenge" ? course[idx][1] : titles[s.key] || s.key) +
      "</h3><p>" +
      esc(mode === "practice" ? explanation : course[idx][2]) +
      " <code>" +
      esc(s.sql) +
      "</code></p>" +
      (mode === "challenge" ? "<b>" + esc(challengeText) + "</b>" : "");
  if (!reduced.matches)
    $("info").animate(
      [
        { opacity: 0, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 360 },
    );
  $("prev").disabled = pos === 0;
  $("next").disabled = $("play").disabled = false;
  $("next").title = last
    ? mode === "practice" || idx === course.length - 1
      ? "Replay"
      : "Next lesson"
    : "Next step";
  if (mode === "learn" && last) {
    record("lessons");
    summaryProgress();
  }
  icons();
}
function stop() {
  clearTimeout(timer);
  timer = null;
  $("play").innerHTML = icon("play");
  $("play").title = "Play steps";
  icons();
}
function jump(i) {
  stop();
  pos = i;
  render();
}
function move(d) {
  if (!steps.length) return;
  if (
    pos + d === steps.length &&
    mode !== "practice" &&
    idx < course.length - 1
  )
    return load(idx + 1, mode);
  jump(Math.max(0, (pos + d) % steps.length));
}
function auto() {
  if (timer) return stop();
  if (!steps.length) return;
  if (pos === steps.length - 1) pos = 0;
  $("play").title = "Pause";
  $("play").innerHTML = icon("pause");
  function tick() {
    render();
    timer = setTimeout(
      () => {
        if (pos === steps.length - 1) stop();
        else {
          pos++;
          tick();
        }
      },
      (intro() && pos === 0 ? 1200 : 2600) / speed,
    );
  }
  tick();
}
function speedUp() {
  speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : speed === 2 ? 0.5 : 1;
  $("speed").textContent = speed + "×";
}
function results() {
  if (final)
    show(
      "Result · " + rows(final),
      '<div style="overflow:auto">' + table(final) + "</div>",
    );
  else toast("Run a query first");
}
function downloadResult() {
  if (!final?.cols.length) return toast("Run a query first");
  let a = document.createElement("a");
  a.download = "result.csv";
  a.href = URL.createObjectURL(
    new Blob(
      [Papa.unparse([final.cols, ...final.rows], { escapeFormulae: true })],
      { type: "text/csv" },
    ),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
document.onkeydown = (e) => {
  if (modal.open) return;
  if (e.target.tagName === "SELECT") return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    catalog();
    return;
  }
  if (e.key === "Escape") {
    document.body.classList.remove("focus");
    $("editor").classList.remove("big");
  }
  if (e.target === sql) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") run();
    return;
  }
  if (e.key === "ArrowRight") move(1);
  if (e.key === "ArrowLeft") move(-1);
  if (e.key === "p") auto();
  if (e.key === "r") render();
};
wave();
practice(
  null,
  read("draft", null) ??
    (tables.some(
      (t) => t.name === "tracks" && t.cols.join() === tracks.cols.join(),
    )
      ? openingQuery
      : null),
);
