// -------------------------------------------------------------------- modal
function showModal(title, bodyHtml, actions) {
  closeModal();
  const el = document.createElement("div");
  el.className = "backdrop"; el.id = "modal";
  el.innerHTML = '<div class="modal"><h3>' + esc(title) + "</h3>" + bodyHtml + '<div class="acts"></div></div>';
  const acts = $(".acts", el);
  actions.forEach(function (a, i) {
    const b = document.createElement("button");
    b.textContent = a.label;
    if (i > 0) b.className = "sec";
    b.onclick = function () { if (!a.keep) closeModal(); if (a.run) a.run(); };
    acts.appendChild(b);
  });
  document.body.appendChild(el);
  const first = $("button", acts); if (first) first.focus();
  return el;
}
function closeModal() { const m = $("#modal"); if (m) m.remove(); }

// ------------------------------------------------------------------- labels
// Label = 2.25in x 1in: "TYPE - NAME", Code128 barcode, repair ID. Drawn locally.
function labelCanvas(type, name, id) {
  const c = document.createElement("canvas");
  c.width = 675; c.height = 300;
  const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, 675, 300);
  x.fillStyle = "#000"; x.textAlign = "center";
  // Top line "TYPE - NAME"; shrinks the text a little if it is long, so nothing is cut off.
  const line = (typeShort(type) + " - " + name).toUpperCase().slice(0, 48);
  let size = 34;
  x.font = "bold " + size + "px Arial";
  while (x.measureText(line).width > 640 && size > 16) { size--; x.font = "bold " + size + "px Arial"; }
  x.fillText(line, 337, 48);
  const bc = document.createElement("canvas");
  JsBarcode(bc, id, { format: "CODE128", displayValue: false, margin: 0, height: 120, width: 3 });
  const w = Math.min(bc.width, 600);
  x.drawImage(bc, (675 - w) / 2, 66, w, 130);
  x.font = "bold 44px Arial";
  x.fillText(id, 337, 262);
  return c;
}
function drawLabel(holder, type, name, id) {
  holder.innerHTML = "";
  holder.appendChild(labelCanvas(type, name, id));
}
function printLabel(type, name, id) {
  const url = labelCanvas(type, name, id).toDataURL("image/png");
  const w = window.open("", "", "width=420,height=340");
  if (!w) { alert("Pop-up blocked. Allow pop-ups for this site to print the label."); return; }
  w.document.write(
    "<!DOCTYPE html><html><head><title>Label</title><style>@page{size:2.25in 1in;margin:0}" +
    "html,body{margin:0;padding:0}img{width:2.25in;height:1in;display:block}</style></head><body>" +
    '<img src="' + url + '" onload="setTimeout(function(){window.print()},150)"></body></html>'
  );
  w.document.close();
}

