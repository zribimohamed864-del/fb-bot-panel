const login = require("nextgen-fca");

// يقرا الكوكيز بأي شكل تتحفظ بيه ويحوّلها لـ array
function loadCookies() {
  let c = require("./cookies.js");
  if (c && c.default) c = c.default;

  // نص JSON (حتى كان متعاود مرتين)
  for (let i = 0; i < 3 && typeof c === "string"; i++) {
    try { c = JSON.parse(c); } catch (e) { break; }
  }
  // نص عادي: c_user=...; xs=...
  if (typeof c === "string") {
    c = c.split(";").map((p) => p.trim()).filter(Boolean).map((p) => {
      const i = p.indexOf("=");
      return { key: p.slice(0, i), value: p.slice(i + 1) };
    });
  }
  // object موش array
  if (c && !Array.isArray(c)) {
    if (typeof c.appState === "string") { try { c.appState = JSON.parse(c.appState); } catch (e) {} }
    if (Array.isArray(c.appState)) c = c.appState;
    else if (Array.isArray(c.cookies)) c = c.cookies;
    else c = Object.entries(c).map(([key, value]) => ({ key, value: String(value) }));
  }
  // extensions تستعمل "name" بدل "key"
  return (c || []).map((x) => ({
    ...x,
    key: x.key || x.name,
    value: String(x.value),
    domain: x.domain || ".facebook.com",
    path: x.path || "/",
  }));
}

const appState = loadCookies();
// نطبع أسماء الكوكيز برك (بلا قيم)
console.log("cookies:", appState.length, appState.map((x) => x.key).join(","));

const MIN_MS = 1 * 60 * 1000; // دقيقة
const MAX_MS = 8 * 60 * 1000; // 8 دقايق
const rand = () => Math.floor(MIN_MS + Math.random() * (MAX_MS - MIN_MS));

// threadID -> { mode: "waiting" | "running", text, timer }
const chats = new Map();
const sentIDs = new Set();

// باش ما يتوقفش البوت في صمت
process.on("uncaughtException", (e) => console.log("uncaught:", e.message));
process.on("unhandledRejection", (e) => console.log("unhandled:", (e && e.message) || e));
process.on("exit", (code) => console.log("PROCESS EXIT, code:", code));
process.on("SIGTERM", () => { console.log("SIGTERM: اللوحة ولا السيرفر هو اللي وقّف البوت"); process.exit(0); });

// يخلي العملية شغالة باش ما تتوقفش وحدها وتبان الأخطاء في الـ log
setInterval(() => {}, 60 * 1000);
console.log("bot.js started, node", process.version);

login({ appState }, (err, api) => {
  if (err) {
    let d; try { d = JSON.stringify(err); } catch (x) { d = String(err); }
    return console.log("LOGIN FAILED:", err.error || err.message || "", d.slice(0, 500));
  }

  api.setOptions({ listenEvents: true, selfListen: true, logLevel: "silent" });
  const myID = String(api.getCurrentUserID());
  console.log("bot ready:", myID);

  function stop(threadID) {
    const c = chats.get(threadID);
    if (c && c.timer) clearTimeout(c.timer);
    chats.delete(threadID);
  }

  function schedule(threadID) {
    const c = chats.get(threadID);
    if (!c || c.mode !== "running") return;
    const delay = rand();
    console.log(`next send in ${(delay / 60000).toFixed(1)} min`);
    c.timer = setTimeout(() => {
      api.sendMessage(c.text, threadID, (e, info) => {
        if (e) return console.log("send error:", e.error || e.message || e);
        if (info && info.messageID) sentIDs.add(info.messageID);
      });
      schedule(threadID);
    }, delay);
  }

  api.listenMqtt((e, event) => {
    if (e) return console.log("listen error:", e.error || e.message || e);
    if (!event || (event.type !== "message" && event.type !== "message_reply")) return;
    if (event.isGroup) return;                       // الخاص برك
    if (String(event.senderID) !== myID) return;      // رسائل حساب البوت برك
    if (sentIDs.has(event.messageID)) return;         // نتجاهل رسائل البوت الأوتوماتيك

    const body = (event.body || "").trim().replace(/…/g, "...");
    const t = event.threadID;

    if (body === "...") {            // ثلاث نقاط: استنى الرسالة الجاية
      stop(t);
      chats.set(t, { mode: "waiting", text: "", timer: null });
      console.log("waiting for message in", t);
      return;
    }
    if (body === "..") {             // نقطتين: وقّف
      stop(t);
      console.log("stopped in", t);
      return;
    }

    const c = chats.get(t);
    if (c && c.mode === "waiting" && body) {   // أول رسالة بعد الثلاث نقاط
      c.text = event.body;
      c.mode = "running";
      console.log("started repeating in", t);
      schedule(t);
    }
  });
});
