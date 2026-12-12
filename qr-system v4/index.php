<?php
require __DIR__ . '/lib.php';
$err = handle_login('admin', cfg()['admin_password']);
if (!is_role('admin')) { login_page('QR Admin', 'Admin password', $err); exit; }
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['logout']) && csrf_ok()) {
    session_destroy(); header('Location: index.php'); exit;
}
header('Cache-Control: no-store');
page_head('QR Admin');
?>
<body data-csrf="<?= h($_SESSION['csrf']) ?>" data-prefix="<?= h(cfg()['default_prefix']) ?>" data-max="<?= (int)cfg()['max_bulk'] ?>">
<main class="card wide">
  <header class="top">
    <h1>QR codes</h1>
    <a class="btn ghost" href="scanner.php">Open scanner</a>
    <form method="post"><input type="hidden" name="csrf" value="<?= h($_SESSION['csrf']) ?>"><button class="ghost" name="logout" value="1">Log out</button></form>
  </header>

  <section>
    <h2>Generate</h2>
    <form id="gen" class="row">
      <div><label for="prefix">Prefix</label><input id="prefix" type="text" maxlength="30" autocapitalize="off" spellcheck="false"></div>
      <div><label for="count">How many</label><input id="count" type="number" min="1" value="1" inputmode="numeric"></div>
      <button id="genBtn" type="submit">Generate codes</button>
    </form>
    <p class="hint">Numbers continue from the last one for each prefix: <code>qr-cd-1</code>, <code>qr-cd-2</code>, and so on.</p>
    <p id="genMsg" class="msg" role="status"></p>
    <div id="fresh" hidden>
      <div class="row between"><h3 id="freshTitle"></h3><button id="freshZip" type="button">Download all as ZIP</button></div>
      <div id="freshGrid" class="grid"></div>
    </div>
  </section>

  <section>
    <h2>All codes</h2>
    <div class="row">
      <div class="grow"><label for="q">Search</label><input id="q" type="search" placeholder="qr-cd-12" autocomplete="off"></div>
      <button id="zipSel" type="button" class="ghost" disabled>Download selected (ZIP)</button>
      <button id="resetSel" type="button" class="ghost" disabled>Reset scans for selected</button>
      <button id="zipAll" type="button" class="ghost">Download all results (ZIP)</button>
    </div>
    <p id="listMsg" class="msg" role="status"></p>
    <div class="scroll"><table id="tbl">
      <thead><tr><th><input type="checkbox" id="selAll" aria-label="Select all on this page"></th><th>Number</th><th>Created</th><th>Scans</th><th>Last scan</th><th>Status</th><th></th></tr></thead>
      <tbody></tbody>
    </table></div>
    <div class="row between pager">
      <button id="prev" type="button" class="ghost">Previous</button><span id="pageInfo"></span><button id="next" type="button" class="ghost">Next</button>
    </div>
  </section>

  <section>
    <h2>Recent scans</h2>
    <div class="scroll"><table id="scans"><thead><tr><th>Time</th><th>Number</th><th>Result</th><th></th></tr></thead><tbody></tbody></table></div>
  </section>
</main>
<script src="assets/qrcode.js"></script>
<script src="assets/jszip.min.js"></script>
<script src="assets/qrimage.js"></script>
<script src="assets/admin.js"></script>
</body></html>
