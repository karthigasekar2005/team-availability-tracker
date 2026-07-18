import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import * as db from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3004;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// --- Server-Sent Events: broadcast status changes to every open dashboard ---
const sseClients = new Set();

function broadcast(event, payload) {
  const message = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) res.write(message);
}

app.get("/api/stream", (req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders();
  res.write(`event: connected\ndata: {}\n\n`);

  sseClients.add(res);
  req.on("close", () => sseClients.delete(res));
});

// --- REST routes ---

app.get("/api/users", async (req, res) => {
  try {
    res.json(await db.getAll());
  } catch (err) {
    res.status(500).json({ error: "Failed to load team" });
  }
});

app.patch("/api/users/:id/status", async (req, res) => {
  const { status } = req.body;
  if (!db.isValidStatus(status)) {
    return res.status(400).json({ error: "Status must be available, busy, or offline" });
  }
  try {
    const user = await db.setStatus(req.params.id, status);
    if (!user) return res.status(404).json({ error: "User not found" });
    broadcast("status-changed", user);
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: "Failed to update status" });
  }
});

app.post("/api/users", async (req, res) => {
  const name = (req.body.name || "").trim();
  if (!name) return res.status(400).json({ error: "Name is required" });
  try {
    const user = await db.addUser(name, req.body.role);
    broadcast("user-added", user);
    res.status(201).json(user);
  } catch (err) {
    res.status(500).json({ error: "Failed to add team member" });
  }
});

app.get("/api/health", (req, res) => res.json({ status: "ok", connectedClients: sseClients.size }));

app.listen(PORT, () => {
  console.log(`Team Availability Tracker running at http://localhost:${PORT}`);
});
