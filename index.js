import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import bodyParser from "body-parser";
import webpush from "web-push";

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: "*" } });

app.use(bodyParser.json());
app.use(express.static("public")); // serve dashboard and sw.js

// VAPID keys MUST be set in environment variables before deploy:
// VAPID_PUBLIC and VAPID_PRIVATE and VAPID_EMAIL (mailto:)
if (process.env.VAPID_PUBLIC && process.env.VAPID_PRIVATE && process.env.VAPID_EMAIL) {
  webpush.setVapidDetails(process.env.VAPID_EMAIL, process.env.VAPID_PUBLIC, process.env.VAPID_PRIVATE);
  console.log("Web-push initialized with VAPID.");
} else {
  console.warn("VAPID keys not set. Push subscriptions will not work until VAPID_PUBLIC, VAPID_PRIVATE, and VAPID_EMAIL are configured.");
}

let lastSignals = []; // keep last 50 signals
let subscriptions = []; // store push subscriptions in memory (for demo)

// Provide VAPID public key to client
app.get("/vapidPublicKey", (req, res) => {
  res.send({ publicKey: process.env.VAPID_PUBLIC || null });
});

// Save/receive a push subscription from client
app.post("/subscribe", (req, res) => {
  const sub = req.body;
  if (!sub || !sub.endpoint) return res.status(400).json({ error: "invalid subscription" });
  // avoid duplicates (simple)
  const exists = subscriptions.some(s => s.endpoint === sub.endpoint);
  if (!exists) subscriptions.push(sub);
  res.json({ ok: true });
});

// Unsubscribe (optional)
app.post("/unsubscribe", (req, res) => {
  const { endpoint } = req.body || {};
  subscriptions = subscriptions.filter(s => s.endpoint !== endpoint);
  res.json({ ok: true });
});

// Webhook: TradingView posts here
app.post("/webhook", async (req, res) => {
  try {
    const payload = req.body || {};
    const signal = {
      action: payload.action || payload.direction || payload.type || 'CALL',
      symbol: payload.symbol || payload.pair || payload.ticker || payload.pair || 'UNKNOWN',
      price: payload.price || payload.close || null,
      time: payload.time || new Date().toISOString(),
      entryTime: new Date().toISOString(),
      expiry_seconds: payload.expiry_seconds || payload.expiry || payload.expire || 60,
      comment: payload.comment || ''
    };

    // keep last 50 signals
    lastSignals.unshift(signal);
    if (lastSignals.length > 50) lastSignals.pop();

    // broadcast via websocket
    io.emit("signal", signal);

    // prepare notification payload
    const notifPayload = JSON.stringify({
      title: `${signal.symbol} • ${signal.action}`,
      body: `Entry: ${signal.entryTime}\nExpiry: ${signal.expiry_seconds}s`,
      data: signal
    });

    // send web push to subscribers (best-effort)
    if (subscriptions.length > 0 && process.env.VAPID_PUBLIC && process.env.VAPID_PRIVATE) {
      for (const sub of subscriptions.slice()) {
        try {
          await webpush.sendNotification(sub, notifPayload);
        } catch (err) {
          console.error("Push send error, removing subscription:", err && err.statusCode);
          // remove bad subscriptions
          subscriptions = subscriptions.filter(s => s.endpoint !== sub.endpoint);
        }
      }
    }

    res.json({ ok: true, signal });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server error" });
  }
});

app.get("/last-signals", (req, res) => {
  res.json({ signals: lastSignals.slice(0, 10) });
});

io.on("connection", (socket) => {
  console.log("client connected");
  if (lastSignals.length) socket.emit("signal", lastSignals[0]);
  socket.on("disconnect", () => console.log("client disconnected"));
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
