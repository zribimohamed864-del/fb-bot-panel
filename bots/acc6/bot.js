const fs = require("fs");
const path = require("path");
const login = require("nextgen-fca");

const STATE = path.join(__dirname, "state6.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);

// يقرا الكوكيز بأي شكل ويحوّلها لـ array (نفس كودك)
function loadCookies(rawInput) {
  let c;
  if (rawInput !== undefined) c = rawInput;
  else {
    const p = require.resolve("./cookies.js");
    delete require.cache[p];
    c = require(p);
  }
  if (c && c.default) c = c.default;
  if (typeof c === "function") c = [];
  for (let i = 0; i < 3 && typeof c === "string"; i++) {
    try { c = JSON.parse(c); } catch (e) { break; }
  }
  if (typeof c === "string") {
    c = c.split(";").map((x) => x.trim()).filter(Boolean).map((x) => {
      const i = x.indexOf("=");
      return { key: x.slice(0, i), value: x.slice(i + 1) };
    });
  }
  if (c && !Array.isArray(c)) {
    if (typeof c.appState === "string") { try { c.appState = JSON.parse(c.appState); } catch (e) {} }
    if (Array.isArray(c.appState)) c = c.appState;
    else if (Array.isArray(c.cookies)) c = c.cookies;
    else c = Object.entries(c).map(([key, value]) => ({ key, value: String(value) }));
  }
  return (c || []).map((x) => ({
    ...x,
    key: x.key || x.name,
    value: String(x.value),
    domain: x.domain || ".facebook.com",
    path: x.path || "/",
  }));
}

// اللوحة تحفظ الكوكيز في accounts/ (مثل بوت 7)، فنقرا منها أول، وإلا من cookies.js
function readCookies() {
  const dir = path.join(__dirname, "accounts");
  try {
    const files = fs.readdirSync(dir).filter((x) => x.endsWith(".json"));
    const f = files.find((x) => x === path.basename(__dirname) + ".json") || files[0];
    if (f) {
      const p = path.join(dir, f);
      return { state: loadCookies(fs.readFileSync(p, "utf8")), src: "accounts/" + f, file: p };
    }
  } catch (e) { log("accounts read err:", e.message); }
  return { state: loadCookies(), src: "cookies.js", file: path.join(__dirname, "cookies.js") };
}
const mtimeOf = (p) => { try { return fs.statSync(p).mtimeMs; } catch (e) { return 0; } };

const MIN_MS = 1 * 60 * 1000;
const MAX_MS = 8 * 60 * 1000;
const rand = () => Math.floor(MIN_MS + Math.random() * (MAX_MS - MIN_MS));
const MAX_ERRS = 5;

// threadID -> { mode: "waiting" | "running", text, timer, errs }
const chats = new Map();
const sentIDs = new Set();
let api = null;
let restored = false;
const ignoredOnce = new Set();

process.on("uncaughtException", (e) => log("uncaught:", e && e.message));
process.on("unhandledRejection", (e) => log("unhandled:", (e && e.message) || e));
process.on("exit", (code) => log("PROCESS EXIT, code:", code));
process.on("SIGTERM", () => { log("SIGTERM: السيرفر هو اللي وقّف البوت"); process.exit(0); });

function saveState() {
  const o = {};
  for (const [t, c] of chats) if (c.mode === "running") o[t] = { text: c.text };
  try { fs.writeFileSync(STATE, JSON.stringify(o)); } catch (e) { log("save err:", e.message); }
}
function loadState() {
  try {
    const o = JSON.parse(fs.readFileSync(STATE, "utf8"));
    for (const t of Object.keys(o)) chats.set(t, { mode: "running", text: o[t].text, timer: null, errs: 0 });
  } catch (e) {}
}

function stop(t) {
  const c = chats.get(t);
  if (c && c.timer) clearTimeout(c.timer);
  chats.delete(t);
  saveState();
}

function schedule(t) {
  const c = chats.get(t);
  if (!c || c.mode !== "running") return;
  if (c.timer) clearTimeout(c.timer);
  const delay = rand();
  log("next send in", (delay / 60000).toFixed(1), "min", t);
  c.timer = setTimeout(() => {
    const cur = chats.get(t);
    if (!cur || cur.mode !== "running") return;
    if (!api) { log("غير متصل، تأجيل الإرسال"); return schedule(t); }
    try {
      api.sendMessage(cur.text, t, (e, info) => {
        if (e) {
          cur.errs = (cur.errs || 0) + 1;
          log("send error (" + cur.errs + "/" + MAX_ERRS + "):", (e && (e.error || e.message)) || e);
          if (cur.errs >= MAX_ERRS) { log("⏹ إيقاف التكرار بعد أخطاء متتالية في", t); return stop(t); }
          return;
        }
        cur.errs = 0;
        if (info && info.messageID) {
          sentIDs.add(String(info.messageID));
          if (sentIDs.size > 300) sentIDs.delete(sentIDs.values().next().value);
        }
      });
    } catch (e) { log("send exception:", e.message); }
    schedule(t);
  }, delay);
}

function handle(event) {
  if (!event || (event.type !== "message" && event.type !== "message_reply")) return;
  if (event.isGroup === true) return; // الخاص فقط
  const t = String(event.threadID);
  if (String(event.senderID) !== String(api && api.getCurrentUserID())) {
    if (!ignoredOnce.has(t)) { ignoredOnce.add(t); log("رسالة من طرف ثاني تجاهلتها في", t); }
    return;
  }
  if (event.messageID && sentIDs.has(String(event.messageID))) return;

  const body = (event.body || "").replace(/[\u200e\u200f\u202a-\u202e]/g, "").trim().replace(/…/g, "...");
  const c = chats.get(t);

  if (c && c.mode === "running" && c.text && (event.body || "").trim() === c.text.trim() && body !== "..." && body !== "..") return;

  if (body === "...") {
    stop(t);
    chats.set(t, { mode: "waiting", text: "", timer: null, errs: 0 });
    log("waiting for message in", t);
    return;
  }
  if (body === "..") {
    stop(t);
    log("stopped in", t);
    return;
  }
  if (c && c.mode === "waiting" && body) {
    c.text = event.body;
    c.mode = "running";
    c.errs = 0;
    saveState();
    log("started repeating in", t);
    schedule(t);
  }
}

const WAITS = [60, 300, 900, 3600, 10800];

async function main() {
  loadState();
  let fails = 0;
  while (true) {
    try {
      const ck = readCookies();
      const appState = ck.state;
      const names = appState.map((x) => x.key);
      log("cookies من", ck.src, ":", appState.length, names.join(","));
      if (!names.includes("c_user") || !names.includes("xs")) {
        log("❌ الكوكيز ناقصة (لازم c_user و xs). احفظ كوكيز جديدة من اللوحة، وأنتظر تغيّر الملف...");
        const mt0 = mtimeOf(ck.file), t0 = Date.now();
        while (mtimeOf(ck.file) === mt0 && Date.now() - t0 < 3600 * 1000) await sleep(20000);
        continue;
      }
      api = await new Promise((res, rej) => login({ appState }, (e, a) => (e ? rej(e) : res(a))));
      api.setOptions({ listenEvents: true, selfListen: true, logLevel: "silent" });
      fails = 0;
      log("bot ready:", api.getCurrentUserID());
      if (!restored) {
        restored = true;
        for (const t of chats.keys()) schedule(t);
      }
      let stopFn = null;
      await new Promise((resolve) => {
        stopFn = api.listenMqtt((err, ev) => {
          if (err) { log("listen error:", (err && (err.error || err.message)) || err); return resolve(); }
          try { handle(ev); } catch (e) { log("handle err:", e.message); }
        });
      });
      try { stopFn && stopFn(); } catch (e) {}
      api = null;
      log("انقطع الاتصال، إعادة المحاولة بعد دقيقتين...");
      await sleep(120000);
    } catch (e) {
      api = null;
      fails++;
      let d; try { d = JSON.stringify(e); } catch (x) { d = String(e); }
      log("LOGIN FAILED:", (e && (e.error || e.message)) || "", String(d).slice(0, 300), "(محاولة " + fails + ")");
      await sleep(WAITS[Math.min(fails, WAITS.length) - 1] * 1000);
    }
  }
}
log("bot.js started, node", process.version);
main();
