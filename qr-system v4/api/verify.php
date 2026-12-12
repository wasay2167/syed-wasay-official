<?php
require __DIR__ . '/../lib.php';
json_guard('scanner', 'admin');
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !csrf_ok()) json_out(['ok' => false, 'message' => 'Bad request. Reload the page.'], 403);

$in = json_input();
$label = parse_payload($in['payload'] ?? '');
if ($label === null) json_out(['ok' => false, 'status' => 'invalid', 'message' => 'Not a valid code. It was not issued by this system, or it was altered.']);

$pdo = db();
$q = $pdo->prepare('SELECT id, label, revoked FROM codes WHERE label = ?');
$q->execute([$label]);
$code = $q->fetch();
if (!$code) json_out(['ok' => false, 'status' => 'invalid', 'message' => 'This code is not in the database.']);

$s = $pdo->prepare('SELECT COUNT(*) AS n, MAX(scanned_at) AS last, MIN(scanned_at) AS first FROM scans WHERE code_id = ? AND result != ?');
$s->execute([$code['id'], 'REVOKED']);
$prev = $s->fetch();
$before = (int)$prev['n'];

$result = $code['revoked'] ? 'REVOKED' : ($before ? 'REPEAT' : 'OK');
$pdo->prepare('INSERT INTO scans(code_id,result,ip,ua) VALUES(?,?,?,?)')
    ->execute([$code['id'], $result, client_ip(), substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 200)]);

if ($code['revoked']) json_out(['ok' => false, 'status' => 'revoked', 'label' => $code['label'], 'message' => 'This code has been revoked.']);
json_out([
    'ok' => true,
    'status' => $before ? 'repeat' : 'first',
    'label' => $code['label'],
    'previous_scans' => $before,
    'total_scans' => $before + 1,       // including this scan
    'first_scan_at' => $prev['first'],  // UTC "YYYY-MM-DD HH:MM:SS"
    'last_scan_at' => $prev['last'],
]);
