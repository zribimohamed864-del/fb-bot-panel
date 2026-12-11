const fs = require("fs");
const path = require("path");
const login = require("@dongdev/fca-unofficial");

const OWNER = "61596659601248";

const file = (n) => path.join(__dirname, n);
const DATA = fs.existsSync("/data") ? "/data/acc7.json" : file("data.json");
let db = { pending: {}, done: [], names: {} };
try { db = { ...db, ...JSON.parse(fs.readFileSync(DATA)) }; } catch {}
for (const t in db.pending) db.pending[t] = [].concat(db.pending[t]);
const save = () => fs.writeFileSync(DATA, JSON.stringify(db));
const queue = (t) => db.pending[t] || [];
const flying = new Set();

const cookies = file("accounts/acc7.json");
if (!fs.existsSync(cookies)) {
  console.log("احفظ الكوكيز من اللوحة ثم شغّل");
  process.exit();
}

login({ appState: JSON.parse(fs.readFileSync(cookies)) }, (err, api) => {
  if (err) return console.error(err);
  api.setOptions({ listenEvents: true });
  console.log("بوت7 add شغال");
  const say = (m, t) => api.sendMessage(m, t);

  const finish = (t, id) => {
    db.pending[t] = queue(t).filter((x) => x !== id);
    db.done.push(t + ":" + id);
    flying.delete(t + ":" + id);
    save();
  };

  const add = (t, skip = new Set()) => {
    const id = queue(t).find((x) => !flying.has(t + ":" + x) && !skip.has(x));
    if (!id) return;
    const key = t + ":" + id;
    flying.add(key);
    api.addUserToGroup(id, t, (e) => {
      if (e) {
        console.error("add:", id, e);
        flying.delete(key);
        return add(t, skip.add(id));
      }
      setTimeout(() => {
        flying.delete(key);
        if (queue(t).includes(id)) say("⚠️ ما دخل، باقي في الانتظار " + id, t);
      }, 5000);
    });
  };

  api.listenMqtt((e, ev) => {
    if (e) return console.error(e);

    if (ev.type === "friend_request_received") {
      console.log("طلب صداقة وصل", ev.actorFbId);
      if (typeof api.handleFriendRequest !== "function")
        return console.log("قبول الصداقة غير مدعوم");
      setTimeout(() => api.handleFriendRequest(ev.actorFbId, true,
        (x) => console.log(x || "تم قبول الصداقة")), 2000);
      return;
    }

    if (ev.type === "message_reaction") {
      if (String(ev.userID) === OWNER &&
          String(ev.senderID) === String(api.getCurrentUserID()) &&
          (ev.reaction || "").startsWith("❤"))
        api.unsendMessage(ev.messageID, (x) => x && console.error("unsend:", x));
      return;
    }

    const t = ev.threadID;
    if (ev.type === "event") {
      const d = ev.logMessageData || {};
      if (ev.logMessageType === "log:subscribe")
        for (const p of d.addedParticipants || []) {
          const id = String(p.userFbId);
          if (!queue(t).includes(id)) continue;
          finish(t, id);
          say("✅ تمت الإضافة " + id, t);
        }
      if (ev.logMessageType === "log:unsubscribe") {
        const left = String(d.leftParticipantFbId);
        if (queue(t).includes(left)) finish(t, left);
        add(t);
      }
      return;
    }

    if (ev.type !== "message" && ev.type !== "message_reply") return;
    const [cmd, arg = ""] = (ev.body || "").trim().split(/\s+/);
    if (String(ev.senderID) !== OWNER) return;

    if (cmd === "!قائمة") {
      const list = Object.keys(db.pending).filter((g) => queue(g).length)
        .map((g) => "📌 " + (db.names[g] || g) + "\n" +
          queue(g).map((x, i) => (i + 1) + ". " + x).join("\n"));
      return say(list.join("\n\n") || "القائمة فاضية", t);
    }

    if (cmd === "!الغاء") {
      delete db.pending[t];
      save();
      return say("تم إلغاء انتظار هذا القروب", t);
    }

    if (cmd !== "!اضافة") return;
    const id = (arg.match(/(?:id=|^)(\d{6,})/) || [])[1];
    if (!id) return say("أرسل: !اضافة رقم الحساب", t);
    if (db.done.includes(t + ":" + id)) return say("هذا الحساب انضاف من قبل", t);

    api.getThreadInfo(t, (x, info) => {
      if (x) return console.error(x);
      if (info.participantIDs.includes(id)) return say("موجود في القروب", t);
      db.names[t] = info.threadName || t;
      if (!queue(t).includes(id)) db.pending[t] = [...queue(t), id];
      save();
      if (info.participantIDs.length >= 250)
        return say("القروب مليان، في الانتظار: " + queue(t).length, t);
      add(t);
    });
  });
});
