<?php
require __DIR__ . '/../lib.php';
json_guard('admin');
$action = $_GET['action'] ?? '';
$pdo = db();

if ($_SERVER['REQUEST_METHOD'] === 'POST' && !csrf_ok()) json_out(['ok' => false, 'message' => 'Page expired. Reload.'], 403);

if ($action === 'generate') {
    $in = json_input();
    $prefix = strtolower(trim((string)($in['prefix'] ?? cfg()['default_prefix'])));
    if (!preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $prefix) || strlen($prefix) > 30)
        json_out(['ok' => false, 'message' => 'Prefix may use letters, numbers and single dashes (e.g. qr-cd).'], 422);
    $count = (int)($in['count'] ?? 1);
    $max = (int)cfg()['max_bulk'];
    if ($count < 1 || $count > $max) json_out(['ok' => false, 'message' => "Quantity must be between 1 and $max."], 422);

    $pdo->exec('BEGIN IMMEDIATE');           // lock so numbers never collide
    try {
        $q = $pdo->prepare('SELECT COALESCE(MAX(num),0) FROM codes WHERE prefix = ?');
        $q->execute([$prefix]);
        $n = (int)$q->fetchColumn();
        $ins = $pdo->prepare('INSERT INTO codes(prefix,num,label) VALUES(?,?,?)');
        $items = [];
        for ($i = 0; $i < $count; $i++) {
            $n++; $label = "$prefix-$n";
            $ins->execute([$prefix, $n, $label]);
            $items[] = ['id' => (int)$pdo->lastInsertId(), 'label' => $label, 'payload' => make_payload($label)];
        }
        $pdo->exec('COMMIT');
    } catch (Throwable $e) {
        $pdo->exec('ROLLBACK');
        json_out(['ok' => false, 'message' => 'Could not create codes.'], 500);
    }
    json_out(['ok' => true, 'items' => $items]);
}

if ($action === 'list') {
    $per  = max(1, min(1000, (int)($_GET['per'] ?? 25)));
    $page = max(1, (int)($_GET['page'] ?? 1));
    $term = trim((string)($_GET['q'] ?? ''));
    $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $term) . '%';
    $c = $pdo->prepare("SELECT COUNT(*) FROM codes WHERE label LIKE ? ESCAPE '\\'");
    $c->execute([$like]);
    $total = (int)$c->fetchColumn();
    $q = $pdo->prepare("
        SELECT c.id, c.label, c.revoked, c.created_at,
               (SELECT COUNT(*) FROM scans s WHERE s.code_id = c.id) AS scans,
               (SELECT MAX(scanned_at) FROM scans s WHERE s.code_id = c.id) AS last_scan
        FROM codes c WHERE c.label LIKE ? ESCAPE '\\'
        ORDER BY c.id DESC LIMIT ? OFFSET ?");
    $q->bindValue(1, $like); $q->bindValue(2, $per, PDO::PARAM_INT); $q->bindValue(3, ($page - 1) * $per, PDO::PARAM_INT);
    $q->execute();
    $items = $q->fetchAll();
    foreach ($items as &$it) { $it['payload'] = make_payload($it['label']); $it['revoked'] = (int)$it['revoked']; $it['scans'] = (int)$it['scans']; }
    json_out(['ok' => true, 'items' => $items, 'total' => $total, 'page' => $page, 'per' => $per]);
}

if ($action === 'revoke' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $in = json_input();
    $pdo->prepare('UPDATE codes SET revoked = ? WHERE id = ?')->execute([empty($in['revoked']) ? 0 : 1, (int)($in['id'] ?? 0)]);
    json_out(['ok' => true]);
}

if ($action === 'reset_scans' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $in = json_input();
    $ids = array_values(array_filter(array_map('intval', (array)($in['ids'] ?? []))));
    if (!$ids || count($ids) > 1000) json_out(['ok' => false, 'message' => 'Choose between 1 and 1000 codes.'], 422);
    $st = $pdo->prepare('DELETE FROM scans WHERE code_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')');
    $st->execute($ids);
    json_out(['ok' => true, 'deleted' => $st->rowCount()]);
}

if ($action === 'delete_scan' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $in = json_input();
    $st = $pdo->prepare('DELETE FROM scans WHERE id = ?');
    $st->execute([(int)($in['id'] ?? 0)]);
    json_out(['ok' => true, 'deleted' => $st->rowCount()]);
}

if ($action === 'scans') {
    $rows = $pdo->query("SELECT s.id, s.scanned_at, s.result, c.label FROM scans s LEFT JOIN codes c ON c.id = s.code_id ORDER BY s.id DESC LIMIT 15")->fetchAll();
    json_out(['ok' => true, 'items' => $rows]);
}

json_out(['ok' => false, 'message' => 'Unknown action'], 400);
