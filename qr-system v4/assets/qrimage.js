// Draws a QR on a canvas with its number printed underneath, so the PNG shows e.g. "qr-cd-1".
window.QRImage = (function () {
  function canvas(label, payload, px) {
    px = px || 800;
    var qr = qrcode(0, 'Q');
    qr.addData(payload, 'Byte');
    qr.make();
    var n = qr.getModuleCount(), quiet = 4, total = n + quiet * 2;
    var mod = Math.max(2, Math.floor(px / total)), side = mod * total;
    var labelH = Math.round(side * 0.13);
    var c = document.createElement('canvas');
    c.width = side; c.height = side + labelH;
    var x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#000';
    for (var r = 0; r < n; r++)
      for (var k = 0; k < n; k++)
        if (qr.isDark(r, k)) x.fillRect((k + quiet) * mod, (r + quiet) * mod, mod, mod);
    var size = Math.round(labelH * 0.52);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000';
    do {
      x.font = '700 ' + size + 'px ui-monospace, Menlo, Consolas, monospace';
      size -= 2;
    } while (x.measureText(label).width > side * 0.9 && size > 10);
    x.fillText(label, side / 2, side + labelH * 0.42);
    return c;
  }
  function blob(c) {
    return new Promise(function (res) { c.toBlob(res, 'image/png'); });
  }
  function save(b, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  return { canvas: canvas, blob: blob, save: save };
})();
