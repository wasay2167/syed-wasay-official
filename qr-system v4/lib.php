<?php
require __DIR__ . '/db.php';

session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
    'secure'   => !empty($_SERVER['HTTPS']),
]);
session_start();
if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));

function h($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function is_role(...$roles) { return in_array($_SESSION['role'] ?? null, $roles, true); }

/* ---------- signing ---------- */
function secret_key() {
    static $k;
    if ($k) return $k;
    $k = (string)(cfg()['secret'] ?? '');
    if ($k === '' || $k === 'CHANGE_ME_TO_A_LONG_RANDOM_STRING') {
        $f = dirname(cfg()['db']) . '/secret.key';
        if (!is_file($f)) {
            db(); // makes sure data/ exists
            file_put_contents($f, bin2hex(random_bytes(32)), LOCK_EX);
            @chmod($f, 0600);
        }
        $k = trim((string)file_get_contents($f));
    }
    return $k;
}
function b64u($s) { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function b64d($s) { return base64_decode(strtr($s, '-_', '+/'), true); }
function sign_label($label) { return substr(hash_hmac('sha256', 'QC1|' . $label, secret_key()), 0, 20); }

// The QR text is meaningless without this server: normal scanners only see an opaque string.
function make_payload($label) { return 'QC1:' . b64u($label) . '.' . sign_label($label); }
function parse_payload($p) {
    if (!preg_match('/^QC1:([A-Za-z0-9_-]{1,120})\.([a-f0-9]{20})$/', trim((string)$p), $m)) return null;
    $label = b64d($m[1]);
    if ($label === false || $label === '') return null;
    return hash_equals(sign_label($label), $m[2]) ? $label : null;
}

/* ---------- http helpers ---------- */
function json_out($data, $status = 200) {
    http_response_code($status);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    echo json_encode($data);
    exit;
}
function json_guard(...$roles) {
    if (!is_role(...$roles)) json_out(['ok' => false, 'message' => 'Session expired. Sign in again.'], 401);
}
function csrf_ok() {
    $t = $_SERVER['HTTP_X_CSRF'] ?? ($_POST['csrf'] ?? '');
    return hash_equals($_SESSION['csrf'], (string)$t);
}
function json_input() {
    $in = json_decode(file_get_contents('php://input'), true);
    return is_array($in) ? $in : [];
}
function client_ip() { return $_SERVER['REMOTE_ADDR'] ?? ''; }

/* ---------- login ---------- */
function password_matches($stored, $given) {
    $stored = (string)$stored; $given = (string)$given;
    if (strncmp($stored, '$2y$', 4) === 0 || strncmp($stored, '$argon', 6) === 0) return password_verify($given, $stored);
    return hash_equals($stored, $given);
}
// Handles a login POST. Returns an error string or null.
function handle_login($role, $secret) {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !isset($_POST['login'])) return null;
    if (!csrf_ok()) return 'Page expired. Reload and try again.';
    $pdo = db(); $ip = client_ip();
    $pdo->prepare('DELETE FROM login_fails WHERE at < ?')->execute([time() - 900]);
    $q = $pdo->prepare('SELECT COUNT(*) FROM login_fails WHERE ip = ?'); $q->execute([$ip]);
    if ((int)$q->fetchColumn() >= 8) return 'Too many attempts. Wait 15 minutes.';
    if (password_matches($secret, $_POST['secret'] ?? '')) {
        $pdo->prepare('DELETE FROM login_fails WHERE ip = ?')->execute([$ip]);
        session_regenerate_id(true);
        $_SESSION['role'] = $role;
        header('Location: ' . basename($_SERVER['SCRIPT_NAME']));
        exit;
    }
    $pdo->prepare('INSERT INTO login_fails(ip, at) VALUES(?,?)')->execute([$ip, time()]);
    usleep(600000);
    return 'Wrong password.';
}

function page_head($title, $extra = '') { ?>
<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<title><?= h($title) ?></title><link rel="stylesheet" href="assets/style.css"><?= $extra ?>
</head>
<?php }

function login_page($title, $label, $err) { page_head($title); ?>
<body><main class="card narrow">
<h1><?= h($title) ?></h1>
<?php if ($err): ?><p class="err" role="alert"><?= h($err) ?></p><?php endif; ?>
<form method="post">
  <input type="hidden" name="csrf" value="<?= h($_SESSION['csrf']) ?>">
  <label for="secret"><?= h($label) ?></label>
  <input id="secret" type="password" name="secret" autocomplete="current-password" required autofocus>
  <button name="login" value="1">Sign in</button>
</form></main></body></html>
<?php }
