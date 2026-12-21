const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

// تنظيف أسماء الملفات من الفراغات والأحرف المخفية
const BAD = /[\s\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
for (const f of fs.readdirSync(__dirname)) {
  const clean = f.replace(BAD, "");
  if (clean !== f && !fs.existsSync(path.join(__dirname, clean))) {
    fs.renameSync(path.join(__dirname, f), path.join(__dirname, clean));
    console.log("تم إصلاح اسم الملف:", JSON.stringify(f), "->", clean);
  }
}

try {
  if (!fs.existsSync(path.join(__dirname, "node_modules", "nextgen-fca"))) {
    execSync("npm install", { cwd: __dirname, stdio: "inherit" });
  }
} catch (e) {
  console.log("npm install failed:", e.message);
}

try {
  require("./bot.js");
} catch (e) {
  console.log("BOT LOAD ERROR:", e.message);
  console.log(String(e.stack).split("\n").slice(0, 6).join("\n"));
  process.exit(1);
}
