const fs = require("fs");
const path = require("path");
const login = require("@dongdev/fca-unofficial");

const OWNER = "61596659601248";

const file = (n) => path.join(__dirname, n);
let db = { pending: {}, done: [] };
try { db = JSON.parse(fs.readFileSync(file("data.json"))); } catch {}
const save = () => fs.writeFileSync(file("data.json"), JSON.stringify(db));
const busy = new Set();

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

  const finish = (t) => {
    db.done.push(t + ":" + db.pending[t]);
    delete db.pending[t];
    save();
  };

  const add = (t) => {
    const id = db.pending[t];
    if (!id || busy.has(t)) return;
    busy.add(t);
    api.addUserToGroup(id, t, (e) => {
      busy.delete(t);
      if (e) return console.error("add:", e);
      if (db.pending[t] === id) finish(t);
      say("✅ تمت الإضافة", t);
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
      const id = db.pending[t];
      if (!id) return;
      if (ev.logMessageType === "log:subscribe" &&
          (d.addedParticipants || []).some((p) => String(p.userFbId) === id))
        return finish(t);
      if (ev.logMessageType === "log:unsubscribe") {
        if (String(d.leftParticipantFbId) === id) return finish(t);
        add(t);
      }
      return;
    }

    if (ev.type !== "message" && ev.type !== "message_reply") return;
    const [cmd, arg = ""] = (ev.body || "").trim().split(/\s+/);
    if (cmd !== "!اضافة" && cmd !== "!الغاء") return;
    console.log("أمر من", ev.senderID);
    if (String(ev.senderID) !== OWNER) return;

    if (cmd === "!الغاء") {
      delete db.pending[t];
      save();
      return say("تم الإلغاء", t);
    }

    api.getThreadInfo(t, (x, info) => {
      if (x) return console.error(x);
      const id = (arg.match(/(?:id=|^)(\d{6,})/) || [])[1];
      if (!id) return say("أرسل: !اضافة رابط profile.php?id= أو رقم الحساب", t);
      if (db.done.includes(t + ":" + id)) return say("هذا الحساب انضاف من قبل", t);
      db.pending[t] = id;
      save();
      if (info.participantIDs.includes(id)) return finish(t);
      if (info.participantIDs.length >= 250) return say("القروب مليان، بنتظر مكان", t);
      add(t);
    });
  });
});
