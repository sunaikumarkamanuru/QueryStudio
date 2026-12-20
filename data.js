function parse(name, str) {
  let { data, errors } = Papa.parse(str.trim(), {
    delimiter: str.split("\n")[0].includes("\t") ? "\t" : ",",
    skipEmptyLines: "greedy",
  });
  if (errors.length) throw Error(errors[0].message);
  let cols = data.shift()?.map((c) => c.trim());
  if (
    name.includes("\0") ||
    cols?.some((c) => c.includes("\0")) ||
    !name ||
    !cols?.length ||
    cols.some((c) => !c) ||
    new Set(cols.map((c) => c.toLowerCase())).size !== cols.length
  )
    throw Error("Give the table and each column a unique, nonempty name.");
  if (data.some((r) => r.length !== cols.length))
    throw Error(
      "Each row needs " + cols.length + " values, including empty cells.",
    );
  if (data.length > 5000) throw Error("Import up to 5,000 rows per table.");
  let rows = data.map((r) =>
    r.map((v) => (v === "" || v === "NULL" ? null : v)),
  );
  let types = cols.map((_, i) => {
    let a = rows.map((r) => r[i]).filter((v) => v !== null);
    return a.length &&
      a.every(
        (v) =>
          /^-?(0|[1-9]\d*)(\.\d+)?$/.test(v) &&
          Math.abs(Number(v)) <= Number.MAX_SAFE_INTEGER,
      )
      ? a.some((v) => v.includes("."))
        ? "REAL"
        : "INTEGER"
      : "TEXT";
  });
  return { name, cols, rows, types };
}
const demo = [
  parse(
    "products",
    `id,name,category,price,rating
1,Lamp,Lighting,40,4.6
2,Desk,Furniture,120,4.8
3,Chair,Furniture,75,4.1
4,Mug,Kitchen,12,4.9
5,Rug,Decor,60,3.9
6,Shelf,Furniture,90,4.3`,
  ),
  parse(
    "sales",
    `id,product_id,buyer,qty
1,2,Mira,1
2,1,Ravi,2
3,4,,3
4,1,Mira,2
5,3,Sam,1
6,2,Ravi,1`,
  ),
];
const updated = parse(
  "products",
  Papa.unparse([
    demo[0].cols,
    ...demo[0].rows,
    ["7", "Vase", "Decor", "30", "4.4"],
  ]).replace("Lighting,40", "Lighting,35"),
);
if (typeof module !== "undefined") module.exports = {demo,parse,updated};
