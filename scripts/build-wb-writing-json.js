const { execFileSync } = require("node:child_process");
const { join } = require("node:path");

execFileSync("python", [join(__dirname, "build_intermediate_kits.py"), "writing"], { stdio: "inherit" });
