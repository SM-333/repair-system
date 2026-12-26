// ------------------------------------------------------------------- lookup
// "Find Repair" (shop, admin) and "Scan Repair" (technician): scan the label barcode with
// the camera, or type the ID, and see the repair summary. Address: #/find/ZAB-LC106 or #/scan/ZAB-LC106.
// The technician sees the job only (no customer details, no prices).
const STATUS_ACTIONS = {
  "Quoted":            [["Approve quote", "Received"]],
  "Received":          [["Start Repair", "In Progress"], ["Finish Repair", "Ready"], ["Waiting for Parts", "Waiting for Parts"], ["Awaiting Customer", "Awaiting Customer"]],
  "In Progress":       [["Finish Repair", "Ready"], ["Waiting for Parts", "Waiting for Parts"], ["Awaiting Customer", "Awaiting Customer"]],
  "Waiting for Parts": [["Parts arrived - Continue", "In Progress"], ["Awaiting Customer", "Awaiting Customer"]],
  "Awaiting Customer": [["Customer replied - Continue", "In Progress"], ["Waiting for Parts", "Waiting for Parts"]],
  "Ready":             [["Back to In Progress", "In Progress"]],
  "Collected":         []
};

function viewLookup(idParam) {
  const role = getRole(), staff = role !== "technician", base = staff ? "find" : "scan";
  app.innerHTML =
    '<div class="wrap"><h2>' + (staff ? "Find Repair" : "Scan Repair") + "</h2>" +
    '<div class="card"><div class="searchrow"><input id="q" placeholder="Repair ID" autocapitalize="characters"><button id="go">Find</button></div>' +
    '<button class="sec" id="cam" style="margin:0">' + CAM_BTN + "</button></div>" +
    '<div class="error" id="err"></div><div id="view"><div class="loading">Scan a label or type a Repair ID.</div></div></div>';
  const q = $("#q"), view = $("#view");
  let cur = null;
  const err = function (m) { $("#err").textContent = m || ""; };

  function open(id) { id = repairIdFrom(id); if (!id) return err("Type or scan a Repair ID first."); go(base + "/" + encodeURIComponent(id)); }
  q.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); open(q.value); } });
  $("#go").onclick = function () { open(q.value); };
  $("#cam").onclick = function () { openScanner(function (code) { q.value = code; open(code); }); };

  async function load(id) {
    q.value = id; err("");
    view.innerHTML = '<div class="loading">Loading repair...</div>';
    const cols = staff ? "*,customers(*)" : "repair_id,repair_type,phone_brand,notes,status,created_at,ready_at,priority,due_date";
    const r = await api("repairs?select=" + cols + "&repair_id=eq." + encodeURIComponent(id));
    if (!document.body.contains(view)) return;      // the page changed while this was loading
    if (!r.ok) { view.innerHTML = ""; return err("Could not load the repair. " + (r.message || "Try again.")); }
    if (!r.data || !r.data.length) { view.innerHTML = ""; return err("No repair found with ID " + id + ". Check the label."); }
    cur = r.data[0]; render();
  }

  function render() {
    const c = cur.customers || {};
    const rows = [
      ["Repair ID", "<strong>" + esc(cur.repair_id) + "</strong>"],
      ["Status", statusBadge(cur.status) + " " + flagBadges(cur)],
      ["Issue / repair", "<strong>" + esc(cur.repair_type || "-") + "</strong>"]
    ];
    if (cur.phone_brand) rows.push(["Brand", "<strong>" + esc(cur.phone_brand) + "</strong>"]);
    if (cur.notes) rows.push(["Notes", esc(cur.notes)]);
    if (cur.due_date) rows.push(["Due", '<span style="' + (isOverdue(cur) ? "color:var(--red);font-weight:bold" : "") + '">' + esc(fmtDay(cur.due_date)) + "</span>"]);
    if (staff) {
      rows.push(["Customer", "<strong>" + esc(c.name || "-") + "</strong>"], ["Phone", esc(c.phone || "-")],
        ["Amount", "<strong>" + gbp(cur.amount) + "</strong>"], ["Payment", paidBadge(cur.paid)]);
    }
    rows.push(["Booked in", esc(fmtDate(cur.created_at))]);
    if (cur.ready_at) rows.push(["Ready", esc(fmtDate(cur.ready_at))]);
    view.innerHTML = '<div class="card' + (isOverdue(cur) ? " overdue" : "") + '">' +
      rows.map(function (x) { return '<div class="row"><span>' + x[0] + "</span><span>" + x[1] + "</span></div>"; }).join("") + "</div>" +
      (cur.offline ? '<p class="muted" style="text-align:center">Saved on this device. Will sync when online.</p>' : "") +
      '<div class="actions" id="acts"></div>';
    const acts = $("#acts");
    const add = function (label, fn, sec) {
      const b = document.createElement("button"); b.textContent = label; if (sec) b.className = "sec"; b.onclick = function () { fn(b); }; acts.appendChild(b); return b;
    };

    // Status buttons. The technician cannot start a quote that is not approved.
    let list = STATUS_ACTIONS[cur.status] || [];
    if (!staff && cur.status === "Quoted") {
      acts.innerHTML = '<p class="muted" style="text-align:center">This is only a quote. The customer has not approved it yet, so do not start.</p>'; list = [];
    }
    list.forEach(function (a, i) { add(a[0], function (b) { change(a[0], a[1], b); }, i > 0); });

    if (staff) {
      add("Print Label", function () { printLabel(cur.repair_type, c.name || "", cur.repair_id); }, true);
      add("Print " + docKind(cur), function () { printReceipt(cur, c); }, true);
      if (cur.status !== "Quoted" && cur.status !== "Collected") add(cur.paid ? "Mark Collected / Finish page" : "Customer Paid / Finish page", function () { go("finish/" + encodeURIComponent(cur.repair_id)); }, true);
      if (cur.customer_id !== undefined && cur.customer_id !== null) add("Customer history", function () { go("customers/" + encodeURIComponent(cur.customer_id)); }, true);
      planBox();
    }
  }

  // Priority and due date (shop / admin only).
  function planBox() {
    if (cur.status === "Collected") return;
    const box = document.createElement("div"); box.className = "card"; box.style.marginTop = "6px";
    box.innerHTML = '<label class="check"><input type="checkbox" id="urg"><span>Urgent</span></label>' +
      '<label for="due">Due date</label><input type="date" id="due"><button class="sec" id="savePlan" style="margin:0">Save priority / due date</button>';
    $("#acts").appendChild(box);
    $("#urg").checked = cur.priority === "Urgent"; $("#due").value = cur.due_date || "";
    $("#savePlan").onclick = async function () {
      const body = { priority: $("#urg").checked ? "Urgent" : "Normal", due_date: $("#due").value || null };
      const r = await patchRepair(cur.repair_id, body);
      if (!r.ok) return err("Could not save. " + (r.message || "Try again."));
      err(""); cur = Object.assign({}, cur, body); render();
    };
  }

  async function change(label, to, btn) {
    if (!confirm(label + "?\n\n" + cur.repair_id + " - " + (cur.repair_type || ""))) return;
    btn.disabled = true;
    const body = statusBody(cur.status, to);
    const r = await patchRepair(cur.repair_id, body);
    if (!r.ok) { err("Could not save. " + (r.message || "Try again.")); btn.disabled = false; return; }
    err(""); cur = Object.assign({}, cur, body); if (r.queued) cur.offline = true; render();
  }

  if (idParam) load(repairIdFrom(decodeURIComponent(idParam))); else q.focus();
}
