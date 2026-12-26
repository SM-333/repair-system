// ------------------------------------------------------------------ receipt
// Printable quote / invoice / receipt with the shop details and a warranty line.
// Quote = not approved yet, Invoice = not paid yet, Receipt = paid.
function docKind(r) { return r.status === "Quoted" ? "Quote" : r.paid ? "Receipt" : "Invoice"; }

function receiptHtml(r, c) {
  c = c || {};
  const kind = docKind(r);
  let bar = "";
  try {
    const cv = document.createElement("canvas");
    JsBarcode(cv, r.repair_id, { format: "CODE128", displayValue: false, margin: 0, height: 50, width: 2 });
    bar = '<img class="bc" src="' + cv.toDataURL("image/png") + '">';
  } catch (e) {}
  const line = function (a, b) { return "<tr><td>" + esc(a) + '</td><td class="r">' + b + "</td></tr>"; };
  return "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>" + esc(kind + " " + r.repair_id) + "</title><style>" +
    "@page{margin:14mm}body{font-family:Arial,Helvetica,sans-serif;color:#111;max-width:640px;margin:0 auto;padding:16px;font-size:14px}" +
    "h1{margin:0;font-size:22px}h2{margin:0;font-size:26px;letter-spacing:2px;text-align:right}" +
    ".top{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;border-bottom:2px solid #111;padding-bottom:12px;margin-bottom:14px}" +
    ".sm{color:#444;font-size:13px;line-height:1.5}table{width:100%;border-collapse:collapse;margin-bottom:14px}" +
    "td{padding:6px 0;border-bottom:1px solid #ddd;vertical-align:top}td.r{text-align:right;font-weight:bold}" +
    ".total td{border-top:2px solid #111;border-bottom:none;font-size:18px;padding-top:10px}" +
    ".stamp{display:inline-block;border:2px solid #27ae60;color:#27ae60;padding:2px 10px;font-weight:bold;border-radius:4px}" +
    ".stamp.due{border-color:#c0392b;color:#c0392b}.stamp.q{border-color:#8e44ad;color:#8e44ad}" +
    ".note{border:1px solid #bbb;border-radius:6px;padding:10px;font-size:12.5px;line-height:1.45;margin-top:14px}" +
    ".bc{height:44px;max-width:100%}.foot{text-align:center;color:#555;font-size:12px;margin-top:18px}" +
    "@media print{.noprint{display:none}}</style></head><body>" +
    '<div class="top"><div><h1>' + esc(SHOP.name) + '</h1><div class="sm">' + esc(SHOP.address) +
    (SHOP.phone ? "<br>Tel: " + esc(SHOP.phone) : "") + (SHOP.email ? "<br>" + esc(SHOP.email) : "") + "</div></div>" +
    "<div><h2>" + esc(kind.toUpperCase()) + '</h2><div class="sm" style="text-align:right">No. ' + esc(r.repair_id) + "<br>" + esc(new Date().toLocaleDateString()) + "</div></div></div>" +
    '<table><tr><td class="sm" style="width:50%"><strong>Customer</strong><br>' + esc(c.name || "-") + (c.phone ? "<br>" + esc(c.phone) : "") + "</td>" +
    '<td class="sm" style="text-align:right"><strong>Booked in</strong><br>' + esc(fmtDate(r.created_at)) +
    (r.due_date ? "<br><strong>Due</strong> " + esc(fmtDay(r.due_date)) : "") + "</td></tr></table>" +
    "<table>" + line("Repair", esc(typeShort(r.repair_type) || "-")) + line("Repair ID", esc(r.repair_id)) +
    (r.phone_brand ? line("Brand", esc(r.phone_brand)) : "") + (r.notes ? line("Notes", esc(r.notes)) : "") + '<tr class="total"><td>' + (r.paid ? "Total paid" : kind === "Quote" ? "Quoted price" : "Amount due") + '</td><td class="r">' + gbp(r.amount) + "</td></tr></table>" +
    (kind === "Receipt" ? '<span class="stamp">PAID' + (r.paid_at ? " " + esc(fmtDay(dayKey(new Date(r.paid_at)))) : "") + "</span>"
      : kind === "Invoice" ? '<span class="stamp due">PAYMENT DUE</span>' : '<span class="stamp q">NOT YET APPROVED</span>') +
    '<div style="margin-top:14px">' + bar + "</div>" +
    '<div class="note">' + (kind === "Quote" ? "<strong>Approval:</strong> " + esc(SHOP.quoteNote) + "<br><br>Customer signature: ______________________ &nbsp; Date: ____________"
      : "<strong>Warranty:</strong> " + esc(SHOP.warranty)) + "</div>" +
    '<p class="foot">Thank you for choosing ' + esc(SHOP.name) + ".</p>" +
    '<button class="noprint" onclick="window.print()" style="padding:10px 18px;font-size:15px">Print</button>' +
    "</body></html>";
}

function printReceipt(r, c) {
  const w = window.open("", "", "width=720,height=900");
  if (!w) { alert("Pop-up blocked. Allow pop-ups for this site to print."); return; }
  w.document.write(receiptHtml(r, c));
  w.document.close();
  setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 400);
}
