<?php
function cfg() {
    static $c;
    if (!$c) {
        $c = require __DIR__ . '/config.php';
        if (file_exists(__DIR__ . '/config.local.php')) {
            $c = array_merge($c, require __DIR__ . '/config.local.php');
        }
    }
    return $c;
}

function db() {
    static $pdo;
    if ($pdo) return $pdo;
    $path = cfg()['db'];
    if (!is_dir(dirname($path))) @mkdir(dirname($path), 0775, true);
    $pdo = new PDO('sqlite:' . $path);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('PRAGMA busy_timeout = 5000');
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS codes(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            prefix TEXT NOT NULL,
            num INTEGER NOT NULL,
            label TEXT NOT NULL UNIQUE,
            revoked INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(prefix, num)
        );
        CREATE TABLE IF NOT EXISTS scans(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            code_id INTEGER REFERENCES codes(id) ON DELETE CASCADE,
            result TEXT NOT NULL,
            scanned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            ip TEXT, ua TEXT
        );
        CREATE INDEX IF NOT EXISTS scans_code ON scans(code_id);
        CREATE TABLE IF NOT EXISTS login_fails(ip TEXT NOT NULL, at INTEGER NOT NULL);
    ");
    $pdo->exec('PRAGMA foreign_keys = ON');
    return $pdo;
}
