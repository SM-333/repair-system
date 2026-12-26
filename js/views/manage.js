// ------------------------------------------------------------------- manage
// Admin only: find a repair and delete it for good. The database only allows this
// for the signed-in admin (see the delete policy in schema-simple.sql).
function viewManage() {
  app.innerHTML =
    '<div class="wrap"><h2>Manage Repairs</h2>' +
    '<div class="card"><input id="q" placeholder="Search by Repair ID (optional)" autocapitalize="characters" style="margin:0"></div>' +
    '<div class="error" id="err"></div><p class="muted" id="cnt" style="text-align:center"></p>' +
    '<div id="list"><div class="loading">Loading...</div></div></div>';

  const COLS = "repair_id,repair_type,status,amount,paid,created_at,customers(name,phone)";
  let wait = null;
  $("#q").addEventListener("input", function () { clearTimeout(wait); wait = setTimeout(load, 300); });

  async function load() {
    $("#err").textContent = "";
    // Letters, digits and dashes only, so the search text can't change the query.
    const text = $("#q").value.toUpperCase().replace(/[^A-Z0-9-]/g, "");
    const r = await api("repairs?select=" + COLS + (text ? "&repair_id=ilike.*" + text + "*" : "") + "&order=created_at.desc&limit=50");
    if (!$("#list")) return;
    if (!r.ok) { $("#list").innerHTML = ""; $("#err").textContent = "Could not load repairs. " + (r.message || "Try again."); return; }
    draw(r.data || []);
  }

  function draw(rows) {
    $("#cnt").textContent = rows.length + (rows.length === 1 ? " repair" : " repairs") + (rows.length === 50 ? " (latest 50 - search to find others)" : "");
    const list = $("#list"); list.innerHTML = "";
    if (!rows.length) { list.innerHTML = '<div class="card"><p>No repairs found.</p></div>'; return; }
    rows.forEach(function (r) {
      const c = r.customers || {};
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML =
        '<div class="head"><strong>' + esc(r.repair_id) + '</strong><span class="badge ' + (r.status === "Collected" ? "done" : "") + '">' + esc(r.status) + "</span></div>" +
        '<div class="row"><span>Customer</span><strong>' + esc(c.name || "-") + "</strong></div>" +
        '<div class="row"><span>Repair</span><span>' + esc(r.repair_type || "-") + "</span></div>" +
        '<div class="row"><span>Amount</span><span>' + gbp(r.amount) + " " + paidBadge(r.paid) + "</span></div>" +
        '<div class="row"><span>Created</span><span>' + esc(fmtDate(r.created_at)) + "</span></div>";
      const b = document.createElement("button");
      b.className = "danger"; b.style.marginTop = "10px"; b.textContent = "Delete Repair";
      b.onclick = function () { remove(r, c, b); };
      card.appendChild(b);
      list.appendChild(card);
    });
  }

  async function remove(r, c, btn) {
    if (!confirm("Delete repair " + r.repair_id + " (" + (c.name || "-") + ", " + gbp(r.amount) + ") permanently?\n\nThis cannot be undone.")) return;
    btn.disabled = true;
    const res = await api("repairs?repair_id=eq." + encodeURIComponent(r.repair_id), { method: "DELETE" });
    // The database answers OK with an empty list when it refuses, so check what came back.
    if (!res.ok || !Array.isArray(res.data) || !res.data.length) {
      $("#err").textContent = "Not deleted. " + (res.message || "Check you are signed in as admin and that schema-simple.sql has been run.");
      btn.disabled = false; return;
    }
    load();
  }

  load();
}
