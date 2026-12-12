<?php
require __DIR__ . '/lib.php';
$err = handle_login('scanner', cfg()['scanner_pin']);
if (!is_role('scanner', 'admin')) { login_page('Scanner sign-in', 'Scanner PIN', $err); exit; }
header('Cache-Control: no-store');
page_head('Scanner');
?>
<body class="scan" data-csrf="<?= h($_SESSION['csrf']) ?>">
<main class="scanwrap">
  <header class="scantop">
    <h1>Scan a code</h1>
    <?php if (is_role('admin')): ?><a class="btn ghost" href="index.php">Admin</a><?php endif; ?>
  </header>

  <div class="viewer" id="viewer">
    <video id="video" playsinline muted autoplay></video>
    <div class="frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <div class="idle" id="idle">
      <p id="idleMsg">Camera is off.</p>
      <button id="start" type="button">Start camera</button>
    </div>
  </div>

  <div class="tools">
    <button id="torch" type="button" class="ghost" hidden>Light on</button>
    <button id="stop" type="button" class="ghost" hidden>Stop camera</button>
    <button id="mute" type="button" class="ghost" aria-pressed="false">Sound on</button>
  </div>
  <p id="hint" class="hint">Hold the phone steady, 15 to 30 cm from the code. Only codes made by this system can be read.</p>

  <section id="result" class="sheet" hidden aria-live="assertive">
    <p id="resStatus" class="status"></p>
    <p id="resLabel" class="bignum"></p>
    <p id="resCount" class="count" hidden></p>
    <p id="resNote" class="note"></p>
    <button id="again" type="button">Scan next</button>
  </section>
</main>
<script src="assets/jsQR.js"></script>
<script src="assets/scanner.js"></script>
</body></html>
