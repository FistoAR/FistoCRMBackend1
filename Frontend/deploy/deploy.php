<?php
/**
 * Deploy script for fisto_crm.
 * Upload this file once to your server's `fisto_crm` directory.
 * Set DEPLOY_TOKEN below to match your local DEPLOY_TOKEN env variable.
 */
header('Content-Type: application/json');

$SECRET_TOKEN = 'fisto_crm_9f3a7c2e8b1d4a609e5c3f8a1b7d2e4c9a0f5b3d8e1c6a4b';
$providedToken = $_SERVER['HTTP_X_DEPLOY_TOKEN'] ?? ($_POST['token'] ?? '');

if (!$SECRET_TOKEN || !hash_equals($SECRET_TOKEN, $providedToken)) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}

if (!isset($_FILES['bundle']) || $_FILES['bundle']['error'] !== UPLOAD_ERR_OK) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'No valid bundle zip uploaded']);
    exit;
}

$targetDir = __DIR__;
$selfName = basename(__FILE__);

function clearDirectory($dir, $keepFile) {
    $items = scandir($dir);
    foreach ($items as $item) {
        if ($item === '.' || $item === '..' || $item === $keepFile) {
            continue;
        }
        $path = $dir . DIRECTORY_SEPARATOR . $item;
        if (is_dir($path)) {
            clearDirectory($path, '');
            @rmdir($path);
        } else {
            @unlink($path);
        }
    }
}

// 1. Delete everything in fisto_crm except deploy.php
clearDirectory($targetDir, $selfName);

// 2. Extract uploaded dist.zip (normalize Windows backslashes to forward slashes)
$zipPath = $_FILES['bundle']['tmp_name'];
$zip = new ZipArchive();
if ($zip->open($zipPath) !== true) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Failed to open uploaded zip']);
    exit;
}

for ($i = 0; $i < $zip->numFiles; $i++) {
    $entryName = str_replace('\\', '/', $zip->getNameIndex($i));
    $entryName = ltrim($entryName, '/');
    if ($entryName === '' || str_contains($entryName, '../')) {
        continue;
    }
    $destPath = $targetDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $entryName);
    if (substr($entryName, -1) === '/') {
        if (!is_dir($destPath)) {
            mkdir($destPath, 0755, true);
        }
        continue;
    }
    $parentDir = dirname($destPath);
    if (!is_dir($parentDir)) {
        mkdir($parentDir, 0755, true);
    }
    $stream = $zip->getStream($zip->getNameIndex($i));
    if ($stream !== false) {
        $out = fopen($destPath, 'wb');
        if ($out !== false) {
            stream_copy_to_stream($stream, $out);
            fclose($out);
        }
        fclose($stream);
    }
}
$zip->close();

// 3. Write .htaccess
$htaccess = <<<HTACCESS
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /

  # Allow direct access to existing files and folders
  RewriteCond %{REQUEST_FILENAME} -f [OR]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^ - [L]

  # Redirect all other requests to index.html
  RewriteRule . /fisto_crm/index.html [L]
</IfModule>

HTACCESS;

if (file_put_contents($targetDir . DIRECTORY_SEPARATOR . '.htaccess', $htaccess) === false) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Extracted, but failed to write .htaccess']);
    exit;
}

echo json_encode(['success' => true, 'message' => 'Deployed dist and .htaccess to fisto_crm successfully']);

