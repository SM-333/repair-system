// ------------------------------------------------------------------- finish
function viewFinish(idParam) {
  app.innerHTML =
    '<div class="wrap"><h2>Finish Repair</h2>' +
    '<p class="muted">Scan the barcode on the label, or type the Repair ID (e.g. ZAB-LC106).</p>' +
    '<div style="display:grid;grid-template-columns:1fr auto;gap:10px;margin-bottom:10px">' +
    '<input id="q" placeholder="Repair ID" autocapitalize="characters" style="margin:0">' +
    '<button id="find" style="width:auto;margin:0;padding:0 20px">Find</button></div>' +
    '<button class="sec" id="cam">' + CAM_BTN + "</button>" +
    '<div class="error" id="err"></div><div id="view"><div class="loading">Waiting for a repair to be scanned...</div></div></div>';

  const q = $("#q"), view = $("#view");
  let cur = null;
  const err = function (m) { $("#err").textContent = m || ""; };
  q.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); search(); } });
  $("#find").onclick = search;
  $("#cam").onclick = function () { openScanner(function (code) { q.value = code; search(); }); };
  if (idParam) { q.value = repairIdFrom(decodeURIComponent(idParam)); search(); } else q.focus();

  async function search() {
    const id = repairIdFrom(q.value);
    if (!id) return err("Type or scan a Repair ID first.");
    err(""); view.innerHTML = '<div class="loading">Loading repair...</div>';
    const r = await api("repairs?select=*,customers(*)&repair_id=eq." + encodeURIComponent(id));
    if (!document.body.contains(view)) return;      // the page changed while this was loading
    if (!r.ok) { view.innerHTML = ""; return err("Could not load the repair. " + (r.message || "Try again.")); }
    if (!r.data || !r.data.length) { view.innerHTML = ""; return err("No repair found with that ID. Check the label."); }
    cur = r.data[0]; render();
  }

  function summary() {
    return "Repair ID: " + cur.repair_id + "\nCustomer: " + ((cur.customers && cur.customers.name) || "-") + "\nAmount: " + gbp(cur.amount);
  }

  function render() {
    const c = cur.customers || {};
    const collected = cur.status === "Collected", ready = cur.status === "Ready", quoted = cur.status === "Quoted";
    view.innerHTML =
      '<div class="card">' +
      '<div class="row"><span>Repair ID</span><strong>' + esc(cur.repair_id) + "</strong></div>" +
      '<div class="row"><span>Repair Type</span><strong>' + esc(cur.repair_type || "-") + "</strong></div>" +
      '<div class="row"><span>Status</span><span>' + statusBadge(cur.status) + " " + flagBadges(cur) + "</span></div>" +
      '<div class="row"><span>Payment</span>' + paidBadge(cur.paid) + "</div>" +
      '<div class="row"><span>Customer</span><strong>' + esc(c.name || "-") + "</strong></div>" +
      '<div class="row"><span>Phone</span><strong>' + esc(c.phone || "-") + "</strong></div>" +
      '<div class="row"><span>Amount</span><strong>' + gbp(cur.amount) + "</strong></div>" +
      (cur.due_date ? '<div class="row"><span>Due</span><span>' + esc(fmtDay(cur.due_date)) + "</span></div>" : "") +
      (cur.phone_brand ? '<div class="row"><span>Brand</span><span>' + esc(cur.phone_brand) + "</span></div>" : "") +
      (cur.notes ? '<div class="row"><span>Notes</span><span>' + esc(cur.notes) + "</span></div>" : "") +
      '<div class="row"><span>Created</span><span>' + esc(fmtDate(cur.created_at)) + "</span></div></div>" +
      '<button id="fin"></button><button class="sec" id="pay"></button><button class="sec" id="rcpt"></button>' +
      '<p class="muted" style="text-align:center;margin-top:12px">' + (quoted
        ? "This is a quote. Approve it when the customer agrees, then the repair can start."
        : "Repair Finish marks it ready for pickup. " + (cur.paid ? "Mark Collected hands it over." : "Customer Paid records the payment and hands it over.")) + "</p>";
    const f = $("#fin"), p = $("#pay");
    f.textContent = quoted ? "Approve Quote" : ready || collected ? "Marked Ready" : "Repair Finish";
    p.textContent = collected ? "Already Collected" : (cur.paid ? "Mark Collected" : "Customer Paid");
    f.disabled = !quoted && (ready || collected); p.disabled = collected || quoted;
    f.onclick = quoted ? approveQuote : finishRepair; p.onclick = collect;
    $("#rcpt").textContent = "Print " + docKind(cur);
    $("#rcpt").onclick = function () { printReceipt(cur, c); };
  }

  const patch = function (body) { return patchRepair(cur.repair_id, body); };

  async function approveQuote() {
    if (!confirm("Customer approved the quote?\n\n" + summary())) return;
    $("#fin").disabled = true;
    const body = statusBody("Quoted", "Received");
    const r = await patch(body);
    if (!r.ok) { err("Could not save. " + (r.message || "Try again.")); $("#fin").disabled = false; return; }
    err(""); cur = Object.assign({}, cur, body); render();
  }

  async function finishRepair() {
    if (!confirm("Mark repair as Ready?\n\n" + summary())) return;
    $("#fin").disabled = true;
    const now = new Date().toISOString();
    const r = await patch({ status: "Ready", ready_at: now });
    if (!r.ok) { err("Repair Finish failed. " + (r.message || "Try again.")); $("#fin").disabled = false; return; }
    err(""); cur = Object.assign({}, cur, { status: "Ready", ready_at: now }); render();
  }

  async function collect() {
    const was = !!cur.paid;
    if (!confirm((was ? "Mark as Collected?" : "Customer has paid - mark as Collected?") + "\n\n" + summary())) return;
    $("#pay").disabled = true;
    const now = new Date().toISOString();
    const body = { status: "Collected", collected_at: now };
    if (!was) { body.paid = true; body.paid_at = now; }
    const r = await patch(body);
    if (!r.ok) { err("Could not save. " + (r.message || "Try again.")); $("#pay").disabled = false; return; }
    err(""); cur = Object.assign({}, cur, body);
    const c = cur.customers || {};
    showModal(was ? "Collected" : "Customer Paid",
      '<div class="row"><span>Repair ID</span><strong>' + esc(cur.repair_id) + "</strong></div>" +
      '<div class="row"><span>Customer</span><strong>' + esc(c.name || "-") + "</strong></div>" +
      '<div class="row"><span>Amount</span><strong>' + gbp(cur.amount) + "</strong></div>" +
      '<div class="row"><span>Payment</span>' + paidBadge(true) + "</div>" +
      '<div class="row"><span>Collected</span><span>' + esc(fmtDate(cur.collected_at)) + "</span></div>",
      [{ label: "Print Receipt", keep: true, run: function () { printReceipt(cur, c); } },
       { label: "Next Repair", run: function () { cur = null; q.value = ""; err(""); view.innerHTML = '<div class="loading">Waiting for a repair to be scanned...</div>'; q.focus(); } }]);
  }
}

