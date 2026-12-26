// ---------------------------------------------------------------- customers
// Search customers by name or phone, then see every repair they have had.
// #/customers  and  #/customers/<customer id>
function viewCustomers(idParam) {
  if (idParam) return customerHistory(decodeURIComponent(idParam));
  app.innerHTML =
    '<div class="wrap"><h2>Customers</h2><div class="card"><div class="searchrow" style="margin:0"><input id="q" placeholder="Name or phone number"><button id="go">Search</button></div></div>' +
    '<div class="error" id="err"></div><div id="list"><div class="loading">Loading...</div></div></div>';
  const q = $("#q"), err = $("#err");
  q.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); search(); } });
  $("#go").onclick = search;

  async function search() {
    err.textContent = "";
    const t = q.value.replace(/[,()*%\\]/g, " ").trim();
    let path = "customers?select=id,name,phone&order=name.asc&limit=30";
    if (t) {
      const digits = t.replace(/\D/g, "");
      const conds = ["name.ilike.*" + t + "*"];
      if (digits.length >= 3) conds.push("phone.ilike.*" + digits + "*");
      path += "&or=(" + conds.join(",") + ")";
    }
    const r = await api(path);
    if (!r.ok) { $("#list").innerHTML = ""; err.textContent = "Could not search. " + (r.message || "Try again."); return; }
    if (!$("#list")) return;
    const rows = r.data || [], list = $("#list");
    if (!rows.length) { list.innerHTML = '<div class="card"><p>No customers found.</p></div>'; return; }
    list.innerHTML = "";
    if (!t) { const p = document.createElement("p"); p.className = "muted"; p.style.textAlign = "center"; p.textContent = "First 30 customers A-Z. Type a name or number to search."; list.appendChild(p); }
    rows.forEach(function (c) {
      const card = document.createElement("div");
      card.className = "card click";
      card.innerHTML = '<div class="head"><strong>' + esc(c.name || "-") + "</strong><span>" + esc(c.phone || "") + "</span></div>";
      const box = document.createElement("div");
      box.style.display = "none"; box.style.marginTop = "10px";
      card.appendChild(box);
      let loaded = false;
      card.onclick = async function (e) {
        if (e.target.closest(".hbox")) return;                    // clicks inside the opened history do their own thing
        const open = box.style.display === "none";
        box.style.display = open ? "" : "none";
        if (!open || loaded) return;
        box.className = "hbox"; box.innerHTML = '<div class="loading" style="padding:10px 0">Loading history...</div>';
        const r = await api("repairs?select=repair_id,repair_type,status,amount,paid,created_at,due_date,priority&customer_id=eq." + encodeURIComponent(c.id) + "&order=created_at.desc&limit=200");
        if (!box.isConnected) return;
        if (!r.ok) { box.innerHTML = '<p class="error">Could not load history. ' + esc(r.message || "") + "</p>"; return; }
        loaded = true;
        const reps = r.data || [], real = reps.filter(function (x) { return x.status !== "Quoted"; });
        const spent = real.filter(function (x) { return x.paid; }).reduce(function (t, x) { return t + (Number(x.amount) || 0); }, 0);
        box.innerHTML = '<p class="muted" style="margin:0 0 6px">' + real.length + " repair" + (real.length === 1 ? "" : "s") + " &middot; " + gbp(spent) + " paid" + (real.length > 1 ? " &middot; repeat customer" : "") + "</p>" +
          (reps.length ? '<table class="tbl"><tr><th>ID</th><th>Repair</th><th>Status</th><th class="n">Amount</th></tr>' + reps.map(function (x) {
            return '<tr><td><a class="link" href="#/find/' + encodeURIComponent(x.repair_id) + '">' + esc(x.repair_id) + "</a><br><span class=\"muted\">" + esc(fmtDay(x.created_at.slice(0, 10))) + "</span></td><td>" +
              esc(typeShort(x.repair_type) || "-") + " " + flagBadges(x) + "</td><td>" + statusBadge(x.status) + '</td><td class="n">' + gbp(x.amount) + "<br>" + paidBadge(x.paid) + "</td></tr>";
          }).join("") + "</table>" : '<p class="muted">No repairs yet.</p>') +
          '<button class="sec" style="margin:8px 0 0">Open full history</button>';
        $("button", box).onclick = function () { go("customers/" + encodeURIComponent(c.id)); };
      };
      list.appendChild(card);
    });
  }
  search(); q.focus();
}

async function customerHistory(id) {
  app.innerHTML = '<div class="wrap"><h2>Customer</h2><div class="error" id="err"></div><div id="v"><div class="loading">Loading...</div></div>' +
    '<button class="sec" id="back">Back to search</button></div>';
  $("#back").onclick = function () { go("customers"); };
  const both = await Promise.all([
    api("customers?select=id,name,phone&id=eq." + encodeURIComponent(id)),
    api("repairs?select=repair_id,repair_type,status,amount,paid,created_at,due_date,priority&customer_id=eq." + encodeURIComponent(id) + "&order=created_at.desc&limit=500")
  ]);
  const v = $("#v"); if (!v) return;
  if (!both[0].ok || !both[1].ok) { v.innerHTML = ""; $("#err").textContent = "Could not load. " + ((both[0].ok ? both[1] : both[0]).message || "Try again."); return; }
  const c = (both[0].data || [])[0], reps = both[1].data || [];
  if (!c) { v.innerHTML = '<div class="card"><p>Customer not found.</p></div>'; return; }
  const real = reps.filter(function (r) { return r.status !== "Quoted"; });
  const spent = real.filter(function (r) { return r.paid; }).reduce(function (t, r) { return t + (Number(r.amount) || 0); }, 0);
  const owed = real.filter(function (r) { return !r.paid; }).reduce(function (t, r) { return t + (Number(r.amount) || 0); }, 0);
  v.innerHTML =
    '<div class="card"><div class="row"><span>Name</span><strong>' + esc(c.name || "-") + "</strong></div>" +
    '<div class="row"><span>Phone</span><strong>' + esc(c.phone || "-") + "</strong></div>" +
    '<div class="row"><span>Repairs</span><strong>' + real.length + (real.length > 1 ? " (repeat customer)" : "") + "</strong></div>" +
    '<div class="row"><span>Paid so far</span><strong>' + gbp(spent) + "</strong></div>" +
    '<div class="row"><span>Still owed</span><strong>' + gbp(owed) + "</strong></div></div>" +
    '<h3 style="margin:18px 0 8px">Repair history</h3><div id="reps"></div>';
  if (getRole() === "admin") {
    const del = document.createElement("button");
    del.className = "danger"; del.textContent = "Delete customer"; del.style.marginTop = "16px";
    del.onclick = function () { deleteCustomer(c, reps, del); };
    v.appendChild(del);
  }
  const box = $("#reps");
  if (!reps.length) { box.innerHTML = '<div class="card"><p>No repairs yet.</p></div>'; return; }
  reps.forEach(function (r) {
    const card = document.createElement("div");
    card.className = "card click" + (isOverdue(r) ? " overdue" : "");
    card.innerHTML = '<div class="head"><strong>' + esc(r.repair_id) + "</strong>" + statusBadge(r.status) + "</div>" +
      '<div class="row"><span>Repair</span><span>' + esc(r.repair_type || "-") + " " + flagBadges(r) + "</span></div>" +
      '<div class="row"><span>Amount</span><span>' + gbp(r.amount) + " " + paidBadge(r.paid) + "</span></div>" +
      '<div class="row"><span>Date</span><span>' + esc(fmtDate(r.created_at)) + "</span></div>";
    card.onclick = function () { go("find/" + encodeURIComponent(r.repair_id)); };
    box.appendChild(card);
  });
}

// Admin only: permanently removes the customer and all of their repairs.
// (The database also refuses anyone who is not the signed-in admin.)
async function deleteCustomer(c, reps, btn) {
  const unpaid = reps.filter(function (r) { return !r.paid && r.status !== "Quoted"; });
  const owed = unpaid.reduce(function (t, r) { return t + (Number(r.amount) || 0); }, 0);
  let msg = "Permanently delete " + (c.name || "this customer") + " (" + (c.phone || "no phone") + ")?\n\n" +
    "This also deletes their " + reps.length + " repair" + (reps.length === 1 ? "" : "s") + ". It cannot be undone.";
  if (unpaid.length) msg += "\n\nWARNING: " + unpaid.length + " unpaid repair" + (unpaid.length === 1 ? "" : "s") + " (" + gbp(owed) + ") will be lost.";
  if (!confirm(msg)) return;
  const typed = prompt("Type DELETE to confirm:");
  if (typed === null || typed.trim().toUpperCase() !== "DELETE") { $("#err").textContent = "Not deleted: confirmation did not match."; return; }
  btn.disabled = true; $("#err").textContent = "";
  const fail = function (m) { $("#err").textContent = m; btn.disabled = false; };
  // 1. their repairs, 2. the customer. Each step must really remove rows (the database answers 200 and [] when it refuses).
  if (reps.length) {
    const r1 = await api("repairs?customer_id=eq." + encodeURIComponent(c.id), { method: "DELETE" });
    if (!r1.ok) return fail("Could not delete their repairs. " + (r1.message || "Try again."));
    if ((r1.data || []).length < reps.length) return fail("Not deleted: the database only removed " + (r1.data || []).length + " of " + reps.length + " repairs. Are you signed in as admin, and has the latest SQL been run?");
  }
  const r2 = await api("customers?id=eq." + encodeURIComponent(c.id), { method: "DELETE" });
  if (!r2.ok) return fail("Could not delete the customer. " + (r2.message || "Try again."));
  if (!(r2.data || []).length) return fail("Not deleted: the database refused. Run the latest schema-simple.sql in Supabase (it adds the customer delete rule).");
  go("customers");
}
