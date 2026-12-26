// ----------------------------------------------------------------- payments
function viewPayments() {
  app.innerHTML = '<div class="wrap"><h2>Payments</h2><div class="filters" id="tabs"></div>' +
    '<p class="muted" id="sum" style="text-align:center">Loading...</p><div class="error" id="err"></div>' +
    '<div id="list"><div class="loading">Loading...</div></div></div>';
  const COLS = "repair_id,repair_type,status,amount,paid,paid_at,created_at,customers(name,phone)";
  let tab = "unpaid", unpaid = [], paid = [];
  const total = function (rows) { return rows.reduce(function (t, r) { return t + (Number(r.amount) || 0); }, 0); };

  async function load() {
    $("#err").textContent = "";
    const both = await Promise.all([
      api("repairs?select=" + COLS + "&paid=eq.false&status=neq.Quoted&order=created_at.asc&limit=1000"),
      api("repairs?select=" + COLS + "&paid=eq.true&order=paid_at.desc.nullslast&limit=100")
    ]);
    if (!$("#list")) return;             // the page changed while this was loading
    if (!both[0].ok || !both[1].ok) {
      $("#list").innerHTML = "";
      $("#err").textContent = "Could not load payments. " + ((both[0].ok ? both[1] : both[0]).message || "Try again.");
      return;
    }
    unpaid = both[0].data || []; paid = both[1].data || []; draw();
  }

  function draw() {
    const tabs = $("#tabs"); tabs.innerHTML = "";
    [["unpaid", "Unpaid (" + unpaid.length + ")"], ["paid", "Paid (latest " + paid.length + ")"]].forEach(function (t) {
      const b = document.createElement("button");
      b.className = tab === t[0] ? "on" : ""; b.textContent = t[1];
      b.onclick = function () { tab = t[0]; draw(); };
      tabs.appendChild(b);
    });
    const rows = tab === "unpaid" ? unpaid : paid;
    $("#sum").textContent = tab === "unpaid" ? gbp(total(unpaid)) + " still to collect" : gbp(total(paid)) + " received in the latest " + paid.length;
    const list = $("#list");
    if (!rows.length) { list.innerHTML = '<div class="card"><p>' + (tab === "unpaid" ? "Nothing outstanding." : "No payments yet.") + "</p></div>"; return; }
    list.innerHTML = "";
    rows.forEach(function (r) {
      const c = r.customers || {};
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML =
        '<div class="head"><strong>' + esc(r.repair_id) + "</strong>" + paidBadge(r.paid) + "</div>" +
        '<div class="row"><span>Customer</span><strong>' + esc(c.name || "-") + "</strong></div>" +
        '<div class="row"><span>Phone</span><span>' + esc(c.phone || "-") + "</span></div>" +
        '<div class="row"><span>Repair</span><span>' + esc(r.repair_type || "-") + " · " + esc(r.status) + "</span></div>" +
        '<div class="row"><span>Amount</span><strong>' + gbp(r.amount) + "</strong></div>" +
        (r.paid ? '<div class="row"><span>Paid</span><span>' + esc(fmtDate(r.paid_at)) + "</span></div>"
                : '<div class="row"><span>Created</span><span>' + esc(fmtDate(r.created_at)) + "</span></div>");
      if (!r.paid) {
        const b = document.createElement("button");
        b.textContent = "Mark paid"; b.style.marginTop = "10px";
        b.onclick = async function () {
          if (!confirm("Mark as paid?\n\n" + r.repair_id + "\n" + (c.name || "-") + "\n" + gbp(r.amount))) return;
          b.disabled = true;
          const res = await api("repairs?repair_id=eq." + encodeURIComponent(r.repair_id), { method: "PATCH", body: { paid: true, paid_at: new Date().toISOString() } });
          if (!res.ok) { $("#err").textContent = "Could not save. " + (res.message || "Try again."); b.disabled = false; return; }
          load();
        };
        card.appendChild(b);
      }
      list.appendChild(card);
    });
  }
  load();
}

