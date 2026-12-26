// --------------------------------------------------------------------- home
function viewHome() {
  app.innerHTML =
    '<div class="wrap"><h2>RepairTrack</h2><p class="muted" style="text-align:center">Who is using this device?</p>' +
    '<div class="big"><button data-r="shop">Shop</button>' +
    '<button class="sec" data-r="technician">Technician</button>' +
    '<button class="sec" data-r="admin">Admin</button></div>' +
    '<p class="muted" style="text-align:center">This device remembers your choice.</p></div>';
  app.querySelectorAll("[data-r]").forEach(function (b) {
    b.onclick = function () {
      const role = b.getAttribute("data-r");
      if (role === "admin") { go("login"); return; }     // admin must sign in first
      setRole(role); go(ROLE_HOME[role]);
    };
  });
}

function viewShop() {
  app.innerHTML =
    '<div class="wrap"><h2>What do you want to do?</h2><div class="big">' +
    '<button id="a1">+ Create Repair</button>' +
    '<button class="sec" id="a2">Finish Repair</button>' +
    '<button class="sec" id="a6">Find Repair (scan)</button>' +
    '<button class="sec" id="a7">Customers</button>' +
    '<button class="sec" id="a3">Payments</button>' +
    '<button class="sec" id="a4">Repair Queue</button>' +
    (getRole() === "admin" ? '<button class="sec" id="a5">Dashboard</button>' : "") +
    "</div></div>";
  $("#a1").onclick = function () { go("create"); };
  $("#a2").onclick = function () { go("finish"); };
  $("#a6").onclick = function () { go("find"); };
  $("#a7").onclick = function () { go("customers"); };
  $("#a3").onclick = function () { go("payments"); };
  $("#a4").onclick = function () { go("queue"); };
  if ($("#a5")) $("#a5").onclick = function () { go("admin"); };
}

