const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

console.log("=== index.js v3 ===", new Date().toISOString());
const files = fs.readdirSync(__dirname);
console.log("FILES:", JSON.stringify(files));

try {
  if (!fs.existsSync(path.join(__dirname, "node_modules", "nextgen-fca"))) {
    execSync("npm install", { cwd: __dirname, stdio: "inherit" });
  }
} catch (e) {
  console.log("npm install failed:", e.message);
}

const botFile = files.find(f => f.replace(/\s/g, "").toLowerCase() === "bot.js");
console.log("BOT FILE:", JSON.stringify(botFile));

try {
  require(path.join(__dirname, botFile || "bot.js"));
} catch (e) {
  console.log("BOT LOAD ERROR:", e.message);
  console.log(String(e.stack).split("\n").slice(0, 6).join("\n"));
  process.exit(1);
}
