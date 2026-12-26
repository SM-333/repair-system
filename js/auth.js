// -------------------------------------------------------------- admin sign-in
// Shop and Technician need no login. Admin signs in with a username and password
// that SUPABASE checks (Authentication -> Users). The login token is kept in
// sessionStorage, so closing the tab signs the admin out.
const ADMIN_KEYS = ["rt_admin_token", "rt_admin_refresh"];

function adminToken() { try { return sessionStorage.getItem("rt_admin_token") || ""; } catch (e) { return ""; } }
function adminSession() { return !!adminToken(); }
function adminSignOut() {
  try { ADMIN_KEYS.forEach(function (k) { sessionStorage.removeItem(k); }); } catch (e) {}
  setRole("");
}

async function authCall(grant, body) {
  const res = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=" + grant, {
    method: "POST", headers: { "Content-Type": "application/json", "apikey": SUPABASE_KEY }, body: JSON.stringify(body)
  });
  let data = {};
  try { data = await res.json(); } catch (e) {}
  return { ok: res.ok, data: data || {} };
}

function saveAdminSession(d) {
  try {
    sessionStorage.setItem("rt_admin_token", d.access_token);
    sessionStorage.setItem("rt_admin_refresh", d.refresh_token || "");
  } catch (e) {}
}

async function adminSignIn(username, password) {
  const typed = String(username || "").trim().toLowerCase();
  const acct = ADMIN_ACCOUNTS.find(function (a) { return a.username.toLowerCase() === typed || a.email.toLowerCase() === typed; });
  // Same message for a wrong username and a wrong password.
  if (!acct) return { ok: false, error: "Wrong username or password." };

  let r;
  try { r = await authCall("password", { email: acct.email, password: password }); }
  catch (e) { return { ok: false, error: "No connection. Check the internet and try again." }; }

  if (!r.ok || !r.data.access_token) {
    const m = r.data.msg || r.data.message || r.data.error_description || "";
    return { ok: false, error: /invalid login/i.test(m) ? "Wrong username or password."
      : /not confirmed/i.test(m) ? "This account is not activated yet. Confirm it in Supabase."
      : (m || "Sign in failed.") };
  }
  saveAdminSession(r.data);
  setRole("admin");
  return { ok: true };
}

async function refreshAdmin() {
  let rt = "";
  try { rt = sessionStorage.getItem("rt_admin_refresh") || ""; } catch (e) {}
  if (!rt) return false;
  try {
    const r = await authCall("refresh_token", { refresh_token: rt });
    if (!r.ok || !r.data.access_token) return false;
    saveAdminSession(r.data);
    return true;
  } catch (e) { return false; }
}
