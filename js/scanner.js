// ------------------------------------------------------------------ scanner
// Camera barcode scanner for the repair labels (Code128), built on the ZXing library
// in vendor/zxing.min.js. Works in Safari on iPhone, iPad and Mac, but browsers only
// allow the camera when the site is opened over https (your Netlify address) or on
// localhost - not from a file on disk or plain http.
let scanStop = null;
const CAM_BTN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-4px;margin-right:8px"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>Camera scan';

function closeScanner() {
  if (scanStop) { scanStop(); scanStop = null; }
  const el = $("#scanner"); if (el) el.remove();
}

function beep() {
  try {
    const C = window.AudioContext || window.webkitAudioContext; const a = new C();
    const o = a.createOscillator(); o.frequency.value = 880; o.connect(a.destination); o.start();
    setTimeout(function () { o.stop(); a.close(); }, 120);
  } catch (e) {}
}

function cameraHelp(e) {
  const n = e && e.name;
  if (n === "NotAllowedError" || n === "SecurityError") return "Camera access is blocked. On iPhone: Settings > Safari > Camera > Allow (or the aA menu > Website Settings > Camera).";
  if (n === "NotFoundError" || n === "OverconstrainedError") return "No camera was found on this device.";
  return "The camera could not start. " + ((e && e.message) || "");
}

// Opens the camera, calls onCode(repairId) once with the first barcode read.
function openScanner(onCode) {
  closeScanner();
  const el = document.createElement("div");
  el.className = "backdrop"; el.id = "scanner";
  el.innerHTML = '<div class="modal"><h3>Scan barcode</h3><div class="scanframe"><video playsinline muted autoplay></video><div class="scanline"></div></div>' +
    '<p class="muted" id="scanMsg" style="text-align:center">Hold the label barcode in front of the camera.</p>' +
    '<div class="acts"><button class="sec" id="scanCancel">Cancel</button></div></div>';
  document.body.appendChild(el);
  $("#scanCancel", el).onclick = closeScanner;
  const msg = $("#scanMsg", el), video = $("video", el);

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof ZXing === "undefined") {
    msg.textContent = window.isSecureContext
      ? "This browser cannot use the camera here."
      : "The camera only works when the site is opened over https (your Netlify address), not from a file or plain http. You can still type the Repair ID.";
    return;
  }

  const hints = new Map();
  hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.CODE_128]);
  hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
  let done = false, stream = null, timer = null;
  scanStop = function () {
    done = true; clearTimeout(timer);
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    try { video.srcObject = null; } catch (e) {}
  };

  // We run our own read loop (rather than the library's) so frames are only read once the
  // camera is really delivering pictures - on iPhone the first frames can arrive late.
  (async function () {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }
      });
    } catch (e) { msg.textContent = cameraHelp(e); return; }
    if (done) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }   // cancelled while the permission box was open
    video.srcObject = stream;
    try { await video.play(); } catch (e) {}
    const reader = new ZXing.MultiFormatReader(); reader.setHints(hints);
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
    (function tick() {
      if (done) return;
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
        ctx.drawImage(video, 0, 0);
        try {
          const bmp = new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(canvas)));
          const code = repairIdFrom(reader.decode(bmp).getText());
          if (code) { closeScanner(); beep(); onCode(code); return; }
        } catch (e) { /* nothing readable in this frame */ }
      }
      timer = setTimeout(tick, 150);
    })();
  })();
}
