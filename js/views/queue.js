// -------------------------------------------------------------------- queue
function viewQueue() {
  app.innerHTML = '<div class="wrap"><h2>Repair Queue</h2>' +
    '<div class="card"><div class="searchrow"><input id="q" placeholder="Scan or type Repair ID" autocapitalize="characters"><button id="go">Find</button></div>' +
    '<button class="sec" id="cam" style="margin:0">' + CAM_BTN + "</button></div>" +
    '<p class="muted" id="cnt" style="text-align:center">Loading...</p>' +
    '<div class="filters" id="fl"></div><button class="sec" id="rf">Refresh</button>' +
    '<div class="error" id="err"></div><div id="list"><div class="loading">Loading...</div></div></div>';
  // Only what the bench needs: no customer details, no prices.
  const COLS = "repair_id,repair_type,phone_brand,notes,status,created_at,ready_at,priority,due_date";
  const scanBase = getRole() === "technician" ? "scan" : "find";
  const openId = function (v) { const id = repairIdFrom(v); if (id) go(scanBase + "/" + encodeURIComponent(id)); };
  $("#q").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); openId($("#q").value); } });
  $("#go").onclick = function () { openId($("#q").value); };
  $("#cam").onclick = function () { openScanner(openId); };
  const FILTERS = [
    ["todo", "To do", function (r) { return r.status === "Received" || r.status === "In Progress"; }],
    ["wait", "Waiting", function (r) { return r.status === "Waiting for Parts" || r.status === "Awaiting Customer"; }],
    ["ready", "Ready", function (r) { return r.status === "Ready"; }],
    ["all", "All", function () { return true; }]
  ];
  let f = "todo", rows = [];
  $("#rf").onclick = load;

  async function load() {
    $("#err").textContent = "";
    const r = await api("repairs?select=" + COLS + "&order=created_at.asc&limit=500");
    if (!$("#list")) return;
    if (!r.ok) { $("#list").innerHTML = ""; $("#err").textContent = "Could not load repairs. " + (r.message || "Try again."); return; }
    if (!$("#list")) return;             // the page changed while this was loading
    rows = r.data || []; draw();
  }
  function ago(iso) {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    return m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago";
  }
  function draw() {
    const bar = $("#fl"); bar.innerHTML = "";
    FILTERS.forEach(function (x) {
      const b = document.createElement("button");
      b.className = f === x[0] ? "on" : ""; b.textContent = x[1] + " (" + rows.filter(x[2]).length + ")";
      b.onclick = function () { f = x[0]; draw(); };
      bar.appendChild(b);
    });
    const test = FILTERS.filter(function (x) { return x[0] === f; })[0][2];
    let items = rows.filter(test);
    if (f !== "todo" && f !== "wait") items = items.slice().reverse();   // newest first for Ready / All
    else items = items.slice().sort(function (a, b) {                      // urgent first, then overdue / earliest due date, then oldest
      const u = (b.priority === "Urgent") - (a.priority === "Urgent"); if (u) return u;
      const o = isOverdue(b) - isOverdue(a); if (o) return o;
      const da = a.due_date || "9999", db = b.due_date || "9999"; if (da !== db) return da < db ? -1 : 1;
      return a.created_at < b.created_at ? -1 : 1;
    });
    $("#cnt").textContent = items.length + (items.length === 1 ? " repair" : " repairs");
    const list = $("#list");
    list.innerHTML = "";
    if (!items.length) { list.innerHTML = '<div class="card"><p>Nothing here right now.</p></div>'; return; }
    items.forEach(function (r) {
      const card = document.createElement("div");
      card.className = "card" + (isOverdue(r) ? " overdue" : "");
      card.innerHTML = '<div class="head"><strong>' + esc(r.repair_id) + "</strong><span>" + flagBadges(r) + statusBadge(r.status) + "</span></div>" +
        '<div class="row"><span>Repair</span><strong>' + esc(r.repair_type || "-") + "</strong></div>" +
        (r.phone_brand ? '<div class="row"><span>Brand</span><span>' + esc(r.phone_brand) + "</span></div>" : "") +
        (r.notes ? '<div class="row"><span>Notes</span><span>' + esc(r.notes) + "</span></div>" : "") +
        (r.due_date ? '<div class="row"><span>Due</span><span style="' + (isOverdue(r) ? "color:var(--red);font-weight:bold" : "") + '">' + esc(fmtDay(r.due_date)) + "</span></div>" : "") +
        '<div class="row"><span>In</span><span>' + esc(ago(r.created_at)) + "</span></div>";
      // Repairs still being worked on get a Finish Repair button.
      if (r.status === "Received" || r.status === "In Progress") {
        const b = document.createElement("button");
        b.textContent = "Finish Repair"; b.style.marginTop = "10px";
        b.onclick = function () { finish(r, b); };
        card.appendChild(b);
      }
      const det = document.createElement("button");
      det.className = "sec det"; det.textContent = "Details"; det.style.marginTop = card.querySelector("button") ? "0" : "10px";
      det.onclick = function () { openId(r.repair_id); };
      card.appendChild(det);
      list.appendChild(card);
    });
  }

  // Marks the repair Ready (same as Repair Finish on the shop's Finish page).
  async function finish(r, btn) {
    if (!confirm("Finish repair?\n\n" + r.repair_id + "\n" + (r.repair_type || "-"))) return;
    btn.disabled = true;
    const res = await patchRepair(r.repair_id, statusBody(r.status, "Ready"));
    if (!res.ok) { $("#err").textContent = "Could not finish " + r.repair_id + ". " + (res.message || "Try again."); btn.disabled = false; return; }
    $("#err").textContent = "";
    load();
  }
  load();
  timer = setInterval(load, 60000);
}

