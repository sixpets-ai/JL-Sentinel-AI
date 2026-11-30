const fs = require("fs");
const path = "SabanaAnalyzer.tsx";
let c = fs.readFileSync(path, "utf8");
c = c.replace(
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
);
fs.writeFileSync(path, c, "utf8");
console.log("tile fix OK");
