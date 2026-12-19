const fs = require("fs");
const path = require("path");
const login = require("nextgen-fca");
const normCookies = require("./cookies.js");

const DIR = path.join(__dirname, "accounts");
const DATA = path.join(__dirname, "data");
fs.mkdirSync(DATA, { recursive: true });
const DB_FILE = path.join(DATA, "add.state.json");
const ADMINS = fs.readFileSync(path.join(__dirname, "admin.txt"), "utf8").split(/[\s,]+/).filter(Boolean);
const MAXG = 250; // أقصى عدد أعضاء للجروب

const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const em = e => String((e && (e.message || e.error)) || (typeof e === "string" ? e : JSON.stringify(e))).slice(0, 160);
const norm = s => (s || "").replace(/[\u200e\u200f\u202a-\u202e\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();

process.on("uncaughtException", e => log("خطأ:", e && e.message));
process.on("unhandledRejection", e => log("خطأ:", (e && e.message) || e));
process.on("exit", code => log("PROCESS EXIT, code:", code));
process.on("SIGTERM", () => { log("SIGTERM: السيرفر هو اللي وقّف البوت"); process.exit(0); });

// ================= الحالة (تُحفظ في ملف) =================
// db.pending[targetThread] = [{ id, reportTo }]  — id = رقم الحساب المنتظر، reportTo = الجروب اللي يوصله خبر النتيجة
// db.done = ["targetThread:id", ...]  — اللي انضافوا، باش ما نعاود نحاول فيهم
// db.tidName = { threadID: "اسم الجروب" }  — ذاكرة أسماء الجروبات، تُستعمل بأمر "تحكم"
let db = { pending: {}, done: [], tidName: {} };
try { db = { ...db, ...JSON.parse(fs.readFileSync(DB_FILE, "utf8")) }; } catch (e) {}
for (const t in db.pending) db.pending[t] = [].concat(db.pending[t]).filter(x => x && x.id);
const saveDB = () => { try { fs.writeFileSync(DB_FILE, JSON.stringify(db)); } catch (e) { log("save err:", e.message); } };
const pq = t => [].concat(db.pending[String(t)] || []);
const cacheName = (t, name) => { if (name) { db.tidName[String(t)] = name; saveDB(); } };

let api = null;
let blockUntil = 0;
const flying = new Set();
const lastIE = {}; // آخر سبب فشل في قراءة معلومات كل جروب (للتشخيص)
const tnFetching = new Set(); // جروبات قيد جلب اسمها الآن (لمنع التكرار)

// ================= أدوات أساسية =================
function say(t, text) {
  if (!api || !t) return Promise.resolve();
  return new Promise(res => {
    try {
      api.sendMessage(text, t, e => { if (e) log("send error in", t, ":", em(e)); res(); });
    } catch (e) { log("send exception:", e.message); res(); }
  });
}

function getInfo(t) {
  return new Promise(r => {
    if (!api) { lastIE[t] = "لا يوجد اتصال"; return r(null); }
    let done = false, to = null;
    const fin = d => {
      if (done) return;
      done = true; clearTimeout(to);
      if (d && (d.threadName || d.name)) cacheName(t, d.threadName || d.name);
      r(d || null);
    };
    to = setTimeout(() => { lastIE[t] = "انتهت المهلة"; fin(null); }, 15000);
    const tryDep = prev => {
      if (typeof api.getThreadInfoDeprecated !== "function") { lastIE[t] = prev; return fin(null); }
      try {
        api.getThreadInfoDeprecated(t, (e2, d2) => {
          if (e2 || !d2) { lastIE[t] = prev + " | " + em(e2); return fin(null); }
          fin(d2);
        });
      } catch (e) { lastIE[t] = prev + " | " + em(e); fin(null); }
    };
    try { api.getThreadInfo(t, (e, d) => { if (e || !d) return tryDep(em(e) || "لا بيانات"); fin(d); }); }
    catch (e) { tryDep(em(e)); }
  });
}

// يلقى رقم الجروب من اسمه (من ذاكرة الأسماء)، أو يستعمل الرقم مباشرة لو كتبته
function findThreadByName(target) {
  if (/^\d{5,}$/.test(target)) return [String(target)];
  const key = norm(target);
  const entries = Object.entries(db.tidName);
  let exact = entries.filter(([id, n]) => norm(n) === key).map(([id]) => id);
  if (exact.length) return exact;
  return entries.filter(([id, n]) => norm(n).includes(key) || key.includes(norm(n))).map(([id]) => id);
}

// باش ما نضيعش وقت: نحاول نعرف اسم أي جروب يوصلنا منه كلام، أول ما نشوفو (باش "تحكم" يلقاه بعدين)
function learnThreadName(t) {
  const tid = String(t);
  if (db.tidName[tid] || tnFetching.has(tid)) return;
  tnFetching.add(tid);
  getInfo(tid).finally(() => tnFetching.delete(tid));
}

// ================= منطق الإضافة =================
function addFinish(target, id) {
  const list = pq(target);
  const entry = list.find(x => x.id === id);
  db.pending[target] = list.filter(x => x.id !== id);
  if (!db.done.includes(target + ":" + id)) db.done.push(target + ":" + id);
  flying.delete(target + ":" + id);
  saveDB();
  if (entry) say(entry.reportTo, "✅ تمت الإضافة " + id + " في " + (db.tidName[target] || target));
  // بمجرد ما يخلص مكان، نحاول نكمل القائمة فوراً بلا أي تأخير
  addNext(target);
}

function addNext(target, skip = new Set()) {
  if (!api) return;
  if (typeof api.addUserToGroup !== "function") { log("addUserToGroup غير مدعومة في هذي المكتبة"); return; }
  if (blockUntil && Date.now() < blockUntil) return;
  const list = pq(target);
  const entry = list.find(x => !flying.has(target + ":" + x.id) && !skip.has(x.id));
  if (!entry) return;
  const key = target + ":" + entry.id;
  flying.add(key);
  const t0 = Date.now();
  try {
    api.addUserToGroup(entry.id, target, e => {
      log("add", entry.id, "->", target, e ? "فشل" : "أُرسل", Date.now() - t0, "ms");
      if (e) {
        const m = em(e);
        log("add err:", m);
        flying.delete(key);
        if (/1390008|3252001|too fast|blocked/i.test(m)) {
          blockUntil = Date.now() + 3 * 3600 * 1000;
          say(entry.reportTo, "⛔ توقفت الإضافة مؤقتاً (حماية من حظر فيسبوك)، تكمل تلقائياً بعد حوالي 3 ساعات");
          return;
        }
        return addNext(target, skip.add(entry.id));
      }
      // ننتظر شوي باش نشوف واش دخل فعلاً، وإلا نخبر إنه باقي معلّق
      setTimeout(() => {
        flying.delete(key);
        if (pq(target).some(x => x.id === entry.id)) say(entry.reportTo, "⚠️ " + entry.id + " ما دخل بعد (يمكن يحتاج موافقة)، باقي في الانتظار");
      }, 5000);
    });
  } catch (e) { flying.delete(key); log("add exception:", em(e)); }
}

// فحص دوري كل 30 ثانية: شبكة أمان لو فاتنا حدث (دخول/خروج) أو تحرر مكان
function pollLoop() {
  setInterval(() => {
    if (!api) return;
    for (const target of Object.keys(db.pending)) {
      if (!pq(target).length) continue;
      getInfo(target).then(info => {
        if (!info) return;
        const ids = (info.participantIDs || []).map(String);
        for (const entry of pq(target).slice()) if (ids.includes(entry.id)) addFinish(target, entry.id);
        if (ids.length < MAXG) addNext(target);
      }).catch(() => {});
    }
  }, 30000);
}

// ================= الأوامر =================
// target: الجروب اللي تنفّذ فيه الإضافة | reportTo: الجروب اللي توصله كل الردود والنتائج
async function runCommand(target, reportTo, raw) {
  const sayR = text => say(reportTo, text);
  const body = raw.trim();
  const [cmd, ...rest] = body.split(/\s+/);
  const c = norm(cmd).replace(/^!/, "");
  const full = norm(body).replace(/^!/, "");
  const arg = rest.join(" ");

  if (c === "اضافة") {
    const id = (arg.match(/(?:id=|^)(\d{6,})/) || [])[1];
    if (!id) return sayR("أرسل: اضافة رقم الحساب");
    if (db.done.includes(target + ":" + id)) return sayR("هذا الحساب انضاف من قبل");
    if (pq(target).some(x => x.id === id)) return sayR("موجود في قائمة الانتظار أصلاً");
    const info = await getInfo(target);
    if (!info || !info.participantIDs) return sayR("ما قدرت أقرأ معلومات الجروب ⚠️\n" + (lastIE[target] || ""));
    const ids = info.participantIDs.map(String);
    if (ids.includes(id)) return sayR("موجود في القروب أصلاً");
    db.pending[target] = [...pq(target), { id, reportTo }];
    saveDB();
    if (ids.length >= MAXG) { sayR("⏳ القروب مليان، رقمه في قائمة الانتظار: " + pq(target).length); return; }
    addNext(target);
    return sayR("⏳ جاري إضافة " + id + " في " + (db.tidName[target] || target));
  }

  if (full === "قائمة") {
    const groups = Object.keys(db.pending).filter(g => pq(g).length);
    if (!groups.length) return sayR("القائمة فاضية");
    return sayR(groups.map(g => "📌 " + (db.tidName[g] || g) + "\n" + pq(g).map((x, i) => (i + 1) + ". " + x.id).join("\n")).join("\n\n"));
  }

  if (full === "الغاء") {
    if (!pq(target).length) return sayR("ما فيه انتظار بهذا الجروب");
    delete db.pending[target];
    saveDB();
    return sayR("تم إلغاء انتظار " + (db.tidName[target] || target));
  }
  // أمر غير معروف: نسكت، باش ما نرد على كل كلام عادي
}

// ================= معالجة الأحداث =================
async function onEvent(ev) {
  if (!ev) return;

  if (ev.type === "event" && ev.logMessageType === "log:unsubscribe") {
    const target = String(ev.threadID);
    const left = String((ev.logMessageData || {}).leftParticipantFbId);
    log("خرج", left, "من", target);
    if (pq(target).some(x => x.id === left)) addFinish(target, left);
    if (pq(target).length) addNext(target); // فوري، بدون أي تأخير
    return;
  }

  if (ev.type === "event" && ev.logMessageType === "log:subscribe") {
    const target = String(ev.threadID);
    const added = (ev.logMessageData && ev.logMessageData.addedParticipants) || [];
    for (const p of added) {
      const pid = String(p.userFbId || p.userID || p.id);
      if (pq(target).some(x => x.id === pid)) addFinish(target, pid);
    }
    return;
  }

  if (ev.type === "friend_request_received") {
    log("طلب صداقة وصل", ev.actorFbId);
    if (typeof api.handleFriendRequest !== "function") return log("قبول الصداقة غير مدعوم");
    setTimeout(() => {
      try { api.handleFriendRequest(ev.actorFbId, true, x => log(x ? "friend err: " + em(x) : "تم قبول الصداقة")); }
      catch (e) { log("friend err:", em(e)); }
    }, 2000 + Math.random() * 3000);
    return;
  }

  if (ev.type !== "message" && ev.type !== "message_reply") return;
  const raw = (ev.body || "").trim();
  if (!raw) return;
  const t = String(ev.threadID);

  if (norm(raw) === "ايدي") {
    return say(t, "🤖 بوت الإضافة يسمعك ✅\n🆔 رقمك: " + ev.senderID + "\n💬 رقم هذا الجروب: " + t);
  }

  if (!ADMINS.includes(String(ev.senderID))) {
    log("رسالة من غير أدمن (تجاهلتها): جروب", t, "مرسل", ev.senderID);
    return;
  }

  learnThreadName(t); // نحفظ اسم هذا الجروب أول ما نشوف رسالة منه، باش "تحكم" يلقاه بالاسم

  // ---- التحكم عن بعد: "تحكم اسم الجروب: الأمر" ----
  const rc = raw.match(/^تحكم\s+(?:في\s+)?(.+?)\s*:\s*([\s\S]+)$/);
  if (rc) {
    const targetName = rc[1].trim(), cmdText = rc[2].trim();
    const matches = findThreadByName(targetName);
    if (matches.length === 0) {
      return say(t, "ما لقيت جروب بهذا الاسم '" + targetName + "' 😕\nاستخدم رقم الجروب (ID) مباشرة، أو خلّي البوت يشوف رسالة واحدة من ذاك الجروب قبل عشان يحفظ اسمه.");
    }
    if (matches.length > 1) {
      return say(t, "فيه أكثر من جروب يطابق '" + targetName + "':\n" + matches.map((id, i) => (i + 1) + ". " + (db.tidName[id] || id) + " (" + id + ")").join("\n") + "\nاستخدم رقم الجروب (ID) عشان تحدده بدقة.");
    }
    const tid = matches[0];
    log("تحكم عن بعد:", t, "->", tid, ":", cmdText);
    return runCommand(tid, t, cmdText); // كل الردود ترجع لهذا الجروب (t)، ولا شيء يُكتب في الجروب المستهدف
  }

  // ---- أمر مباشر داخل نفس الجروب (بدون تحكم عن بعد) ----
  return runCommand(t, t, raw);
}

// ================= الاتصال وإعادة المحاولة =================
function readCookies() {
  try {
    const files = fs.readdirSync(DIR).filter(x => x.endsWith(".json"));
    const f = files.find(x => x === path.basename(__dirname) + ".json") || files[0];
    if (f) {
      const p = path.join(DIR, f);
      return { state: normCookies(fs.readFileSync(p, "utf8")), src: "accounts/" + f, file: p };
    }
  } catch (e) { log("accounts read err:", e.message); }
  return { state: [], src: "لا يوجد ملف كوكيز", file: path.join(DIR, "__missing__.json") };
}
const mtimeOf = p => { try { return fs.statSync(p).mtimeMs; } catch (e) { return 0; } };

const WAITS = [60, 300, 900, 3600, 10800];
async function main() {
  pollLoop();
  let fails = 0;
  while (true) {
    const ck = readCookies();
    const names = ck.state.map(x => x.key);
    log("cookies من", ck.src, ":", ck.state.length, names.join(","));
    if (!names.includes("c_user") || !names.includes("xs")) {
      log("❌ الكوكيز ناقصة (لازم c_user و xs). احفظ كوكيز جديدة من اللوحة...");
      const mt0 = mtimeOf(ck.file), t0 = Date.now();
      while (mtimeOf(ck.file) === mt0 && Date.now() - t0 < 3600 * 1000) await sleep(20000);
      continue;
    }
    try {
      api = await new Promise((res, rej) => login({ appState: ck.state }, (e, a) => (e ? rej(e) : res(a))));
      api.setOptions({ listenEvents: true, selfListen: false, logLevel: "silent" });
      try { fs.writeFileSync(ck.file, JSON.stringify(api.getAppState())); } catch (e) {}
      fails = 0;
      log("bot ready:", api.getCurrentUserID());
      let stopFn = null;
      await new Promise(resolve => {
        stopFn = api.listenMqtt((err, ev) => {
          if (err) { log("listen error:", em(err)); return resolve(); }
          onEvent(ev).catch(e => log("onEvent err:", e.message));
        });
      });
      try { stopFn && stopFn(); } catch (e) {}
      api = null;
      log("انقطع الاتصال، إعادة المحاولة بعد دقيقتين...");
      await sleep(120000);
    } catch (e) {
      api = null; fails++;
      let d; try { d = JSON.stringify(e); } catch (x) { d = String(e); }
      log("LOGIN FAILED:", em(e), String(d).slice(0, 300), "(محاولة " + fails + ")");
      await sleep(WAITS[Math.min(fails, WAITS.length) - 1] * 1000);
    }
  }
}
log("add-bot.js started, node", process.version);
main();
