// -------------------------------------------------------------- admin login
function viewAdminLogin() {
  app.innerHTML =
    '<div class="wrap"><h2>Admin Sign In</h2><div class="error" id="err"></div>' +
    '<label for="au">Username</label><input id="au" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="admin">' +
    '<label for="ap">Password</label><input id="ap" type="password" autocomplete="current-password" placeholder="Password">' +
    '<button id="alogin">Sign in</button><button class="sec" id="acancel">Cancel</button></div>';

  const err = function (m) { $("#err").textContent = m || ""; };
  $("#acancel").onclick = function () { go(""); };
  $("#au").addEventListener("keydown", function (e) { if (e.key === "Enter") $("#ap").focus(); });
  $("#ap").addEventListener("keydown", function (e) { if (e.key === "Enter") submit(); });
  $("#alogin").onclick = submit;
  $("#au").focus();

  async function submit() {
    err("");
    const u = $("#au").value.trim(), p = $("#ap").value;
    if (!u || !p) return err("Enter your username and password.");
    const b = $("#alogin"); b.disabled = true; b.textContent = "Signing in...";
    const r = await adminSignIn(u, p);
    b.disabled = false; b.textContent = "Sign in";
    if (!r.ok) { err(r.error); $("#ap").value = ""; $("#ap").focus(); return; }
    go("admin");
  }
}
