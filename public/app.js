const grid = document.getElementById("grid");
const errorBanner = document.getElementById("errorBanner");
const liveDot = document.getElementById("liveDot");
const addForm = document.getElementById("addForm");
const addName = document.getElementById("addName");
const addRole = document.getElementById("addRole");

const NEXT_STATUS = { available: "busy", busy: "offline", offline: "available" };
const STATUS_LABEL = { available: "Available", busy: "Busy", offline: "Offline" };

let users = [];

async function api(path, options = {}) {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...options });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

function showError(msg) {
  errorBanner.querySelector("span").textContent = msg;
  errorBanner.hidden = false;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function initialsFor(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

function timeAgo(ts) {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ago`;
}

function render(highlightId) {
  grid.innerHTML = "";
  users
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach((user) => {
      const card = document.createElement("div");
      card.className = "card" + (user.id === highlightId ? " just-updated" : "");
      card.innerHTML = `
        <div class="avatar">
          ${initialsFor(user.name)}
          <span class="status-ring ${user.status}"></span>
        </div>
        <div class="info">
          <p class="name">${escapeHtml(user.name)}</p>
          <p class="role">${escapeHtml(user.role)}</p>
          <p class="updated font-mono">Updated ${timeAgo(user.updatedAt)}</p>
        </div>
        <button class="status-toggle ${user.status}">${STATUS_LABEL[user.status]}</button>
      `;
      card.querySelector(".status-toggle").addEventListener("click", () => toggleStatus(user));
      grid.appendChild(card);
      if (user.id === highlightId) {
        setTimeout(() => card.classList.remove("just-updated"), 900);
      }
    });
}

async function loadUsers() {
  try {
    users = await api("/api/users");
    render();
  } catch (err) {
    showError("Couldn't load the team from the server.");
  }
}

async function toggleStatus(user) {
  const next = NEXT_STATUS[user.status];
  try {
    const updated = await api(`/api/users/${user.id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: next }),
    });
    users = users.map((u) => (u.id === updated.id ? updated : u));
    render(updated.id);
    errorBanner.hidden = true;
  } catch (err) {
    showError("Status update didn't go through.");
  }
}

addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = addName.value.trim();
  if (!name) return;
  try {
    const user = await api("/api/users", {
      method: "POST",
      body: JSON.stringify({ name, role: addRole.value.trim() }),
    });
    users.push(user);
    render(user.id);
    addForm.reset();
    errorBanner.hidden = true;
  } catch (err) {
    showError(err.message || "Couldn't add that team member.");
  }
});

// --- Live sync: any tab/browser open on this page reflects changes instantly ---
function connectLiveStream() {
  const source = new EventSource("/api/stream");

  source.addEventListener("connected", () => {
    liveDot.classList.add("on");
  });

  source.addEventListener("status-changed", (e) => {
    const updated = JSON.parse(e.data);
    users = users.map((u) => (u.id === updated.id ? updated : u));
    render(updated.id);
  });

  source.addEventListener("user-added", (e) => {
    const user = JSON.parse(e.data);
    if (!users.some((u) => u.id === user.id)) {
      users.push(user);
      render(user.id);
    }
  });

  source.onerror = () => {
    liveDot.classList.remove("on");
  };
}

loadUsers();
connectLiveStream();
