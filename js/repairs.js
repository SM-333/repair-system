// ------------------------------------------------------------- save repair
// Finds (or creates) the customer by phone, then saves the repair.
// Used when creating a repair and when a repair made offline is synced.
async function saveRepair(p) {
  const g = { noCache: true, noQueue: true };
  // Without a phone number there is nothing to match on, so each such repair gets its own customer record.
  const found = p.phone ? await api("customers?select=id,name&phone=eq." + encodeURIComponent(p.phone), g) : { ok: true, data: [] };
  if (!found.ok) return found;
  let customerId;
  if (found.data && found.data.length) {
    customerId = found.data[0].id;
    if (found.data[0].name !== p.name) await api("customers?id=eq." + encodeURIComponent(customerId), { method: "PATCH", body: { name: p.name }, noQueue: true });
  } else {
    const c = await api("customers", { method: "POST", body: { name: p.name, phone: p.phone || null } });
    if (!c.ok) return c;
    customerId = c.data[0].id;
  }
  const body = {
    repair_id: p.repair_id, customer_id: customerId, status: p.status || "Received", amount: p.amount, notes: p.notes,
    repair_type: p.repair_type, phone_brand: p.phone_brand || null, paid: !!p.paid, paid_at: p.paid ? (p.paid_at || new Date().toISOString()) : null,
    priority: p.priority || "Normal", due_date: p.due_date || null
  };
  if (p.created_at) body.created_at = p.created_at;
  return api("repairs", { method: "POST", body: body });
}

// Status change used by the technician page, the lookup page and the finish page.
function statusBody(from, to) {
  const now = new Date().toISOString(), b = { status: to };
  if (to === "Ready") b.ready_at = now;
  if (to === "Collected") b.collected_at = now;
  if (from === "Ready" && (to === "In Progress" || to === "Received")) b.ready_at = null;
  if (from === "Quoted" && to === "Received") b.approved_at = now;
  return b;
}
function patchRepair(id, body) { return api("repairs?repair_id=eq." + encodeURIComponent(id), { method: "PATCH", body: body }); }
