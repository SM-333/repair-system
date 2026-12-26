// ------------------------------------------------------------- role + router
const ROLE_HOME = { shop: "shop", technician: "queue", admin: "admin" };
const ROUTES = {
  "":         { view: viewHome,     roles: null },
  shop:       { view: viewShop,     roles: ["shop", "admin"], title: "Shop" },
  create:     { view: viewCreate,   roles: ["shop", "admin"], title: "New Repair", back: "shop" },
  finish:     { view: viewFinish,   roles: ["shop", "admin"], title: "Finish Repair", back: "shop" },
  find:       { view: viewLookup,   roles: ["shop", "admin"], title: "Find Repair", back: "shop" },
  scan:       { view: viewLookup,   roles: ["technician", "shop", "admin"], title: "Scan Repair", back: "queue" },
  customers:  { view: viewCustomers, roles: ["shop", "admin"], title: "Customers", back: "shop" },
  reports:    { view: viewReports,  roles: ["admin"], title: "Reports", back: "admin" },
  payments:   { view: viewPayments, roles: ["shop", "admin"], title: "Payments", back: "shop" },
  queue:      { view: viewQueue,    roles: ["shop", "technician", "admin"], title: "Repair Queue" },
  admin:      { view: viewAdmin,    roles: ["admin"], title: "Dashboard" },
  manage:     { view: viewManage,   roles: ["admin"], title: "Manage Repairs", back: "admin" },
  login:      { view: viewAdminLogin, roles: "public" },
  status:     { view: viewStatus,   roles: "public" }
};

function getRole() { try { return localStorage.getItem("rt_role") || ""; } catch (e) { return ""; } }
function setRole(r) { try { if (r) localStorage.setItem("rt_role", r); else localStorage.removeItem("rt_role"); } catch (e) {} }
function go(h) { if (location.hash === "#/" + h) route(); else location.hash = "#/" + h; }

let timer = null, redraw = null;

function route() {
  if (timer) { clearInterval(timer); timer = null; }
  redraw = null;
  closeModal();

  const parts = location.hash.replace(/^#\/?/, "").split("/");
  const name = parts[0] || "";
  const r = ROUTES[name];
  let role = getRole();
  // An admin role with no login token (new tab, expired) is not an admin.
  if (role === "admin" && !adminSession()) { setRole(""); role = ""; }

  if (!r) return go("");
  if (r.roles === "public") { plainBar(name === "status" && SHOP.name !== "Your Shop Name" ? SHOP.name : "RepairTrack"); return r.view(parts[1] || ""); }
  if (name === "") {
    if (role) return go(ROLE_HOME[role]);
    plainBar(); return r.view();
  }
  if (!role) return go("");
  if (r.roles.indexOf(role) === -1) return go(ROLE_HOME[role]);

  renderBar(r, role, name);
  r.view(parts[1] || "");
}

// Bottom tab bar for each role (icons are simple outlines, see ICONS).
const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  pound: '<path d="M17 7a4 4 0 0 0-8 1v4H7m2 0v4c0 1.5-.7 2.6-2 3.5h11M9 12h6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6"/><circle cx="17" cy="9" r="2.5"/><path d="M17.5 14c2.4.3 4 2.2 4 5"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 9v6M12 9v6M16 9v6"/>',
  chart: '<path d="M4 20V11M10 20V4M16 20v-6M2 20h20"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'
};
const TABS = {
  shop: [["shop", "Home", "home"], ["create", "New", "plus"], ["finish", "Finish", "check"], ["find", "Find", "search"], ["payments", "Payments", "pound"], ["customers", "Customers", "users"]],
  technician: [["queue", "Queue", "list"], ["scan", "Scan", "scan"]],
  admin: [["admin", "Dashboard", "grid"], ["reports", "Reports", "chart"], ["find", "Find", "search"], ["customers", "Customers", "users"], ["manage", "Manage", "trash"]]
};
const LOGO = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M4 5v14M8 5v14M12 5v14M16 5v9M20 5v14" /></svg>';

// Top bar: name on the left, sync time and who is using the device on the right.
function renderBar(r, role, name) {
  $("#bar").innerHTML =
    '<div class="topbar"><span class="brand">' + LOGO + "RepairTrack</span><span class=\"who\"><span id=\"syncstat\"></span>" +
    '<button id="tbSwitch" title="Switch user"><span class="role">' + esc(role) + "</span></button></span></div>";
  $("#tbSwitch").onclick = function () { adminSignOut(); go(""); };   // also signs the admin out
  updateSyncStat();
  const tabs = TABS[role] || [];
  $("#tabbar").innerHTML = tabs.map(function (t) {
    return '<a href="#/' + t[0] + '" class="' + (t[0] === name ? "on" : "") + '"><svg viewBox="0 0 24 24">' + ICONS[t[2]] + "</svg><span>" + t[1] + "</span></a>";
  }).join("");
  document.body.classList.add("hastabs");
}
// Header with only the name (role picker, admin login, customer status page).
function plainBar(title) {
  $("#bar").innerHTML = '<div class="topbar"><span class="brand">' + LOGO + esc(title || "RepairTrack") + "</span></div>";
  $("#tabbar").innerHTML = ""; document.body.classList.remove("hastabs");
}

window.addEventListener("hashchange", route);
window.addEventListener("resize", function () { if (redraw) redraw(); });


// Start: offline support, then show the page for the current address.
initOffline();
route();
