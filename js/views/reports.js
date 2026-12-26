// ------------------------------------------------------------------ reports
// Admin only: revenue by month, busiest repair types, average repair time, repeat customers.
function fmtDuration(ms) {
  if (!isFinite(ms) || ms <= 0) return "-";
  const m = Math.round(ms / 60000);
  if (m < 60) return m + " min";
  const h = m / 60;
  if (h < 48) return (Math.round(h * 10) / 10) + " h";
  return (Math.round((h / 24) * 10) / 10) + " days";
}

function viewReports() {
  app.innerHTML =
    '<div class="wrap wide"><h2>Reports</h2><div class="error" id="err" style="text-align:center"></div>' +
    '<div class="stats" id="stats"></div>' +
    '<div class="chartcard"><h3>Revenue by month (last 12 months)</h3><div class="chart" id="c1"></div></div>' +
    '<div class="charts"><div class="chartcard"><h3>Busiest repair types</h3><div class="chart" id="c2"></div></div>' +
    '<div class="chartcard"><h3>Average repair time</h3><div id="t1"></div></div></div>' +
    '<div class="chartcard" style="margin-top:15px"><h3>Repeat customers</h3><div id="t2"><div class="loading">Loading...</div></div></div>' +
    '<div class="navrow" style="margin-top:20px"><button class="sec" id="n1">Back to dashboard</button></div></div>';
  $("#n1").onclick = function () { go("admin"); };
  let rows = null;

  async function load() {
    try {
      rows = await fetchAll("repairs?select=repair_id,customer_id,repair_type,amount,paid,paid_at,created_at,ready_at,status,customers(name,phone)&status=neq.Quoted");
      draw();
    } catch (e) { if ($("#err")) { $("#err").textContent = "Could not load the reports. " + e.message; $("#t2").innerHTML = ""; } }
  }

  function draw() {
    if (!rows || !$("#c1")) return;
    const num = function (v) { return Number(v) || 0; };

    // Revenue by month (paid repairs, by the month they were paid).
    const now = new Date(), months = [], rev = {};
    for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); months.push(k); rev[k] = 0; }
    let total12 = 0;
    rows.forEach(function (r) {
      if (!r.paid) return;
      const d = new Date(r.paid_at || r.created_at); const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
      if (k in rev) { rev[k] += num(r.amount); total12 += num(r.amount); }
    });
    barChart($("#c1"), months, months.map(function (k) { return Math.round(rev[k] * 100) / 100; }), {
      label: "Revenue by month", height: 220, maxBar: 28, axis: function (v) { return "£" + v; }, fmt: gbp,
      short: function (l) { return new Date(l + "-01T00:00:00").toLocaleString(undefined, { month: "short" }); }
    });

    // Busiest repair types.
    const byType = {};
    rows.forEach(function (r) { const t = typeBase(r.repair_type); byType[t] = (byType[t] || 0) + 1; });
    const types = Object.keys(byType).sort(function (a, b) { return byType[b] - byType[a]; });
    barChart($("#c2"), types, types.map(function (t) { return byType[t]; }), { label: "Busiest repair types", int: true, fmt: function (v) { return v + (v === 1 ? " repair" : " repairs"); } });

    // Average time from booked in to Ready.
    const times = {}, all = [];
    rows.forEach(function (r) {
      if (!r.ready_at) return;
      const ms = new Date(r.ready_at).getTime() - new Date(r.created_at).getTime();
      if (!(ms >= 0)) return;
      all.push(ms); const t = typeBase(r.repair_type); (times[t] = times[t] || []).push(ms);
    });
    const avg = function (a) { return a.reduce(function (s, x) { return s + x; }, 0) / a.length; };
    $("#t1").innerHTML = all.length
      ? '<table class="tbl"><tr><th>Type</th><th class="n">Repairs</th><th class="n">Average</th></tr>' +
        Object.keys(times).sort(function (a, b) { return times[b].length - times[a].length; }).map(function (t) {
          return "<tr><td>" + esc(t) + '</td><td class="n">' + times[t].length + '</td><td class="n">' + esc(fmtDuration(avg(times[t]))) + "</td></tr>";
        }).join("") +
        '<tr><td><strong>All</strong></td><td class="n"><strong>' + all.length + '</strong></td><td class="n"><strong>' + esc(fmtDuration(avg(all))) + "</strong></td></tr></table>" +
        '<p class="muted">Time from booking in to marked Ready.</p>'
      : '<p class="muted">No finished repairs yet.</p>';

    // Repeat customers (all time).
    const cust = {};
    rows.forEach(function (r) {
      const k = r.customer_id; if (k === null || k === undefined) return;
      const o = cust[k] || (cust[k] = { name: (r.customers || {}).name, phone: (r.customers || {}).phone, n: 0, spent: 0, last: "" });
      o.n++; if (r.paid) o.spent += num(r.amount); if (r.created_at > o.last) o.last = r.created_at;
    });
    const ids = Object.keys(cust), repeat = ids.filter(function (k) { return cust[k].n >= 2; }).sort(function (a, b) { return cust[b].n - cust[a].n || cust[b].spent - cust[a].spent; });
    $("#t2").innerHTML = repeat.length
      ? '<table class="tbl"><tr><th>Customer</th><th>Phone</th><th class="n">Repairs</th><th class="n">Spent</th></tr>' +
        repeat.slice(0, 20).map(function (k) {
          const o = cust[k];
          return '<tr><td><a class="link" href="#/customers/' + encodeURIComponent(k) + '">' + esc(o.name || "-") + "</a></td><td>" + esc(o.phone || "") + '</td><td class="n">' + o.n + '</td><td class="n">' + gbp(o.spent) + "</td></tr>";
        }).join("") + "</table>"
      : '<p class="muted">No repeat customers yet.</p>';

    $("#stats").innerHTML = [
      ["Revenue", gbp(total12), "last 12 months"], ["Repairs", String(rows.length), "all time"],
      ["Customers", String(ids.length), "all time"], ["Repeat", ids.length ? Math.round(repeat.length / ids.length * 100) + "%" : "0%", repeat.length + " came back"]
    ].map(function (t) { return '<div class="stat"><div class="l">' + esc(t[0]) + '</div><div class="v">' + esc(t[1]) + '</div><div class="s">' + esc(t[2]) + "</div></div>"; }).join("");
  }
  redraw = draw;
  load();
}
