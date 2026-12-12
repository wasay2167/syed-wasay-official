# QR System (PHP + SQLite + vanilla JS)

Creates numbered QR codes (`qr-cd-1`, `qr-cd-2`, ...) in bulk, downloadable as PNG (single or ZIP).
Each QR holds a signed code, not a URL. A phone's normal camera shows meaningless text; only the in-app
scanner (`scanner.php`) can verify it on your server and show the number.

## What it does
- **Admin** (`index.php`): generate 1 to 500 codes at a time, search, download PNG or ZIP, revoke/restore, see recent scans.
- **Scanner** (`scanner.php`): opens the phone camera, reads the code, shows the number (e.g. `qr-cd-1`).
  - Green: valid, first scan. Amber: valid but scanned before (possible copy). Red: forged, unknown or revoked.
- Every PNG has the number printed under the QR.

## Install on Namecheap shared hosting
1. Upload everything to a folder in `public_html` (File Manager, FTP or cPanel Git).
2. cPanel > Select PHP Version: use PHP 7.4 or newer and make sure `pdo_sqlite` is ticked.
3. Make sure HTTPS is on (AutoSSL). Phone cameras only work on https pages.
4. Copy `config.local.example.php` to `config.local.php` and set your admin password and scanner PIN.
5. Open `/index.php` to sign in. The database and a private signing key are created automatically in `data/`.

## GitHub
GitHub Pages cannot run PHP. Use GitHub only to store the code and deploy to Namecheap.
`config.local.php`, the database and the signing key are git-ignored, so passwords never reach GitHub.

## Back up
Copy `data/app.sqlite` AND `data/secret.key`. If the key is lost, every printed QR stops verifying.

## How "non-copyable" works (and its limit)
Nothing can stop someone photographing a QR. What this does instead: codes cannot be forged (server-side
signature), cannot be read by other apps, and a copy is flagged the moment the same code is scanned twice.
Use **Revoke** to kill a code that has leaked.
