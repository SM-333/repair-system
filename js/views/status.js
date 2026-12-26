// ------------------------------------------------------------------- status
// Customer-facing progress page: #/status/ZAB-LC106. Shows type and progress only.
async function viewStatus(id) {
  id = repairIdFrom(id);
  app.innerHTML = '<div class="wrap"><h2>Repair Status</h2><div id="v"><div class="loading">Loading...</div></div></div>';
  const v = $("#v");
  if (!id) { v.innerHTML = '<div class="card"><p>No repair reference found in this link.</p></div>'; return; }
  const r = await api("repairs?select=repair_id,repair_type,status,created_at,ready_at&repair_id=eq." + encodeURIComponent(id));
  if (!r.ok || !r.data || !r.data.length) { v.innerHTML = '<div class="card"><p>We could not find that repair. Please check the number on your label.</p></div>'; return; }
  const x = r.data[0], steps = ["Received", "In Progress", "Ready", "Collected"];
  // Waiting statuses sit between In Progress and Ready; a quote has not started yet.
  const cur = x.status === "Quoted" ? -1 : (x.status === "Waiting for Parts" || x.status === "Awaiting Customer") ? 1 : steps.indexOf(x.status);
  const msg = x.status === "Quoted" ? "Your quote is waiting for your approval. Please contact the shop."
    : x.status === "Awaiting Customer" ? "We need to hear from you about this repair. Please contact the shop."
    : x.status === "Waiting for Parts" ? "We are waiting for a part to arrive. We will contact you as soon as it is here."
    : "We will contact you when your repair is ready.";
  v.innerHTML =
    '<div class="card"><div class="row"><span>Repair ID</span><strong>' + esc(x.repair_id) + "</strong></div>" +
    '<div class="row"><span>Repair Type</span><strong>' + esc(x.repair_type || "-") + "</strong></div>" +
    '<div class="row"><span>Status</span><strong>' + esc(x.status) + "</strong></div>" +
    '<div class="row"><span>Created</span><span>' + esc(fmtDate(x.created_at)) + "</span></div>" +
    (x.ready_at ? '<div class="row"><span>Ready</span><span>' + esc(fmtDate(x.ready_at)) + "</span></div>" : "") + "</div>" +
    '<p class="steps">' + steps.map(function (s, i) { return '<span class="badge ' + (i <= cur ? "" : "done") + '">' + esc(s) + "</span>"; }).join(" &rarr; ") + "</p>" +
    '<p class="muted" style="text-align:center">' + esc(msg) + "</p>";
}

