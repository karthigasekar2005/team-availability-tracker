import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, "data", "users.json");

const SEED = [
  { name: "Ava Chen", role: "Frontend Engineer" },
  { name: "Marcus Webb", role: "Backend Engineer" },
  { name: "Priya Nair", role: "Product Designer" },
  { name: "Diego Ramirez", role: "QA Engineer" },
  { name: "Sofia Kowalski", role: "Engineering Manager" },
  { name: "Ben Osei", role: "DevOps Engineer" },
];

const STATUSES = ["available", "busy", "offline"];

let writeQueue = Promise.resolve();

async function ensureFile() {
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    const now = Date.now();
    const seeded = SEED.map((u) => ({
      id: randomUUID(),
      ...u,
      status: "available",
      updatedAt: now,
    }));
    await fs.writeFile(DATA_FILE, JSON.stringify(seeded, null, 2), "utf-8");
  }
}

async function readAll() {
  await ensureFile();
  const raw = await fs.readFile(DATA_FILE, "utf-8");
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(rows) {
  writeQueue = writeQueue.then(() =>
    fs.writeFile(DATA_FILE, JSON.stringify(rows, null, 2), "utf-8")
  );
  return writeQueue;
}

export function isValidStatus(status) {
  return STATUSES.includes(status);
}

export async function getAll() {
  const rows = await readAll();
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

export async function setStatus(id, status) {
  const rows = await readAll();
  const idx = rows.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  rows[idx] = { ...rows[idx], status, updatedAt: Date.now() };
  await writeAll(rows);
  return rows[idx];
}

export async function addUser(name, role) {
  const rows = await readAll();
  const user = { id: randomUUID(), name, role: role || "Team Member", status: "offline", updatedAt: Date.now() };
  rows.push(user);
  await writeAll(rows);
  return user;
}
