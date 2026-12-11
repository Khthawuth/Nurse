<?php
/**
 * Nurse Portal - Uploads Gateway
 * Serves files directly from backend/uploads/ folder via Apache
 */

header('Access-Control-Allow-Origin: *');

$file = $_GET['file'] ?? '';
if (!$file && isset($_SERVER['PATH_INFO'])) {
    $file = ltrim($_SERVER['PATH_INFO'], '/');
}

$file = basename($file); // Prevent directory traversal
$localPath = __DIR__ . '/backend/uploads/' . $file;

if ($file && file_exists($localPath) && is_file($localPath)) {
    $ext = strtolower(pathinfo($localPath, PATHINFO_EXTENSION));
    $mimes = [
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'png' => 'image/png',
        'gif' => 'image/gif',
        'webp' => 'image/webp',
        'svg' => 'image/svg+xml',
        'pdf' => 'application/pdf',
        'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'doc' => 'application/msword'
    ];
    $contentType = $mimes[$ext] ?? 'application/octet-stream';
    header('Content-Type: ' . $contentType);
    header('Content-Length: ' . filesize($localPath));
    header('Cache-Control: public, max-age=86400');
    readfile($localPath);
    exit;
}

// Fallback: proxy to Node.js backend
$targetUrl = 'http://127.0.0.1:4000/uploads/' . urlencode($file);
$ch = curl_init($targetUrl);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
$data = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$contentType = curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
curl_close($ch);

if ($httpCode === 200 && $data !== false) {
    if ($contentType) header('Content-Type: ' . $contentType);
    echo $data;
} else {
    http_response_code(404);
    echo 'File Not Found';
}

