// ---------------------------------------------------------------------- api
async function api(path, o, retried) {
  o = o || {};
  // Signed-in admin: send the login token. Everyone else: the public key.
  const headers = { "Content-Type": "application/json", "apikey": SUPABASE_KEY, "Authorization": "Bearer " + (adminToken() || SUPABASE_KEY) };
  if (o.body || o.method === "DELETE") headers["Prefer"] = "return=representation";
  try {
    const res = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
      method: o.method || "GET", headers: headers, body: o.body ? JSON.stringify(o.body) : undefined
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    // Admin login expired: refresh it once and retry; if that fails, sign out.
    if (res.status === 401 && adminSession() && !retried) {
      if (await refreshAdmin()) return api(path, o, true);
      adminSignOut(); go("");
    }
    if (res.ok) netUp();
    // Remember good answers so the app can still show them when the internet drops.
    if (res.ok && (o.method || "GET") === "GET") cachePut(path, data);
    return { ok: res.ok, status: res.status, data: data, message: data && typeof data === "object" ? (data.message || "") : "" };
  } catch (e) {
    return offlineFallback(path, o);
  }
}
// The API returns at most 1000 rows per request, so page through.
async function fetchAll(path, order) {
  let all = [];
  for (let off = 0; ; off += 1000) {
    const r = await api(path + "&order=" + (order || "created_at.asc,repair_id.asc") + "&limit=1000&offset=" + off);
    if (!r.ok) throw new Error(r.message || "request failed");
    const rows = r.data || [];
    all = all.concat(rows);
    if (rows.length < 1000) return all;
  }
}

