// ------------------------------------------------------------------ helpers
const $ = function (s, r) { return (r || document).querySelector(s); };
const app = $("#app");

function esc(v) {
  if (v === null || v === undefined) return "";
  return String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function gbp(v) { const n = Number(v); return isFinite(n) ? "£" + n.toFixed(2) : "£0.00"; }
function fmtDate(iso) { if (!iso) return "-"; const d = new Date(iso); return isNaN(d.getTime()) ? "-" : d.toLocaleString(); }
function moneyValue(raw) { const n = Number(String(raw).replace(/[^\d.]/g, "")); return isFinite(n) ? Math.round(n * 100) / 100 : 0; }
function paidBadge(p) { return '<span class="badge ' + (p ? "" : "unpaid") + '">' + (p ? "Paid" : "Unpaid") + "</span>"; }
function dayKey(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

function todayStr() { return dayKey(new Date()); }
// A repair is overdue when its due date has passed and it is still being worked on.
function isOverdue(r) { return !!(r && r.due_date && r.due_date < todayStr() && ["Ready", "Collected", "Quoted"].indexOf(r.status) === -1); }
function fmtDay(d) { if (!d) return "-"; const x = new Date(d + "T00:00:00"); return isNaN(x.getTime()) ? "-" : x.toLocaleDateString(); }
function statusBadge(s) {
  const cls = s === "Collected" ? "done" : s === "Quoted" ? "quote" : (s === "Waiting for Parts" || s === "Awaiting Customer") ? "warn" : "";
  return '<span class="badge ' + cls + '">' + esc(s) + "</span>";
}
// "Urgent" / "Overdue" badges for a repair row.
function flagBadges(r) {
  return (r.priority === "Urgent" ? '<span class="badge urgent">Urgent</span> ' : "") + (isOverdue(r) ? '<span class="badge unpaid">Overdue</span> ' : "");
}

// Accepts a bare ID or a pasted link; scanners type the code and press Enter.
function repairIdFrom(input) {
  const s = String(input || "").trim();
  const m = s.match(/status\/([^?#&\s]+)/i);
  return (m ? decodeURIComponent(m[1]) : s).replace(/^#/, "").replace(/\s+/g, "").toUpperCase();
}
// A custom type is saved as "Other: Battery swap".
// typeBase -> "Other" (used to group in the dashboard); typeShort -> "Battery swap" (used on labels).
function typeBase(t) { return String(t || "Other").split(":")[0].trim() || "Other"; }
function typeShort(t) {
  const s = String(t || "");
  return /^Other:\s*\S/.test(s) ? s.replace(/^Other:\s*/, "") : s;
}
function makeRepairId(type) {
  return SHOP_PREFIX + "-" + (TYPE_CODES[type] || "OT") + String(Math.floor(Math.random() * 1000)).padStart(3, "0");
}


