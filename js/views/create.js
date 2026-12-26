// ------------------------------------------------------------------- create
function viewCreate() {
  app.innerHTML =
    '<div class="wrap"><h2>New Repair</h2><div class="error" id="err"></div>' +
    '<label for="name">Customer Name</label><input id="name" placeholder="e.g. John Smith">' +
    '<label for="phone">Phone Number <span class="muted">(optional)</span></label><input id="phone" inputmode="tel" autocomplete="tel" placeholder="e.g. 07700 900123">' +
    '<p class="muted" id="hist" style="margin:-8px 0 14px"></p>' +
    '<label for="brand">Phone brand <span class="muted">(optional)</span></label>' +
    '<select id="brand"><option value="">Choose brand...</option>' + PHONE_BRANDS.map(function (b) { return '<option>' + esc(b) + "</option>"; }).join("") + "</select>" +
    '<label>Repair Type</label><div class="grid2" id="types"></div>' +
    '<div id="otherBox" style="display:none">' +
    '<label for="otherText">What is the repair? <span class="muted" id="otherCount"></span></label>' +
    '<input id="otherText" maxlength="' + OTHER_TYPE_MAX + '" placeholder="e.g. Battery replacement"></div>' +
    '<label for="amount">Amount (£)</label><input id="amount" inputmode="decimal" placeholder="e.g. 45">' +
    '<label class="check"><input type="checkbox" id="quote"><span>This is a quote only (customer has not approved yet)</span></label>' +
    '<label class="check" id="paidRow"><input type="checkbox" id="paid"><span>Customer has already paid in full</span></label>' +
    '<label class="check"><input type="checkbox" id="urgent"><span>Urgent</span></label>' +
    '<label for="due">Due date (optional)</label><input type="date" id="due">' +
    '<label for="notes">Notes (optional)</label><textarea id="notes" placeholder="Condition, deposit taken..."></textarea>' +
    '<button id="submit">Create Repair</button><button class="sec" id="cancel">Cancel</button></div>';

  let type = "";
  REPAIR_TYPES.forEach(function (t) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "type"; b.textContent = t;
    b.onclick = function () { pick(t); };
    $("#types").appendChild(b);
  });
  function pick(t) {
    type = t;
    $("#types").querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.textContent === t); });
    $("#otherBox").style.display = t === "Other" ? "" : "none";
    if (t === "Other") $("#otherText").focus();
  }
  function otherCount() { $("#otherCount").textContent = "(" + $("#otherText").value.length + "/" + OTHER_TYPE_MAX + ")"; }
  $("#otherText").addEventListener("input", otherCount);
  otherCount();
  const err = function (m) { $("#err").textContent = m || ""; };
  const busy = function (on) { const b = $("#submit"); b.disabled = on; b.textContent = on ? "Saving..." : "Create Repair"; };
  $("#cancel").onclick = function () { go("shop"); };
  $("#due").min = todayStr();
  // A quote is not paid yet.
  $("#quote").onchange = function () { $("#paid").disabled = this.checked; if (this.checked) $("#paid").checked = false; $("#paidRow").style.opacity = this.checked ? ".5" : ""; };

  // Returning customer: after the phone number is typed, show how many repairs they have had.
  $("#phone").addEventListener("blur", async function () {
    const phone = $("#phone").value.replace(/\D/g, ""), h = $("#hist");
    h.innerHTML = ""; if (phone.length < 5) return;
    const c = await api("customers?select=id,name&phone=eq." + encodeURIComponent(phone));
    if (!c.ok || !c.data || !c.data.length) return;
    const cu = c.data[0];
    const rr = await api("repairs?select=repair_id&status=neq.Quoted&customer_id=eq." + encodeURIComponent(cu.id));
    if (!rr.ok) return;
    h.innerHTML = "Returning customer: <strong>" + esc(cu.name || "") + "</strong>, " + (rr.data || []).length + " past repair" + ((rr.data || []).length === 1 ? "" : "s") +
      ' - <a class="link" href="#/customers/' + encodeURIComponent(cu.id) + '">view history</a>';
    if (!$("#name").value.trim() && cu.name) $("#name").value = cu.name;
  });

  $("#submit").onclick = async function () {
    err("");
    const name = $("#name").value.trim();
    const phone = $("#phone").value.replace(/\D/g, "");
    const amount = moneyValue($("#amount").value);
    const notes = $("#notes").value.trim();
    const brand = $("#brand").value;
    const quote = $("#quote").checked, paid = !quote && $("#paid").checked;
    const priority = $("#urgent").checked ? "Urgent" : "Normal", due = $("#due").value || null;

    if (!name) return err("Enter the customer name.");
    if (!type) return err("Pick a repair type.");

    // "Other" needs a short description; it is saved as "Other: <text>".
    let typeValue = type;
    if (type === "Other") {
      const text = $("#otherText").value.trim().replace(/\s+/g, " ").slice(0, OTHER_TYPE_MAX);
      if (!text) return err("Type what the repair is (max " + OTHER_TYPE_MAX + " characters).");
      typeValue = "Other: " + text;
    }

    if (!confirm((quote ? "Create QUOTE?" : "Create repair?") + "\n\nCustomer: " + name + "\nPhone: " + (phone || "-") + "\nType: " + typeValue + (brand ? "\nBrand: " + brand : "") +
      "\nAmount: " + gbp(amount) + (quote ? " (quote)" : paid ? " (paid)" : " (not paid yet)") +
      (priority === "Urgent" ? "\nURGENT" : "") + (due ? "\nDue: " + fmtDay(due) : ""))) return;

    busy(true);

    // 1. A free repair ID. (If the internet is down, any new ID is used and checked when it syncs.)
    let id = "", offline = false;
    const waiting = outbox().filter(function (x) { return x.kind === "create"; }).map(function (x) { return x.payload.repair_id; });
    for (let i = 0; i < 8 && !id; i++) {
      const cand = makeRepairId(type);
      if (waiting.indexOf(cand) !== -1) continue;
      const chk = await api("repairs?select=repair_id&repair_id=eq." + encodeURIComponent(cand), { noCache: true });
      if (chk.status === 0) { offline = true; id = cand; }
      else if (chk.ok && (!chk.data || !chk.data.length)) id = cand;
    }
    if (!id) { err("Could not generate a repair ID. Try again."); return busy(false); }

    // 2. Save (customer is found by phone or created).
    const payload = {
      name: name, phone: phone, repair_id: id, repair_type: typeValue, phone_brand: brand || null, amount: amount, notes: notes,
      status: quote ? "Quoted" : "Received", paid: paid, paid_at: paid ? new Date().toISOString() : null,
      priority: priority, due_date: due, created_at: new Date().toISOString()
    };
    if (!offline) {
      const saved = await saveRepair(payload);
      if (saved.status === 0) offline = true;
      else if (!saved.ok) { err("Could not save the repair. " + saved.message); return busy(false); }
    }
    if (offline) outboxAdd({ kind: "create", payload: payload });

    busy(false);
    const done = { name: name, phone: phone, type: typeValue, amount: amount, paid: paid, id: id, quote: quote, offline: offline, payload: payload };
    ["name", "phone", "amount", "notes", "otherText", "due"].forEach(function (f) { $("#" + f).value = ""; });
    $("#brand").value = ""; $("#paid").checked = false; $("#quote").checked = false; $("#paid").disabled = false; $("#paidRow").style.opacity = "";
    $("#urgent").checked = false; $("#hist").innerHTML = ""; pick(""); otherCount();

    showModal(quote ? "Quote saved" : "Repair saved",
      (offline ? '<p class="muted" style="text-align:center">No internet. Saved on this device, it will sync automatically.</p>' : "") +
      '<div class="row"><span>Repair ID</span><strong>' + esc(done.id) + "</strong></div>" +
      '<div class="row"><span>Customer</span><strong>' + esc(done.name) + "</strong></div>" +
      '<div class="row"><span>Type</span><strong>' + esc(done.type) + "</strong></div>" +
      (brand ? '<div class="row"><span>Brand</span><strong>' + esc(brand) + "</strong></div>" : "") +
      '<div class="row"><span>Amount</span><strong>' + gbp(done.amount) + "</strong></div>" +
      '<div class="row"><span>' + (quote ? "Status" : "Payment") + "</span>" + (quote ? statusBadge("Quoted") : paidBadge(done.paid)) + "</div>" +
      (priority === "Urgent" ? '<div class="row"><span>Priority</span><span class="badge urgent">Urgent</span></div>' : "") +
      (due ? '<div class="row"><span>Due</span><strong>' + esc(fmtDay(due)) + "</strong></div>" : "") +
      '<div style="margin-top:14px" id="lbl"></div><p class="code">' + esc(done.id) + "</p>",
      [{ label: "Print Label", keep: true, run: function () { printLabel(done.type, done.name, done.id); } },
       { label: "Print " + (quote ? "Quote" : paid ? "Receipt" : "Invoice"), keep: true, run: function () {
           printReceipt(Object.assign({}, payload, { customers: null }), { name: done.name, phone: done.phone }); } },
       { label: "Create Another Repair", run: function () { $("#name").focus(); } },
       { label: "Done", run: function () { go("shop"); } }]);
    drawLabel($("#lbl"), done.type, done.name, done.id);
  };
}
