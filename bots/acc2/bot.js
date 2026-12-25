const fs = require("fs"), path = require("path");
const login = require("nextgen-fca");
const DIR = path.join(__dirname, "accounts");
const DATA = path.join(__dirname, "data");
fs.mkdirSync(DATA, { recursive: true });
const ADMINS = fs.readFileSync(path.join(__dirname, "admin.txt"), "utf8").split(/[\s,]+/).filter(Boolean);
const OWNER = ADMINS[0];
const MAXG = 250; // أقصى عدد أعضاء للجروب (للإضافة)

const DBLACK_MSG = "👁️🪐 𝗗 𝗕𝗟𝗔𝗖𝗞 🪐👁️\n🧿✨ 𝕯 ⚡ 𝕭𝕷𝕬𝕮𝕶 ✨🧿";
const HELP = [
  "✦･ﾟ:*✦･ﾟ:* 👑 𝐌𝐘𝐒𝐓𝐈𝐂 𝐁𝐎𝐓 👑 *:･ﾟ✦*:･ﾟ✦",
  "┏━━━━━━━━━━━━━━━━━━━━━━┓",
  "┃  👁️ ⟦ 𝐂𝐎𝐌𝐌𝐀𝐍𝐃𝐒 • الأوامر ⟧ 👁️  ┃",
  "┗━━━━━━━━━━━━━━━━━━━━━━┛",
  "",
  "🧿 ꔷ ديبلاك + الوقت + الرسالة 🪐",
  "   ⤷ ديبلاك 50ث مرحبا  ⟶ ثابت كل 50 ثانية",
  "   ⤷ ديبلاك 1ث 4ث مرحبا  ⟶ عشوائي بين 1-4 ثواني",
  "   ⤷ ديبلاك 1د 2د مرحبا  ⟶ عشوائي بين دقيقة ودقيقتين",
  "   ⤷ ديبلاك ايقاف  ⟶ إيقافها ⛔",
  "",
  "👁️ ꔷ اسم + الاسم  ⟶ قفل اسم الجروب 🔒",
  "   ⤷ كل بوت في سطر: بوت 1 ياخذ الأول، بوت 2 الثاني...",
  "👁️ ꔷ فتح اسم  ⟶ فك القفل عن الكل 🔓",
  "👁️ ꔷ فتح اسم 1  ⟶ فك القفل عن البوت 1 فقط 🔓",
  "",
  "🪐 ꔷ كنية + الكنية  ⟶ قفل كل الكنيات 🔒",
  "🪐 ꔷ فتح كنية  ⟶ فك قفل الكنيات 🔓",
  "🧹 ꔷ مسح كنية  ⟶ يمسح كنية من عنده كنية فقط",
  "",
  "➕ ꔷ اضافة + رقم الحساب  ⟶ يضيفه للجروب (وينتظر إذا الجروب مليان)",
  "📌 ꔷ قائمة  ⟶ يعرض المنتظرين للإضافة",
  "❌ ꔷ الغاء  ⟶ يلغي الانتظار في هذا الجروب",
  "",
  "📡 ꔷ تحكم اسم الجروب: الأمر  ⟶ ينفذ الأمر عن بعد في جروب ثاني",
  "   ⤷ مع أمر اضافة تحديداً: كل الردود (تم الإضافة...) ترجع لهذا الجروب، ولا شيء يُكتب بالجروب المستهدف",
  "",
  "👑 ꔷ ملك  ⟶ رد على رسالة شخص ليصير أدمن في البوت",
  "🚪 ꔷ سحب ملك  ⟶ رد على رسالته لسحب صلاحياته",
  "📊 ꔷ حالة  ⟶ يعرض الحسابات الشغالة",
  "🗑️ ꔷ تفاعل بقلب ❤️ على رسالة البوت  ⟶ يحذفها",
  "",
  "✦･ﾟ:*✦･ﾟ:*━━━━━━━━━━*:･ﾟ✦*:･ﾟ✦",
].join("\n");

const sleep = ms => new Promise(r => setTimeout(r, ms));
// فاصل بين كل كنية: بين 1 و3 ثواني
const nickGap = () => 1000 + Math.random() * 2000;
// يقرأ كنية عضو من معلومات الجروب (يدعم أكثر من شكل للبيانات)
const nickOf = (i, uid) => {
  if (!i) return null;
  const n = i.nicknames;
  if (Array.isArray(n)) {
    const f = n.find(x => x && String(x.userID || x.participant_id || x.id) === String(uid));
    return f ? (f.nickname || "") : "";
  }
  if (n && typeof n === "object") return n[uid] || "";
  return "";
};
const fmt = s => s >= 60 ? (s / 60) + "د" : s + "ث";
const box = (title, lines) => ["✦･ﾟ:*✦･ﾟ:* 👑 " + title + " 👑 *:･ﾟ✦*:･ﾟ✦", "", ...lines, "", "✦･ﾟ:*✦･ﾟ:*━━━━━━━━━━*:･ﾟ✦*:･ﾟ✦"].join("\n");
const norm = s => (s || "").replace(/[\u200e\u200f\u202a-\u202e\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ديبلاك/g, "دي بلاك").replace(/\s+/g, " ").trim();
const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);
const VERSION = "v8 - اضافة: تقرير للغرفة + تعزيز فوري";
process.on("uncaughtException", e => log("خطأ:", e.message));
process.on("unhandledRejection", e => log("خطأ:", e && e.message));

const MQ = {};
try {
  const mqtt = require(require.resolve("mqtt", { paths: [path.dirname(require.resolve("nextgen-fca"))] }));
  const orig = mqtt.connect;
  mqtt.connect = function (...a) {
    const c = orig.apply(this, a);
    try {
      const o = a.find(x => x && typeof x === "object") || {};
      const u = String((c.options && c.options.username) || o.username || "");
      const m = u.match(/"u":\s*"?(\d+)/);
      if (m) MQ[m[1]] = c; else MQ.last = c;
    } catch {}
    return c;
  };
} catch (e) { console.log("mqtt hook failed:", e.message); }

const accs = {};
const stFile = f => path.join(DATA, f + ".state.json");
const loadSt = f => { try { return JSON.parse(fs.readFileSync(stFile(f))); } catch { return { dblack: {}, name: {}, nick: {} }; } };
const save = acc => fs.writeFileSync(stFile(acc.file), JSON.stringify(acc.st));
const clear = (acc, k) => { clearInterval(acc.timers[k]); delete acc.timers[k]; };
const GRP = {};
// معرّف الجروب القديم عندو 15 رقم، فما نعتمدوش على الطول: إذا ما عرفناش نعتبرو جروب
const isGrp = t => (GRP[t] !== undefined ? GRP[t] : true);
let reqN = 0;
const typing = (acc, t, on) => {
  const api = acc.api;
  const c = MQ[String(api.getCurrentUserID())] || MQ.last;
  if (c && typeof c.publish === "function") {
    const inner = JSON.stringify({ thread_key: String(t), is_group_thread: +isGrp(t), is_typing: +on, attribution: 0 });
    const body = JSON.stringify({ app_id: 2220391788200892, payload: JSON.stringify({ label: 3, payload: inner, version: 5849951561777440 }), request_id: ++reqN, type: 4 });
    c.publish("/ls_req", body, { qos: 1, retain: false }, e => { if (e) log("typing err:", e.message || e); });
    return "mqtt";
  }
  if (typeof api.sendTypingIndicatorV2 === "function") { const r = api.sendTypingIndicatorV2(on, t, () => {}); if (r && r.catch) r.catch(e => log("typing err:", e.message || e)); return "v2"; }
  if (/is_typing|sendTyping\b/.test(String(api.sendTypingIndicator))) { api.sendTypingIndicator(on, t, () => {}); return "v2b"; }
  if (on) acc.endTyping = api.sendTypingIndicator(t, () => {}, isGrp(t));
  else if (typeof acc.endTyping === "function") acc.endTyping();
  return "classic";
};
const NAMEWAIT = {};
const em = e => String((e && (e.message || e.error)) || (typeof e === "string" ? e : JSON.stringify(e))).slice(0, 120);
const nameMqtt = (acc, t, name, cb) => {
  const c = (acc.api.__ctx && acc.api.__ctx.mqttClient) || MQ[String(acc.api.getCurrentUserID())] || MQ.last;
  if (!c || typeof c.publish !== "function") return cb("لا يوجد اتصال MQTT");
  const task = { failure_count: null, label: "32", payload: JSON.stringify({ thread_key: String(t), thread_name: name, sync_group: 1 }), queue_name: String(t), task_id: Math.floor(Math.random() * 1000) + (++reqN) };
  const epoch = parseInt(String((BigInt(Date.now()) << 22n) + BigInt(Math.floor(Math.random() * 4194303))));
  const body = JSON.stringify({ app_id: "2220391788200892", payload: JSON.stringify({ epoch_id: epoch, tasks: [task], version_id: "7158486590867448" }), request_id: ++reqN, type: 3 });
  c.publish("/ls_req", body, { qos: 1, retain: false }, e => cb(e || null));
};
const setNameV = async (acc, t, name) => {
  const errs = [], key = acc.file + t;
  const waitEvt = ms => new Promise(res => {
    const w = { res, name };
    NAMEWAIT[key] = w;
    setTimeout(() => { if (NAMEWAIT[key] === w) { delete NAMEWAIT[key]; res(false); } }, ms);
  });
  const verify = async w => { if (await w) return true; const i = await getInfo(acc, t); return i ? i.threadName === name : null; };
  let w = waitEvt(9000);
  let err = await new Promise(r => { try { nameMqtt(acc, t, name, r); } catch (e) { r(e); } });
  if (!err) { const v = await verify(w); if (v !== false) return { ok: true }; }
  errs.push(err ? "mqtt: " + em(err) : "mqtt: لم يتغير");
  w = waitEvt(9000);
  err = await new Promise(r => {
    const to = setTimeout(() => r("انتهت المهلة"), 12000);
    try { acc.api.setTitle(name, t, e => { clearTimeout(to); r(e || null); }); } catch (e) { clearTimeout(to); r(e); }
  });
  if (!err) { const v = await verify(w); if (v !== false) return { ok: true }; }
  errs.push(err ? "api: " + em(err) : "api: لم يتغير");
  return { ok: false, err: errs.join(" | ") };
};
// ================= الكنيات (نسخة مبسّطة) =================
const NICKWAIT = {};
const ownMqtt = acc => {
  let c = acc.api.__ctx && acc.api.__ctx.mqttClient;
  if (!c) c = MQ[String(acc.api.getCurrentUserID())];
  if (!c && Object.keys(accs).length <= 1) c = MQ.last;
  return c && typeof c.publish === "function" ? c : null;
};
const NICKCFGS = [
  { name: "new", app: "2220391788200892", ver: "25399313359669428" },
  { name: "web", app: "772021112871879", ver: "25399313359669428" },
  { name: "old", app: "2220391788200892", ver: "7158486590867448" },
];
let GOODCFG = null;
const nickMqtt = (acc, t, uid, nick, cfg) => new Promise(res => {
  const c = ownMqtt(acc);
  if (!c) return res({ err: "لا يوجد اتصال MQTT" });
  const rid = Date.now() + (++reqN);
  const task = { failure_count: null, label: "44", payload: JSON.stringify({ thread_key: String(t), contact_id: String(uid), nickname: nick, sync_group: isGrp(t) ? 1 : 95 }), queue_name: "thread_participant_nickname", task_id: Date.now() + (++reqN) };
  const body = JSON.stringify({ app_id: cfg.app, payload: JSON.stringify({ tasks: [task], version_id: cfg.ver }), request_id: rid, type: 3 });
  let done = false, to = null;
  const h = (topic, msg) => {
    if (topic !== "/ls_resp") return;
    try { const j = JSON.parse(msg.toString()); if (String(j.request_id) === String(rid)) fin({ resp: j }); } catch {}
  };
  const fin = r => { if (done) return; done = true; clearTimeout(to); try { c.removeListener("message", h); } catch {} res(r); };
  to = setTimeout(() => fin({ resp: null }), 5000);
  try { c.on("message", h); c.publish("/ls_req", body, { qos: 1, retain: false }, e => { if (e) fin({ err: em(e) }); }); } catch (e) { fin({ err: em(e) }); }
});
const setNick = async (acc, t, uid, nick) => {
  if (acc.blockUntil && Date.now() < acc.blockUntil) return "موقوف مؤقتاً (حماية من الحظر)";
  const key = acc.file + t + uid, errs = [];
  const order = GOODCFG ? [GOODCFG, ...NICKCFGS.filter(x => x !== GOODCFG)] : NICKCFGS;
  let lastResp = "", tried = 0;
  for (const cfg of order) {
    const w = new Promise(r => {
      const o = { r, nick };
      NICKWAIT[key] = o;
      setTimeout(() => { if (NICKWAIT[key] === o) delete NICKWAIT[key]; r(false); }, 5000);
    });
    const r = await nickMqtt(acc, t, uid, nick, cfg);
    if (r.err) { errs.push("mqtt: " + r.err); break; }
    tried++;
    if (r.resp) {
      lastResp = JSON.stringify(r.resp).slice(0, 90);
      if (!cfg.logged) { cfg.logged = 1; log("ls_resp[" + cfg.name + "]:", JSON.stringify(r.resp).slice(0, 300)); }
    }
    let ok = await w;
    if (!ok) { const i = await getInfo(acc, t); ok = !!(i && nickOf(i, uid) === nick); }
    if (ok) {
      if (GOODCFG !== cfg) { GOODCFG = cfg; log("nick cfg works:", cfg.name); }
      log("nick ok (" + cfg.name + "):", t, uid);
      return "";
    }
  }
  if (!errs.length) errs.push("mqtt: لم يتأكد التغيير (جرّبت " + tried + " صيغ)" + (lastResp ? " | رد فيسبوك: " + lastResp : ""));
  const e2 = await new Promise(r => {
    const to = setTimeout(() => r("انتهت المهلة"), 12000);
    try { acc.api.changeNickname(nick, t, uid, e => { clearTimeout(to); r(e ? em(e) : ""); }); } catch (e) { clearTimeout(to); r(em(e)); }
  });
  if (!e2) { log("nick ok (api):", t, uid); return ""; }
  errs.push("api: " + (/doesn't exist/.test(e2) ? "الطريقة القديمة غير مدعومة (1357031)" : e2));
  const m = errs.join(" | ");
  log("nick err:", t, uid, m);
  if (/1390008|3252001|too fast|blocked/i.test(m)) acc.blockUntil = Date.now() + 3 * 3600 * 1000;
  return m;
};
const markSeen = (acc, t) => {
  const api = acc.api, cb = e => { if (e) log("seen err:", e.message || e); };
  try { if (typeof api.markAsRead === "function") { const r = api.markAsRead(t, true, cb); if (r && r.catch) r.catch(cb); } } catch (e) { cb(e); }
  try { if (typeof api.markAsSeen === "function") { const r = api.markAsSeen(Date.now(), cb); if (r && r.catch) r.catch(cb); } } catch (e) { cb(e); }
};
const say = (acc, t, text, ms = 3000) => new Promise(res => {
  if (!acc.api) return res();
  try { const m = typing(acc, t, true); if (!acc.tm) { acc.tm = 1; log("typing mode:", m); } } catch (e) { log("typing err:", e.message); }
  setTimeout(() => {
    try { typing(acc, t, false); } catch {}
    try {
      acc.api.sendMessage(text, t, (e, info) => {
        if (e) {
          log(acc.file, "فشل إرسال رد في الجروب", t, em(e));
          acc.sf = acc.sf || {};
          if (OWNER && String(t) !== String(OWNER) && Date.now() - (acc.sf[t] || 0) > 600000) {
            acc.sf[t] = Date.now();
            try { acc.api.sendMessage("⚠️ البوت " + acc.file + " استقبل أمرك في الجروب " + t + " لكن ما قدر يرد فيه:\n" + em(e), OWNER, () => {}, undefined, false); } catch {}
          }
        }
        try {
          if (info && info.messageID) {
            acc.sent = acc.sent || new Set();
            acc.sent.add(String(info.messageID));
            if (acc.sent.size > 500) acc.sent.delete(acc.sent.values().next().value);
          }
        } catch {}
        res();
      }, undefined, isGrp(t));
    } catch { res(); }
  }, ms);
});
// يحفظ اسم كل جروب مرّ عليه البوت: threadID -> name، باش أمر "تحكم" يقدر يلقى الجروب بالاسم
const cacheName = (acc, t, name) => {
  if (!name) return;
  acc.tidName = acc.tidName || {};
  acc.tidName[String(t)] = name;
};
const getInfo = (acc, t) => new Promise(r => {
  acc.lastIE = acc.lastIE || {}; acc.ie = acc.ie || {};
  const errTxt = e => String((e && (e.message || e.error)) || (typeof e === "string" ? e : JSON.stringify(e))).slice(0, 160);
  let done = false, to = null;
  const fin = d => { if (!done) { done = true; clearTimeout(to); if (d && d.threadName) cacheName(acc, t, d.threadName); r(d || null); } };
  to = setTimeout(() => { acc.lastIE[t] = "انتهت المهلة"; fin(null); }, 15000);
  const norm2 = d => { if (d && d.threadName === undefined && d.name !== undefined) d.threadName = d.name; return d; };
  const tryDep = prev => {
    if (!acc.api || typeof acc.api.getThreadInfoDeprecated !== "function") { acc.lastIE[t] = prev; return fin(null); }
    try {
      acc.api.getThreadInfoDeprecated(t, (e2, d2) => {
        if (e2 || !d2) {
          acc.lastIE[t] = prev + " | " + errTxt(e2);
          if (!acc.ie[t]) { acc.ie[t] = 1; log("info err:", t, acc.lastIE[t]); }
          return fin(null);
        }
        fin(norm2(d2));
      });
    } catch (e) { acc.lastIE[t] = prev + " | " + errTxt(e); fin(null); }
  };
  if (!acc.api) { acc.lastIE[t] = "لا يوجد اتصال"; return fin(null); }
  try { acc.api.getThreadInfo(t, (e, d) => { if (e || !d) return tryDep(errTxt(e) || "لا بيانات"); fin(norm2(d)); }); }
  catch (e) { tryDep(errTxt(e)); }
});

// ================= إضافة الأعضاء =================
// كل عنصر في db.pending[t] هو { id, reportTo } — id = رقم الحساب، reportTo = الجروب اللي توصله كل النتائج
const addDB = acc => {
  const s = acc.st;
  s.add = s.add || {};
  s.add.pending = s.add.pending || {};
  s.add.done = s.add.done || [];
  s.add.names = s.add.names || {};
  return s.add;
};
const aq = (acc, t) => [].concat(addDB(acc).pending[t] || []);
const aid = x => (x && x.id) || x; // توافق مع قوائم قديمة كانت مجرد أرقام

const addFinish = (acc, t, id) => {
  const d = addDB(acc);
  const list = aq(acc, t);
  const entry = list.find(x => aid(x) === id);
  d.pending[t] = list.filter(x => aid(x) !== id);
  if (!d.done.includes(t + ":" + id)) d.done.push(t + ":" + id);
  if (acc.flying) acc.flying.delete(t + ":" + id);
  save(acc);
  const reportTo = (entry && entry.reportTo) || t;
  say(acc, reportTo, "✅ تمت الإضافة " + id + " في " + ((acc.tidName || {})[t] || d.names[t] || t));
  addNext(acc, t); // فوري، بدون أي تأخير
};

const addNext = (acc, t, skip = new Set()) => {
  if (!acc.api) return;
  if (typeof acc.api.addUserToGroup !== "function") { log(acc.file, "addUserToGroup غير مدعومة في هذي المكتبة"); return; }
  if (acc.blockUntil && Date.now() < acc.blockUntil) return;
  acc.flying = acc.flying || new Set();
  acc.lastTry = acc.lastTry || {};
  const list = aq(acc, t);
  const entry = list.find(x => !acc.flying.has(t + ":" + aid(x)) && !skip.has(aid(x)));
  if (!entry) return;
  const id = aid(entry), reportTo = entry.reportTo || t;
  const key = t + ":" + id;
  acc.flying.add(key);
  acc.lastTry[t] = Date.now();
  const t0 = Date.now();
  try {
    acc.api.addUserToGroup(id, t, e => {
      log(acc.file, "add", id, e ? "فشل" : "أُرسل", Date.now() - t0, "ms");
      if (e) {
        const m = em(e);
        log(acc.file, "add err:", m);
        acc.flying.delete(key);
        if (/1390008|3252001|too fast|blocked/i.test(m)) {
          acc.blockUntil = Date.now() + 3 * 3600 * 1000;
          say(acc, reportTo, "⛔ توقفت الإضافة مؤقتاً (حماية من حظر فيسبوك)، تكمل تلقائياً بعد حوالي 3 ساعات");
          return;
        }
        return addNext(acc, t, skip.add(id));
      }
      // ما نستناوش حدث خروج ولا الفحص الدوري: نحاول نكمل القائمة فوراً
      addNext(acc, t);
      setTimeout(() => {
        acc.flying.delete(key);
        if (aq(acc, t).some(x => aid(x) === id)) say(acc, reportTo, "⚠️ " + id + " ما دخل بعد (يمكن يحتاج موافقة)، باقي في الانتظار");
      }, 5000);
    });
  } catch (e) { acc.flying.delete(key); log(acc.file, "add exception:", em(e)); }
};
const startAdd = acc => {
  clear(acc, "add");
  acc.timers["add"] = setInterval(() => {
    if (!acc.api) return;
    const d = addDB(acc);
    for (const t of Object.keys(d.pending)) {
      if (!aq(acc, t).length) continue;
      getInfo(acc, t).then(info => {
        if (!info || !info.participantIDs) return;
        const ids = info.participantIDs.map(String);
        for (const entry of aq(acc, t).slice()) { const id = aid(entry); if (ids.includes(id)) addFinish(acc, t, id); }
        if (ids.length < MAXG && Date.now() - ((acc.lastTry || {})[t] || 0) > 60000) addNext(acc, t);
      }).catch(() => {});
    }
  }, 30000);
};

function startDblack(acc, t, now) {
  clear(acc, "d" + t);
  const d = acc.st.dblack[t];
  if (!d || typeof d !== "object") return;
  const min = d.min || d.sec || 120, max = d.max || d.sec || 120;
  const next = () => {
    const wait = min >= max ? min * 1000 : Math.floor(min * 1000 + Math.random() * (max - min) * 1000);
    acc.timers["d" + t] = setTimeout(() => { say(acc, t, d.msg, 500); next(); }, wait);
  };
  if (now) say(acc, t, d.msg);
  next();
}
async function fixName(acc, t) {
  acc.fx = acc.fx || {};
  if (acc.fx[t]) { acc.fx[t] = 2; return; }
  try {
    do {
      acc.fx[t] = 1;
      const want = acc.st.name[t];
      if (!want || !acc.api) break;
      const now = Date.now();
      acc.hist = (acc.hist || []).filter(x => now - x < 60000);
      acc.h2 = acc.h2 || {}; acc.h2[t] = (acc.h2[t] || []).filter(x => now - x < 60000);
      if (acc.h2[t].length >= 12) { log("حماية: توقف دقيقتين", t); await sleep(120000); acc.h2[t] = []; }
      acc.h2[t].push(Date.now());
      if (acc.hist.length >= 40) { log("حماية الحساب", t); await sleep(60000); }
      acc.hist.push(Date.now());
      const r = await setNameV(acc, t, want);
      if (!r.ok) { log("title err:", t, r.err); await sleep(5000); }
      await sleep(1500 + Math.random() * 1000);
    } while (acc.fx[t] === 2);
  } finally { acc.fx[t] = 0; }
}
function startName(acc, t) {
  clear(acc, "n" + t);
  acc.gen = acc.gen || {};
  const my = acc.gen["n" + t] = (acc.gen["n" + t] || 0) + 1;
  const next = () => {
    if (acc.gen["n" + t] !== my || !acc.st.name[t]) return;
    const wait = 2000 + Math.floor(Math.random() * 2001);
    acc.timers["n" + t] = setTimeout(async () => {
      if (acc.gen["n" + t] !== my) return;
      if (acc.api && acc.st.name[t] && !(acc.fx && acc.fx[t])) {
        const i = await getInfo(acc, t);
        if (i && i.threadName !== acc.st.name[t]) fixName(acc, t);
      }
      next();
    }, wait);
  };
  next();
}
function startNick(acc, t, report) {
  clear(acc, "k" + t);
  acc.gen = acc.gen || {}; acc.cool = acc.cool || {};
  const my = acc.gen["k" + t] = (acc.gen["k" + t] || 0) + 1;
  const alive = () => acc.gen["k" + t] === my && acc.st.nick[t];
  (async () => {
    let first = !!report;
    while (alive()) {
      try {
        if (acc.api && !(acc.blockUntil && Date.now() < acc.blockUntil)) {
          const info = await getInfo(acc, t);
          let ok = 0, bad = 0, err = "", streak = 0;
          if (info) {
            for (const [uid, nick] of Object.entries(acc.st.nick[t] || {})) {
              if (!alive()) break;
              if (nickOf(info, uid) === nick) ok++;
              else if ((acc.cool[t + uid] || 0) > Date.now()) bad++;
              else {
                const e = await setNick(acc, t, uid, nick);
                if (e) { bad++; streak++; if (!err) err = e; acc.cool[t + uid] = Date.now() + 120000; }
                else { ok++; streak = 0; acc.cool[t + uid] = Date.now() + 6000; }
              }
              if (streak >= 3) break;
              await sleep(nickGap());
            }
          } else if (first) { bad = 1; err = "ما قدرت أقرأ معلومات الجروب: " + ((acc.lastIE && acc.lastIE[t]) || ""); }
          if (first && alive()) {
            first = false;
            say(acc, t, "📊 النتيجة: ✅ " + ok + " من " + (ok + bad) + (bad ? "\n⚠️ فشل " + bad + " — " + err : "") + (streak >= 3 ? "\n⏸ توقفت بعد 3 أخطاء متتالية" : ""), 1500);
          }
          if (streak >= 3) await sleep(60000);
        }
      } catch (e) { log("nick loop err:", e && e.message); }
      await sleep(nickGap());
    }
  })();
}
function restore(acc) {
  for (const g in (acc.st.grp || {})) GRP[g] = acc.st.grp[g];
  for (const t in acc.st.dblack) startDblack(acc, t, false);
  for (const t in acc.st.name) startName(acc, t);
  for (const t in acc.st.nick) startNick(acc, t);
  startAdd(acc);
}

// ================= التحكم عن بعد =================
// يلقى رقم الجروب من اسمه (لو محفوظ بالذاكرة)، أو يستعمل الرقم مباشرة لو كتبته
function findThreadByName(acc, target) {
  if (/^\d{5,}$/.test(target)) return [String(target)];
  const key = norm(target);
  const names = acc.tidName || {};
  let exact = Object.entries(names).filter(([id, n]) => norm(n) === key).map(([id]) => id);
  if (exact.length) return exact;
  return Object.entries(names).filter(([id, n]) => norm(n).includes(key) || key.includes(norm(n))).map(([id]) => id);
}

async function handle(acc, ev, _remote) {
  // يحفظ اسم أي جروب يمر عليه البوت (باش أمر "تحكم" يقدر يلقاه بالاسم لاحقاً)
  if (ev && ev.threadID && !_remote) {
    const tid0 = String(ev.threadID);
    acc.tidName = acc.tidName || {};
    if (!acc.tidName[tid0]) {
      acc._tnFetch = acc._tnFetch || new Set();
      if (!acc._tnFetch.has(tid0)) {
        acc._tnFetch.add(tid0);
        getInfo(acc, tid0).finally(() => acc._tnFetch.delete(tid0));
      }
    }
  }
  // ---- إضافة الأعضاء: عضو خرج من الجروب (أي شخص، باش نكمل القائمة فوراً لو تفتح مكان) ----
  if (ev.type === "event" && ev.logMessageType === "log:unsubscribe") {
    const tu = ev.threadID;
    const left = String((ev.logMessageData || {}).leftParticipantFbId);
    if (aq(acc, tu).some(x => aid(x) === left)) addFinish(acc, tu, left);
    if (aq(acc, tu).length) { log(acc.file, "خرج", left, "من", tu, "— نحاول نكمل القائمة فوراً"); addNext(acc, tu); }
    return;
  }
  // ---- إضافة الأعضاء: طلب صداقة وصل ----
  if (ev.type === "friend_request_received") {
    log(acc.file, "طلب صداقة وصل", ev.actorFbId);
    if (typeof acc.api.handleFriendRequest !== "function") return log("قبول الصداقة غير مدعوم");
    setTimeout(() => {
      try { acc.api.handleFriendRequest(ev.actorFbId, true, x => log(x ? "friend err: " + em(x) : "تم قبول الصداقة")); } catch (e) { log("friend err:", em(e)); }
    }, 2000 + Math.random() * 3000);
    return;
  }
  if (ev.type === "event" && ev.logMessageType === "log:subscribe") {
    const added = (ev.logMessageData && ev.logMessageData.addedParticipants) || [];
    // ملاحظة: إشعار "تمت الإضافة" يصدر من addFinish نفسها (باش يوصل لمكان reportTo الصحيح)
    for (const p of added) {
      const pid = String(p.userFbId || p.userID || p.id);
      if (aq(acc, ev.threadID).some(x => aid(x) === pid)) addFinish(acc, ev.threadID, pid);
    }
    const me = String(acc.api.getCurrentUserID());
    if (added.some(p => String(p.userFbId || p.userID || p.id) === me)) {
      log(acc.file, "انضاف لجروب جديد:", ev.threadID);
      const tj = ev.threadID;
      setTimeout(() => say(acc, tj, "👋 " + acc.file + " دخل الجروب ✅", 500), 3000 + Math.random() * 4000);
    }
    return;
  }
  if (ev.type === "event" && ev.logMessageType === "log:thread-name") {
    const t0 = ev.threadID, want = acc.st.name[t0];
    const cur = ev.logMessageData && ev.logMessageData.name;
    { const k = acc.file + t0, w = NAMEWAIT[k]; if (w && (cur === undefined || cur === w.name)) { delete NAMEWAIT[k]; w.res(true); } }
    if (cur) cacheName(acc, t0, cur);
    if (want && cur !== want && String(ev.author) !== String(acc.api.getCurrentUserID())) {
      acc.evt = acc.evt || {};
      if (!acc.evt[t0]) acc.evt[t0] = setTimeout(() => { acc.evt[t0] = null; fixName(acc, t0); }, 3000 + Math.random() * 2000);
    }
    return;
  }
  if (ev.type === "event" && ev.logMessageType === "log:user-nickname") {
    const t0 = ev.threadID, d = ev.logMessageData || {};
    const uid = String(d.participant_id), cur = d.nickname || "";
    const mine = String(ev.author) === String(acc.api.getCurrentUserID());
    const w = NICKWAIT[acc.file + t0 + uid];
    if (w && cur === w.nick) { delete NICKWAIT[acc.file + t0 + uid]; w.r(true); }
    const m = acc.st.nick[t0];
    if (m && !mine && m[uid] !== undefined && m[uid] !== cur) {
      acc.nq = (acc.nq || Promise.resolve()).then(async () => {
        await sleep(nickGap());
        if (acc.st.nick[t0]) await setNick(acc, t0, uid, m[uid]);
      }).catch(() => {});
    }
    return;
  }
  if (ev.type === "message_reaction") {
    const ids = [ev.userID, ev.senderID].filter(Boolean).map(String);
    const rx = String(ev.reaction || "").replace(/\uFE0F/g, "");
    log("reaction:", rx, "user:", ev.userID, "sender:", ev.senderID, "action:", ev.action);
    if (ev.action === "remove" || !ids.some(x => ADMINS.includes(x))) return;
    if (rx !== "❤" && rx !== "♥") return;
    const botId = String(acc.api.getCurrentUserID());
    const mid = String(ev.messageID);
    if ((acc.sent && acc.sent.has(mid)) || ids.includes(botId)) {
      try {
        acc.api.unsendMessage(mid, e => {
          if (e) log("unsend err:", em(e));
          else if (acc.sent) acc.sent.delete(mid);
        });
      } catch (e) { log("unsend err:", e.message); }
    }
    return;
  }
  if (ev.type !== "message" && ev.type !== "message_reply") return;
  const raw = (ev.body || "").trim();
  if (!raw) return;
  if (norm(raw) === "ايدي") {
    if (!acc.idt || Date.now() - acc.idt > 10000) {
      acc.idt = Date.now();
      say(acc, ev.threadID, "🤖 " + acc.file + " يسمعك ✅\n🆔 رقمك: " + ev.senderID + "\n" + (ADMINS.includes(String(ev.senderID)) ? "👑 أنت أدمن في البوت" : "⛔ رقمك مش موجود في admin.txt (زيدو هناك)") + "\n💬 رقم الجروب: " + ev.threadID, 500);
    }
    return;
  }
  if (!ADMINS.includes(String(ev.senderID))) {
    acc.na = acc.na || {};
    const kna = ev.threadID + "_" + ev.senderID;
    if (!acc.na[kna]) { acc.na[kna] = 1; log(acc.file, "رسالة من غير أدمن (تجاهلتها): جروب", ev.threadID, "مرسل", ev.senderID); }
    return;
  }

  // ---- التحكم عن بعد: "تحكم اسم الجروب: الأمر" ----
  if (!_remote) {
    const rc = raw.match(/^تحكم\s+(?:في\s+)?(.+?)\s*:\s*([\s\S]+)$/);
    if (rc) {
      const target = rc[1].trim(), cmdText = rc[2].trim();
      const matches = findThreadByName(acc, target);
      if (matches.length === 0) {
        say(acc, ev.threadID, "ما لقيت جروب بهذا الاسم '" + target + "' 😕\nملاحظة: البوت يحتاج يكون شاف رسالة من ذاك الجروب قبل عشان يحفظ اسمه، أو استخدم رقم الجروب (ID) مباشرة بدل الاسم (تقدر تجيبه بكتابة \"ايدي\" داخل ذاك الجروب).");
        return;
      }
      if (matches.length > 1) {
        say(acc, ev.threadID, "فيه أكثر من جروب يطابق '" + target + "':\n" + matches.map((id, i) => (i + 1) + ". " + ((acc.tidName || {})[id] || id) + " (" + id + ")").join("\n") + "\nاستخدم رقم الجروب (ID) عشان تحدده بدقة.");
        return;
      }
      const tid = matches[0];
      say(acc, ev.threadID, "📡 تنفيذ عن بعد في " + ((acc.tidName || {})[tid] || target) + ":\n" + cmdText, 300);
      // _reportTo = الجروب اللي كتبت فيه "تحكم"، باش أوامر الإضافة ترد هنا ومش بالجروب المستهدف
      return handle(acc, { ...ev, threadID: tid, body: cmdText, messageReply: null, _reportTo: ev.threadID }, true);
    }
  }

  log(acc.file, "أمر وصل: جروب", ev.threadID, JSON.stringify(raw.slice(0, 25)));
  const t = ev.threadID, full = norm(raw);
  if (typeof ev.isGroup === "boolean") {
    GRP[t] = ev.isGroup;
    acc.st.grp = acc.st.grp || {};
    if (acc.st.grp[t] !== ev.isGroup) { acc.st.grp[t] = ev.isGroup; save(acc); }
  }
  markSeen(acc, t);
  const [cmd, ...rest] = raw.split(/\s+/);
  const c = norm(cmd), arg = rest.join(" ");
  const c2 = c.replace(/^!/, ""), full2 = full.replace(/^!/, "");

  // ---- أوامر الإضافة: كل الردود تروح لـ reportTo (= t في الاستخدام المباشر، أو جروب التحكم لو عن بعد) ----
  const reportTo = ev._reportTo || t;
  if (c2 === "اضافة") {
    const id = (arg.match(/(?:id=|^)(\d{6,})/) || [])[1];
    if (!id) return say(acc, reportTo, "أرسل: اضافة رقم الحساب");
    const d = addDB(acc);
    if (d.done.includes(t + ":" + id)) return say(acc, reportTo, "هذا الحساب انضاف من قبل");
    if (aq(acc, t).some(x => aid(x) === id)) return say(acc, reportTo, "موجود في قائمة الانتظار أصلاً");
    const info = await getInfo(acc, t);
    if (!info || !info.participantIDs) return say(acc, reportTo, "ما قدرت أقرأ معلومات الجروب ⚠️\n" + ((acc.lastIE && acc.lastIE[t]) || ""));
    const ids = info.participantIDs.map(String);
    if (ids.includes(id)) return say(acc, reportTo, "موجود في القروب أصلاً");
    d.names[t] = info.threadName || t;
    d.pending[t] = [...aq(acc, t), { id, reportTo }];
    save(acc);
    if (ids.length >= MAXG) return say(acc, reportTo, "⏳ القروب مليان، في الانتظار: " + aq(acc, t).length);
    addNext(acc, t);
    return say(acc, reportTo, "⏳ جاري إضافة " + id + " في " + (info.threadName || t));
  }
  if (full2 === "قائمة") {
    const d = addDB(acc);
    const list = Object.keys(d.pending).filter(g => aq(acc, g).length)
      .map(g => "📌 " + (d.names[g] || g) + "\n" + aq(acc, g).map((x, i) => (i + 1) + ". " + aid(x)).join("\n"));
    return say(acc, reportTo, list.join("\n\n") || "القائمة فاضية");
  }
  if (full2 === "الغاء") {
    delete addDB(acc).pending[t];
    save(acc);
    return say(acc, reportTo, "تم إلغاء انتظار هذا القروب");
  }

  if (full === "ملك" || full === "سحب ملك") {
    if (String(ev.senderID) !== OWNER) return;
    const r = ev.messageReply;
    if (!r) return say(acc, t, "رد على رسالة الشخص أولاً ↩️");
    const target = String(r.senderID), on = full === "ملك";
    if (target === OWNER || target === String(acc.api.getCurrentUserID())) return;
    const has = ADMINS.includes(target);
    if (on && has) return say(acc, t, "هو ملك من قبل 👑");
    if (!on && !has) return say(acc, t, "ما هو ملك أصلا ⚠️");
    if (on) ADMINS.push(target); else ADMINS.splice(ADMINS.indexOf(target), 1);
    fs.writeFileSync(path.join(__dirname, "admin.txt"), ADMINS.join("\n") + "\n");
    return say(acc, t, on ? "مبروك اصبحت ملكا 👑" : "برا يا طيز 🚪");
  }
  if (full === "حالة") return say(acc, t, "🪐 حالة الحسابات:\n" + Object.values(accs).map(a => (a.api ? "✅ " : "❌ ") + a.file + (a.api ? "" : " — " + (a.why || "يتصل..."))).join("\n") + "\n🧩 نسخة الكود: " + VERSION);
  if (full === "مسح كنية") {
    clear(acc, "k" + t); delete acc.st.nick[t]; save(acc);
    const i = await getInfo(acc, t);
    let ids = (i && i.participantIDs) || (ev.participantIDs || []).map(String);
    if (i) ids = ids.filter(u => nickOf(i, u));
    if (!ids.length) return say(acc, t, i ? "ما فيه كنيات لمسحها ✅" : "ما قدرت أعرف أعضاء الجروب ⚠️\n" + ((acc.lastIE && acc.lastIE[t]) || ""));
    say(acc, t, "جاري مسح الكنيات 🧹 (" + ids.length + " عضو)");
    (async () => {
      let ok = 0, err = "";
      for (const u of ids) {
        const e = await setNick(acc, t, String(u), "");
        if (!e) ok++; else if (!err) err = e;
        await sleep(nickGap());
      }
      say(acc, t, "تم مسح الكنيات ✅ (" + ok + "/" + ids.length + ")" + (ok < ids.length && err ? "\n⚠️ " + err : ""));
    })();
    return;
  }
  if (full === "اوامر") return say(acc, t, HELP);
  const mm = raw.replace(/[\u200e\u200f\u202a-\u202e]/g, "").match(/^د[يى]\s*بلاك(?:\s+([\s\S]*))?$/);
  if (mm) {
    const rest = (mm[1] || "").trim();
    const running = acc.st.dblack[t] && typeof acc.st.dblack[t] === "object";
    if (norm(rest) === "ايقاف") {
      if (!running) return say(acc, t, "ديبلاك مش شغال أصلا ⚠️");
      clear(acc, "d" + t); delete acc.st.dblack[t]; save(acc);
      return say(acc, t, "تم إيقاف ديبلاك ⛔");
    }
    if (running) return say(acc, t, "ديبلاك راه يشتغل ✅");
    const unitRe = "(ثانية|ثواني|ثا|ث|دقيقة|دقائق|دقيقه|دق|د|s|sec|m|min)";
    const toSec = (n, u) => /^(د|دق|دقيقة|دقائق|دقيقه|m|min)$/i.test(u) ? n * 60 : n;
    const two = rest.match(new RegExp("^\\s*(\\d+)\\s*" + unitRe + "\\s+(\\d+)\\s*" + unitRe + "(?:\\s+([\\s\\S]*))?$", "i"));
    const one = rest.match(new RegExp("^\\s*(\\d+)\\s*" + unitRe + "(?:\\s+([\\s\\S]*))?$", "i"));
    let min = 120, max = 120, msg = rest;
    if (two) {
      min = toSec(parseInt(two[1], 10), two[2]);
      max = toSec(parseInt(two[3], 10), two[4]);
      if (min > max) { const x = min; min = max; max = x; }
      msg = (two[5] || "").trim();
    } else if (one) {
      min = max = toSec(parseInt(one[1], 10), one[2]);
      msg = (one[3] || "").trim();
    }
    if (min < 1) min = 1;
    if (max < 1) max = 1;
    if (!msg) return say(acc, t, "اكتب الرسالة بعد الأمر، مثال: ديبلاك 1د 2د رسالتي");
    acc.st.dblack[t] = { msg, min, max }; save(acc);
    const gap = min === max ? "كل " + fmt(min) : "عشوائي بين " + fmt(min) + " و " + fmt(max);
    await say(acc, t, box("𝐃 𝐁𝐋𝐀𝐂𝐊", ["🪐✨ تم تشغيل ديبلاك بنجاح ✨🪐", "⏱️ الفاصل: " + gap, "💬 الرسالة: " + msg.slice(0, 40), "⛔ للإيقاف: ديبلاك ايقاف"]));
    return startDblack(acc, t, true);
  }
  const mo = full.match(/^فتح اسم(?:\s+(\d+))?$/);
  if (mo) {
    const myN = parseInt((acc.file.match(/\d+/) || ["1"])[0], 10) || 1;
    if (mo[1] && parseInt(mo[1], 10) !== myN) return;
    clear(acc, "n" + t); delete acc.st.name[t]; save(acc);
    return say(acc, t, mo[1] ? "تم فتح اسم بوت " + myN + " 🔓" : "تم فتح الاسم 🔓");
  }
  if (full === "فتح كنية") {
    clear(acc, "k" + t); delete acc.st.nick[t]; save(acc);
    return say(acc, t, "تم فتح الكنيات 🔓");
  }
  if (c === "اسم" && arg) {
    const myN = parseInt((acc.file.match(/\d+/) || ["1"])[0], 10) || 1;
    const body = raw.replace(/^\S+\s*/, "");
    const mn = body.match(/^([1-5])\s+([\s\S]+)$/);
    let name;
    if (mn) {
      if (parseInt(mn[1], 10) !== myN) return;
      name = mn[2].trim();
    } else {
      const list = body.split(/\n|\|/).map(s => s.trim()).filter(Boolean);
      name = list[myN - 1] || list[0];
    }
    const r = await setNameV(acc, t, name);
    if (!r.ok) return say(acc, t, "ما قدرت أغير الاسم ⚠️\n" + r.err);
    acc.st.name[t] = name; save(acc); startName(acc, t);
    return say(acc, t, box("𝐍𝐀𝐌𝐄 𝐋𝐎𝐂𝐊", ["🔒✨ تم غلق اسم الغروب ✨🔒", "📛 الاسم: " + name, "⏱️ الفاصل: 2 - 4 ث", "🔓 للفتح: فتح اسم"]));
  }
  if (c === "كنية") {
    if (acc.blockUntil && Date.now() < acc.blockUntil) return say(acc, t, "⛔ الكنيات موقوفة مؤقتاً لحماية الحساب من حظر فيسبوك. باقي حوالي " + Math.ceil((acc.blockUntil - Date.now()) / 60000) + " دقيقة");
    const i = await getInfo(acc, t);
    let ids = i && i.participantIDs;
    if (!ids || !ids.length) ids = (ev.participantIDs || []).map(String);
    if (!ids.length) return say(acc, t, "ما قدرت أعرف أعضاء الجروب ⚠️\n" + ((acc.lastIE && acc.lastIE[t]) || ""));
    if (!i && !arg) return say(acc, t, "اكتب الكنية بعد الأمر، مثال: كنية سلام");
    const map = {};
    for (const u of ids) map[String(u)] = arg || nickOf(i, u) || "";
    acc.st.nick[t] = map; save(acc);
    acc.cool = {};
    await say(acc, t, box("𝐍𝐈𝐂𝐊 𝐋𝐎𝐂𝐊", ["🔒✨ تم غلق الكنيات ✨🔒", "👥 عدد الأعضاء: " + ids.length, "⏱️ الفاصل: 1 - 3 ث", "🔓 للفتح: فتح كنية"]));
    await sleep(2000);
    startNick(acc, t, true);
    return;
  }
}

const normCookies = require("./cookies.js");
const WAITS = [60, 300, 900, 3600, 10800];
async function run(file) {
  const acc = accs[file] = accs[file] || { file, api: null, st: loadSt(file), timers: {}, fails: 0 };
  const p = path.join(DIR, file);
  while (true) {
    if (!fs.existsSync(p)) { delete accs[file]; delete started[file]; return; }
    let mt = 0;
    try {
      mt = fs.statSync(p).mtimeMs;
      const appState = normCookies(fs.readFileSync(p, "utf8"));
      const names = appState.map(c => c.key);
      if (!names.includes("c_user") || !names.includes("xs")) {
        acc.why = "الكوكيز ناقصة (لازم c_user و xs)";
        log(file, "❌", acc.why);
        while (fs.existsSync(p) && fs.statSync(p).mtimeMs === mt) await sleep(30000);
        continue;
      }
      acc.api = await new Promise((res, rej) => login({ appState }, (e, a) => e ? rej(e) : res(a)));
      acc.api.setOptions({ listenEvents: true, selfListen: false, logLevel: "silent", AutoRefreshFbDtsg: false });
      try { fs.writeFileSync(p, JSON.stringify(acc.api.getAppState())); } catch {}
      acc.fails = 0; acc.why = "";
      log(file, "متصل ✅");
      restore(acc);
      await new Promise(resolve => {
        acc.stop = acc.api.listenMqtt((err, ev) => err ? resolve() : handle(acc, ev));
      });
      log(file, "انقطع الاتصال، إعادة المحاولة...");
      acc.api = null;
      try { acc.stop && acc.stop(); } catch {}
      await sleep(120000);
      continue;
    } catch (e) {
      acc.api = null; acc.fails = (acc.fails || 0) + 1;
      const m = String((e && (e.error || e.message)) || e).slice(0, 160);
      acc.why = /userID|blocked|unknown location|checkpoint/i.test(m) ? "فيسبوك رفض الجلسة (كوكيز منتهية أو تأكيد مطلوب)" : m;
      log(file, "فشل:", acc.why, "(محاولة " + acc.fails + ")");
      if (acc.fails >= 3 && /الجلسة/.test(acc.why)) {
        log(file, "⏸ متوقف: ضع كوكيز جديدة في الملف وسيعيد المحاولة وحده");
        const t0 = Date.now();
        while (fs.existsSync(p) && fs.statSync(p).mtimeMs === mt && Date.now() - t0 < 6 * 3600 * 1000) await sleep(30000);
        acc.fails = 0;
        continue;
      }
    }
    await sleep(WAITS[Math.min(acc.fails, WAITS.length) - 1] * 1000);
  }
}

const started = {};
const startAll = () => {
  try { fs.readdirSync(DIR).filter(f => f.endsWith(".json")).forEach((f, i) => { if (!started[f]) { started[f] = 1; setTimeout(() => run(f), i * 20000); } }); } catch {}
};
log("نسخة الكود:", VERSION);
startAll();
setInterval(startAll, 60000);
