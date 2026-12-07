const login = require("nextgen-fca");

// الكوكيز: cookies.js لازم يعمل module.exports = [ ... ] (appState)
let appState = require("./cookies.js");
if (typeof appState === "string") appState = JSON.parse(appState);
if (appState && appState.appState) appState = appState.appState;

const MIN_MS = 1 * 60 * 1000; // دقيقة
const MAX_MS = 8 * 60 * 1000; // 8 دقايق
const rand = () => Math.floor(MIN_MS + Math.random() * (MAX_MS - MIN_MS));

// threadID -> { mode: "waiting" | "running", text, timer }
const chats = new Map();
const sentIDs = new Set();

// باش ما يتوقفش البوت في صمت
process.on("uncaughtException", (e) => console.log("uncaught:", e.message));
process.on("unhandledRejection", (e) => console.log("unhandled:", (e && e.message) || e));

login({ appState }, (err, api) => {
  if (err) return console.log("login failed:", err.error || err.message || err);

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
