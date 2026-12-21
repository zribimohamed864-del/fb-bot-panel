const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

try {
  if (!fs.existsSync(path.join(__dirname, "node_modules", "nextgen-fca"))) {
    execSync("npm install", { cwd: __dirname, stdio: "inherit" });
  }
} catch (e) {
  console.log("npm install failed:", e.message);
}

require("./bot.js");
