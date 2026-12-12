<?php
// Defaults only. Put real secrets in config.local.php (git-ignored) so they never reach GitHub.
return [
    // Leave empty to auto-generate a private key in data/secret.key on first run.
    'secret'         => '',
    'admin_password' => 'wasay2167',
    'scanner_pin'    => '21678',
    'default_prefix' => 'qr-cd',     // labels look like qr-cd-1, qr-cd-2 ...
    'max_bulk'       => 500,         // max codes created in one request
    'db'             => __DIR__ . '/data/app.sqlite',
];
