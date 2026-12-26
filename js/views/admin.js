// -------------------------------------------------------------------- admin
function niceMax(v) {
  if (v <= 0) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 5 ? 5 : 10) * p;
}

// Simple one-series bar chart as inline SVG, sized to its container.
function barChart(el, labels, values, o) {
  o = o || {};
  const W = Math.max(240, el.clientWidth || 320), H = o.height || 200;
  const L = 44, R = 8, T = 10, B = 26;
  const top = Math.max.apply(null, values.concat([0]));
  const max = o.int ? Math.max(4, Math.ceil(top / 4) * 4) : niceMax(top);
  const iw = W - L - R, ih = H - T - B, slot = iw / Math.max(1, labels.length);
  const bw = Math.min(o.maxBar || 30, slot * 0.7);
  const fmt = o.fmt || function (v) { return String(v); };
  let s = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(o.label || "chart") + '">';
  for (let i = 0; i <= 4; i++) {
    const y = T + ih - (ih * i) / 4, v = (max * i) / 4;
    s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="#e8e8e8"/>' +
         '<text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="#666">' + esc(o.axis ? o.axis(v) : v) + "</text>";
  }
  labels.forEach(function (lb, i) {
    const h = (values[i] / max) * ih, x = L + slot * i + (slot - bw) / 2, y = T + ih - h;
    s += '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + Math.max(h, 0) + '" rx="3" fill="#27ae60"><title>' +
         esc(lb + ": " + fmt(values[i])) + "</title></rect>";
    if (!o.tick || (labels.length - 1 - i) % o.tick === 0) {
      s += '<text x="' + (x + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="#666">' + esc(o.short ? o.short(lb) : lb) + "</text>";
    }
  });
  el.innerHTML = s + "</svg>";
}

function viewAdmin() {
  app.innerHTML =
    '<div class="wrap wide"><h2>Dashboard</h2><div class="filters center" id="range"></div>' +
    '<div class="error" id="err" style="text-align:center"></div><div class="stats" id="stats"></div>' +
    '<div class="chartcard"><h3>Revenue per day</h3><div class="chart" id="c1"></div></div>' +
    '<div class="charts"><div class="chartcard"><h3>Repairs by type</h3><div class="chart" id="c2"></div></div>' +
    '<div class="chartcard"><h3>Open repairs by status</h3><div class="chart" id="c3"></div></div></div>' +
    '<div class="navrow" style="margin-top:20px"><button class="sec" id="n1">Shop</button><button class="sec" id="n2">Payments</button><button class="sec" id="n3">Repair queue</button><button class="sec" id="n4">Manage repairs</button><button class="sec" id="n5">Reports</button><button class="sec" id="n6">Customers</button></div></div>';
  $("#n1").onclick = function () { go("shop"); };
  $("#n2").onclick = function () { go("payments"); };
  $("#n3").onclick = function () { go("queue"); };
  $("#n4").onclick = function () { go("manage"); };
  $("#n5").onclick = function () { go("reports"); };
  $("#n6").onclick = function () { go("customers"); };

  let days = 30, data = null;
  function ranges() {
    const bar = $("#range"); bar.innerHTML = "";
    [7, 30, 90].forEach(function (n) {
      const b = document.createElement("button");
      b.className = days === n ? "on" : ""; b.textContent = n + " days";
      b.onclick = function () { days = n; ranges(); load(); };
      bar.appendChild(b);
    });
  }

  async function load() {
    $("#err").textContent = "";
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (days - 1));
    const iso = encodeURIComponent(start.toISOString());
    try {
      const r = await Promise.all([
        fetchAll("repairs?select=repair_id,repair_type,amount,paid,paid_at,created_at&status=neq.Quoted&or=(created_at.gte." + iso + ",paid_at.gte." + iso + ")"),
        fetchAll("repairs?select=repair_id,amount&paid=eq.false&status=neq.Quoted"),
        fetchAll("repairs?select=repair_id,status,due_date&status=not.in.(Collected,Quoted)")
      ]);
      data = { start: start, win: r[0], unpaid: r[1], open: r[2], days: days };
      draw();
    } catch (e) { if ($("#err")) $("#err").textContent = "Could not load the dashboard. " + e.message; }
  }

  function draw() {
    if (!data || !$("#c1")) return;
    const num = function (v) { return Number(v) || 0; };
    const startMs = data.start.getTime(), perDay = {}, labels = [];
    for (let i = 0; i < data.days; i++) { const d = new Date(data.start); d.setDate(d.getDate() + i); labels.push(dayKey(d)); perDay[dayKey(d)] = 0; }
    let revenue = 0, created = 0; const byType = {};
    data.win.forEach(function (r) {
      if (r.paid) {
        const w = new Date(r.paid_at || r.created_at);
        if (w.getTime() >= startMs) { perDay[dayKey(w)] += num(r.amount); revenue += num(r.amount); }
      }
      if (new Date(r.created_at).getTime() >= startMs) { created++; const t = typeBase(r.repair_type); byType[t] = (byType[t] || 0) + 1; }
    });
    const owed = data.unpaid.reduce(function (t, r) { return t + num(r.amount); }, 0);

    $("#stats").innerHTML = [
      ["Revenue", gbp(revenue), "last " + data.days + " days"], ["Outstanding", gbp(owed), data.unpaid.length + " unpaid"],
      ["New repairs", String(created), "last " + data.days + " days"], ["Open now", String(data.open.length), data.open.filter(isOverdue).length + " overdue"]
    ].map(function (t) { return '<div class="stat"><div class="l">' + esc(t[0]) + '</div><div class="v">' + esc(t[1]) + '</div><div class="s">' + esc(t[2]) + "</div></div>"; }).join("");

    barChart($("#c1"), labels, labels.map(function (k) { return Math.round(perDay[k] * 100) / 100; }), {
      label: "Revenue per day", height: 220, maxBar: 18, tick: data.days <= 14 ? 1 : data.days <= 30 ? 5 : 10,
      short: function (l) { return l.slice(5); }, axis: function (v) { return "£" + v; }, fmt: gbp
    });
    const types = REPAIR_TYPES.filter(function (t) { return byType[t]; }).concat(Object.keys(byType).filter(function (t) { return REPAIR_TYPES.indexOf(t) === -1; }));
    barChart($("#c2"), types, types.map(function (t) { return byType[t]; }), { label: "Repairs by type", int: true, fmt: function (v) { return v + (v === 1 ? " repair" : " repairs"); } });
    const st = ["Received", "In Progress", "Waiting for Parts", "Awaiting Customer", "Ready"];
    barChart($("#c3"), st, st.map(function (s) { return data.open.filter(function (r) { return r.status === s; }).length; }), { label: "Open repairs by status", int: true, maxBar: 40, short: function (l) { return l.replace("Waiting for Parts", "Parts").replace("Awaiting Customer", "Customer").replace("In Progress", "Working"); }, fmt: function (v) { return v + (v === 1 ? " repair" : " repairs"); } });
  }

  redraw = draw;
  ranges(); load();
}

