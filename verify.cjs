const fs = require("fs"),
  path = require("path");
global.importScripts = () => {};
global.initSqlJs = require(path.resolve("sql-asm.js"));
require(path.resolve("engine.js"));
global.Papa = require(path.resolve("papaparse.min.js"));
const {demo:tables}=require("./data.js"); const examples=require("./course.js");
let fails = 0;
global.postMessage = (r) => {
  if (r.error) {
    console.log(global.query, r.error);
    fails++;
  }
};
(async () => {
  for (let [, , , query] of examples) {
    global.query = query;
    await onmessage({ data: { tables, query } });
  }
  console.log(examples.length, "lessons", fails, "failures");
  process.exitCode = fails ? 1 : 0;
})();
