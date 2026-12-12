(function () {
  var $ = function (s) { return document.querySelector(s); };
  var CSRF = document.body.dataset.csrf;
  var video = $('#video'), idle = $('#idle'), result = $('#result');
  var work = document.createElement('canvas');
  var wctx = work.getContext('2d', { willReadFrequently: true });
  var stream = null, track = null, running = false, paused = false, detector = null, torchOn = false;
  var lastRaw = '', lastAt = 0, lastTick = 0;

  function fmt(s) { return s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleString() : ''; }
  function setIdle(msg, showStart) { $('#idleMsg').textContent = msg; $('#start').hidden = !showStart; idle.hidden = false; }

  async function start() {
    if (!window.isSecureContext) { setIdle('The camera only works on a secure (https) page.', false); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setIdle('This browser cannot open the camera. Try Chrome or Safari.', false); return; }
    setIdle('Starting camera…', false);
    try {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      } catch (e) {
        if (e && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
        else throw e;
      }
      video.srcObject = stream;
      await video.play();
      track = stream.getVideoTracks()[0];
      try { await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) { /* not supported */ }
      var caps = {}; try { caps = track.getCapabilities ? track.getCapabilities() : {}; } catch (e) { caps = {}; }
      $('#torch').hidden = !caps.torch; $('#stop').hidden = false;
      if ('BarcodeDetector' in window) { try { detector = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { detector = null; } }
      idle.hidden = true; running = true; paused = false;
      requestAnimationFrame(loop);
    } catch (e) {
      var msg = 'Could not start the camera.';
      if (e && e.name === 'NotAllowedError') msg = 'Camera permission was denied. Allow camera access in the browser settings, then tap Start camera.';
      else if (e && e.name === 'NotFoundError') msg = 'No camera was found on this device.';
      else if (e && e.name === 'NotReadableError') msg = 'The camera is in use by another app. Close it and try again.';
      setIdle(msg, true);
    }
  }

  function stop() {
    running = false;
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null; track = null; video.srcObject = null; torchOn = false;
    $('#torch').hidden = true; $('#stop').hidden = true; $('#torch').textContent = 'Light on';
    setIdle('Camera is off.', true);
  }

  function readJsQR() {
    var vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh) return null;
    var k = Math.min(1, 960 / Math.max(vw, vh));
    var w = Math.round(vw * k), h = Math.round(vh * k);
    if (work.width !== w || work.height !== h) { work.width = w; work.height = h; }
    wctx.drawImage(video, 0, 0, w, h);
    var img = wctx.getImageData(0, 0, w, h);
    var r = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
    return r ? r.data : null;
  }

  async function loop(ts) {
    if (!running) return;
    if (!paused && ts - lastTick > 70 && video.readyState >= 2) {
      lastTick = ts;
      var raw = null;
      try {
        if (detector) { var f = await detector.detect(video); if (f.length) raw = f[0].rawValue; }
        if (!raw) raw = readJsQR();
      } catch (e) { raw = null; }
      if (raw) handle(raw);
    }
    requestAnimationFrame(loop);
  }

  /* ---------- sound (generated in the browser, no audio files) ---------- */
  var audio = null, soundOn = true;
  try { soundOn = localStorage.getItem('qr_sound') !== 'off'; } catch (e) { /* storage blocked */ }
  function unlock() {
    try {
      if (!audio) { var AC = window.AudioContext || window.webkitAudioContext; if (AC) audio = new AC(); }
      if (audio && audio.state === 'suspended') audio.resume();
    } catch (e) { /* no audio support */ }
  }
  function tone(freq, at, dur, type, vol) {
    var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + dur + 0.03);
  }
  function sound(kind) {
    unlock();
    if (!audio || !soundOn) return;
    if (kind === 'good') { tone(880, 0, 0.12, 'sine', 0.3); tone(1320, 0.12, 0.18, 'sine', 0.3); }
    else if (kind === 'repeat') { for (var i = 0; i < 4; i++) { tone(1000, i * 0.32, 0.15, 'square', 0.3); tone(640, i * 0.32 + 0.16, 0.15, 'square', 0.3); } }
    else { tone(180, 0, 0.35, 'sawtooth', 0.3); tone(130, 0.4, 0.4, 'sawtooth', 0.3); }
  }
  function buzz(kind) {
    if (!navigator.vibrate) return;
    navigator.vibrate(kind === 'good' ? 80 : kind === 'repeat' ? [250, 100, 250, 100, 250, 100, 450] : [70, 50, 70]);
  }
  function syncMute() { $('#mute').textContent = soundOn ? 'Sound on' : 'Sound off'; $('#mute').setAttribute('aria-pressed', String(!soundOn)); }

  /* ---------- result sheet ---------- */
  // kind: good | repeat | bad | wait
  function show(kind, status, label, note, count) {
    result.hidden = false; result.className = 'sheet ' + kind;
    document.body.classList.toggle('alarm', kind === 'repeat');
    $('#resStatus').textContent = status; $('#resLabel').textContent = label || ''; $('#resNote').textContent = note || '';
    var c = $('#resCount');
    if (count) { c.hidden = false; c.textContent = count; } else { c.hidden = true; c.textContent = ''; }
    $('#again').textContent = kind === 'repeat' ? 'Understood, scan next' : 'Scan next';
    $('#again').focus();
    if (kind !== 'wait') { sound(kind); buzz(kind); }
  }

  async function handle(raw) {
    var now = Date.now();
    if (raw === lastRaw && now - lastAt < 3000) return;
    lastRaw = raw; lastAt = now;
    paused = true;
    if (raw.indexOf('QC1:') !== 0) { show('bad', 'Not recognised', '', 'This QR code was not made by this system.'); return; }
    show('wait', 'Checking…', '', '');
    try {
      var res = await fetch('api/verify.php', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-CSRF': CSRF },
        body: JSON.stringify({ payload: raw })
      });
      var d = await res.json();
      if (d.ok && d.status === 'first') {
        show('good', 'Valid. First scan', d.label, 'This code has not been used before.', 'Scanned 1 time');
      } else if (d.ok) {
        var n = d.total_scans;
        show('repeat', 'Warning: scanned before', d.label,
          'Reminder: this code was already used ' + d.previous_scans + (d.previous_scans === 1 ? ' time' : ' times') +
          '. First scan: ' + fmt(d.first_scan_at) + '. Last scan: ' + fmt(d.last_scan_at) + '. Check that it is not a copy.',
          'Scan #' + n + ' · ' + n + ' times in total');
      } else {
        show('bad', d.status === 'revoked' ? 'Revoked' : 'Not valid', d.label || '', d.message || 'Rejected.');
      }
    } catch (e) { show('bad', 'No connection', '', 'Could not reach the server. Check the internet and scan again.'); }
  }

  $('#start').onclick = function () { unlock(); start(); };
  $('#mute').onclick = function () { soundOn = !soundOn; try { localStorage.setItem('qr_sound', soundOn ? 'on' : 'off'); } catch (e) { /* ignore */ } syncMute(); if (soundOn) { unlock(); sound('good'); } };
  document.addEventListener('pointerdown', unlock);
  syncMute();
  $('#stop').onclick = stop;
  $('#again').onclick = function () { document.body.classList.remove('alarm'); result.hidden = true; lastAt = Date.now(); paused = false; }; // same code is ignored for 3s so it is not re-read at once
  $('#torch').onclick = async function () {
    try { torchOn = !torchOn; await track.applyConstraints({ advanced: [{ torch: torchOn }] }); $('#torch').textContent = torchOn ? 'Light off' : 'Light on'; }
    catch (e) { torchOn = false; }
  };
  var resume = false;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { resume = running; if (running) stop(); }
    else if (resume) { resume = false; start(); }
  });
  setIdle('Tap to start the camera.', true);
})();
