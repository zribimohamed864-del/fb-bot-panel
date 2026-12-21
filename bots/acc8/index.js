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

console.log("package.json موجود؟", fs.existsSync(path.join(__dirname, "package.json")));
try {
  if (!fs.existsSync(path.join(__dirname, "node_modules", "hridoy-fca"))) {
    execSync("npm install --no-audit --no-fund --loglevel=error", { cwd: __dirname, stdio: "pipe" });
    console.log("npm install: تم");
  }
} catch (e) {
  const out = String(e.stderr || "") + String(e.stdout || "");
  const lines = out.split("\n").filter(l => /error|ENOENT|enoent|git|spawn|path|syscall/i.test(l)).slice(0, 8);
  console.log("=== NPM FAILED ===");
  console.log(lines.join("\n") || e.message);
  console.log("=== END ===");
}

try {
  require("./bot.js");
} catch (e) {
  console.log("BOT LOAD ERROR:", e.message);
  console.log(String(e.stack).split("\n").slice(0, 6).join("\n"));
  process.exit(1);
}
