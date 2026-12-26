// ------------------------------------------------------------------ offline
// Lets the shop keep working when the internet drops:
//  - pages and scripts are cached by sw.js (needs https / localhost, so it works on Netlify),
//  - the last answers from the database are kept and shown when offline,
//  - changes made offline (a new repair, a status change) wait in a list on this
//    device and are sent to the database in order as soon as the connection is back.
const OB_KEY = "rt_outbox", FAIL_KEY = "rt_failed";
let netDown = false, syncing = false, flashTimer = null;

function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch (e) { return []; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function outbox() { return lsGet(OB_KEY); }
function outboxAdd(job) {
  const l = outbox();
  job.at = Date.now(); job.uid = job.at + "-" + Math.random().toString(36).slice(2, 7);
  l.push(job); lsSet(OB_KEY, l); updateNetbar(); return job;
}

// ----------------------------------------------------------- cached answers
function cacheOk() { return typeof caches !== "undefined" && /^https?:/.test(location.protocol); }
function cacheReq(path) { return new Request(location.origin + "/__rtcache/" + encodeURIComponent(path)); }
async function cachePut(path, data) {
  if (!cacheOk() || data === null || data === undefined) return;
  if (Array.isArray(data) && !data.length && path.indexOf("repair_id=eq.") !== -1) return;   // "not found" answers are not worth keeping
  try { const c = await caches.open("rt-data"); await c.put(cacheReq(path), new Response(JSON.stringify(data))); } catch (e) {}
}
async function cacheGet(path) {
  if (!cacheOk()) return null;
  try { const c = await caches.open("rt-data"); const m = await c.match(cacheReq(path)); return m ? await m.json() : null; } catch (e) { return null; }
}

// Repairs created offline are not in the database yet; show them from the waiting list.
function pendingRow(j) {
  const p = j.payload;
  return { repair_id: p.repair_id, repair_type: p.repair_type, phone_brand: p.phone_brand, notes: p.notes, status: p.status, amount: p.amount, paid: p.paid,
    paid_at: p.paid_at, priority: p.priority, due_date: p.due_date, created_at: p.created_at, ready_at: null,
    customers: { name: p.name, phone: p.phone }, offline: true };
}
function idInPath(path) { const m = path.match(/repair_id=eq\.([^&]+)/); return m ? decodeURIComponent(m[1]) : ""; }
function pendingFor(path) {
  const id = idInPath(path); if (!id) return null;
  const j = outbox().filter(function (x) { return x.kind === "create" && x.payload.repair_id === id; })[0];
  if (!j) return null;
  const row = pendingRow(j);
  outbox().forEach(function (x) { if (x.kind === "patch" && idInPath(x.path) === id) Object.assign(row, x.body); });
  return { ok: true, status: 200, data: [row], offline: true, message: "" };
}
function applyPending(path, rows) {
  if (!Array.isArray(rows)) return rows;
  const out = rows.map(function (r) { return Object.assign({}, r); });
  const jobs = outbox();
  jobs.forEach(function (j) {
    if (j.kind === "patch") { const id = idInPath(j.path); out.forEach(function (r) { if (r.repair_id === id) Object.assign(r, j.body); }); }
  });
  // The queue page: add repairs that were created offline.
  if (/^repairs\?select=[^&]*&order=created_at\.asc&limit=500$/.test(path)) {
    jobs.forEach(function (j) {
      if (j.kind === "create" && !out.some(function (r) { return r.repair_id === j.payload.repair_id; })) {
        const row = pendingRow(j);
        jobs.forEach(function (x) { if (x.kind === "patch" && idInPath(x.path) === row.repair_id) Object.assign(row, x.body); });
        out.push(row);
      }
    });
  }
  return out;
}

// api() calls this when the network request itself fails.
async function offlineFallback(path, o) {
  netDown = true; updateNetbar();
  const method = o.method || "GET";
  if (method === "GET" && !o.noCache) {
    const syn = pendingFor(path); if (syn) return syn;
    const data = await cacheGet(path);
    if (data !== null) return { ok: true, status: 200, data: applyPending(path, data), offline: true, message: "" };
  } else if (method === "PATCH" && !o.noQueue && o.body && /^repairs\?repair_id=eq\.[^&]+$/.test(path)) {
    outboxAdd({ kind: "patch", path: path, body: o.body });
    return { ok: true, status: 202, data: [o.body], queued: true, message: "" };
  }
  return { ok: false, status: 0, data: null, message: "No connection. Check the internet and try again." };
}

// ---------------------------------------------------------------- syncing
let lastSync = null;
function updateSyncStat() {
  const el = document.getElementById("syncstat"); if (!el) return;
  const off = netDown || navigator.onLine === false, n = outbox().length;
  el.textContent = off ? "Offline" + (n ? " - " + n + " waiting" : "") : n ? "Syncing " + n + "..." :
    lastSync ? "Synced " + lastSync.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
}
function netUp() {
  lastSync = new Date();
  const was = netDown; netDown = false; updateSyncStat();
  if (was) updateNetbar();
  if (outbox().length && !syncing) syncOutbox();
}

async function syncOutbox() {
  if (syncing) return;
  syncing = true;
  const before = outbox().length;
  try {
    for (;;) {
      const list = outbox(); if (!list.length) break;
      const j = list[0]; let r;
      if (j.kind === "patch") r = await api(j.path, { method: "PATCH", body: j.body, noQueue: true, noCache: true });
      else r = await saveRepair(j.payload);
      if (r.status === 0) { netDown = true; break; }              // still offline: try again later
      lsSet(OB_KEY, outbox().filter(function (x) { return x.uid !== j.uid; }));
      if (!r.ok) {
        const f = lsGet(FAIL_KEY);
        f.push({ what: j.kind === "create" ? "New repair " + j.payload.repair_id : "Change to " + idInPath(j.path), error: r.message || ("error " + r.status) });
        lsSet(FAIL_KEY, f);
      }
    }
  } finally {
    syncing = false;
    const left = outbox().length;
    updateNetbar();
    if (before && !left && !lsGet(FAIL_KEY).length) flash("All changes synced");
    if (before && !left && typeof redraw === "function" && redraw) { /* views refresh on their own timer */ }
  }
}

// ------------------------------------------------------------------- banner
function flash(msg) {
  let el = document.getElementById("netbar");
  if (!el) { el = document.createElement("div"); el.id = "netbar"; document.body.insertBefore(el, document.body.firstChild); }
  el.className = "ok"; el.textContent = msg;
  clearTimeout(flashTimer); flashTimer = setTimeout(updateNetbar, 3000);
}
function updateNetbar() {
  updateSyncStat();
  let el = document.getElementById("netbar");
  const n = outbox().length, f = lsGet(FAIL_KEY).length, off = netDown || navigator.onLine === false;
  let txt = "", cls = "";
  if (f) { txt = f + (f > 1 ? " changes" : " change") + " could not be saved. Tap for details."; cls = "bad"; }
  else if (off) txt = "Offline - " + (n ? n + (n > 1 ? " changes" : " change") + " waiting to sync" : "showing saved data, changes will sync later");
  else if (n) txt = "Syncing " + n + (n > 1 ? " changes" : " change") + "...";
  if (!txt) { if (el && el.className !== "ok") el.remove(); return; }
  if (!el) { el = document.createElement("div"); el.id = "netbar"; document.body.insertBefore(el, document.body.firstChild); }
  el.className = cls; el.textContent = txt;
  el.onclick = cls === "bad" ? function () {
    const f2 = lsGet(FAIL_KEY);
    if (confirm(f2.map(function (x) { return x.what + ": " + x.error; }).join("\n") + "\n\nRemove these from the list?")) { lsSet(FAIL_KEY, []); updateNetbar(); }
  } : null;
}

function initOffline() {
  window.addEventListener("online", function () { netDown = false; updateNetbar(); syncOutbox(); });
  window.addEventListener("offline", function () { netDown = true; updateNetbar(); });
  setInterval(function () { if (outbox().length && !syncing) syncOutbox(); }, 20000);
  if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(function () {});
  updateNetbar();
  if (outbox().length) syncOutbox();
}
