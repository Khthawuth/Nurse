<?php
/**
 * Nurse Portal - High Performance PHP API Gateway & Standalone Fallback
 * Proxies /Nurse/api/... requests to Node.js Backend (http://127.0.0.1:4000/api/...)
 * Automatically falls back to native PHP + SQLite if Node.js server is offline
 * Fully supports Multipart Form-Data (file uploads, images, multiple files, JSON, PUT/POST)
 */

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(200);
    exit;
}

$route = isset($_GET['route']) ? $_GET['route'] : '';
if (!$route && isset($_SERVER['PATH_INFO'])) {
    $route = ltrim($_SERVER['PATH_INFO'], '/');
}

$backendBase = 'http://127.0.0.1:4000/api';
$targetUrl = $backendBase . ($route ? '/' . ltrim($route, '/') : '');

// Forward Query String if present
$queryString = $_SERVER['QUERY_STRING'] ?? '';
if ($queryString) {
    parse_str($queryString, $params);
    unset($params['route']);
    $cleanQuery = http_build_query($params);
    if ($cleanQuery) {
        $targetUrl .= '?' . $cleanQuery;
    }
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

/**
 * Reconstructs a multipart/form-data payload with boundaries for cURL
 */
function buildMultipartBody(array $post, array $files, &$contentTypeHeader) {
    $boundary = '---------------------------NurseGateway' . bin2hex(random_bytes(16));
    $contentTypeHeader = 'Content-Type: multipart/form-data; boundary=' . $boundary;
    $body = '';

    // 1. Forward regular POST fields
    foreach ($post as $key => $value) {
        if (is_array($value)) {
            foreach ($value as $subVal) {
                $body .= "--{$boundary}\r\n";
                $body .= "Content-Disposition: form-data; name=\"{$key}[]\"\r\n\r\n";
                $body .= $subVal . "\r\n";
            }
        } else {
            $body .= "--{$boundary}\r\n";
            $body .= "Content-Disposition: form-data; name=\"{$key}\"\r\n\r\n";
            $body .= $value . "\r\n";
        }
    }

    // 2. Forward uploaded files
    foreach ($files as $field => $fileInfo) {
        if (isset($fileInfo['name']) && is_array($fileInfo['name'])) {
            $count = count($fileInfo['name']);
            for ($i = 0; $i < $count; $i++) {
                if ($fileInfo['error'][$i] === UPLOAD_ERR_OK && is_uploaded_file($fileInfo['tmp_name'][$i])) {
                    $origName = basename($fileInfo['name'][$i]);
                    $mime = !empty($fileInfo['type'][$i]) ? $fileInfo['type'][$i] : 'application/octet-stream';
                    $content = file_get_contents($fileInfo['tmp_name'][$i]);

                    $body .= "--{$boundary}\r\n";
                    $body .= "Content-Disposition: form-data; name=\"{$field}\"; filename=\"{$origName}\"\r\n";
                    $body .= "Content-Type: {$mime}\r\n\r\n";
                    $body .= $content . "\r\n";
                }
            }
        } elseif (isset($fileInfo['tmp_name'])) {
            if ($fileInfo['error'] === UPLOAD_ERR_OK && is_uploaded_file($fileInfo['tmp_name'])) {
                $origName = basename($fileInfo['name']);
                $mime = !empty($fileInfo['type']) ? $fileInfo['type'] : 'application/octet-stream';
                $content = file_get_contents($fileInfo['tmp_name']);

                $body .= "--{$boundary}\r\n";
                $body .= "Content-Disposition: form-data; name=\"{$field}\"; filename=\"{$origName}\"\r\n";
                $body .= "Content-Type: {$mime}\r\n\r\n";
                $body .= $content . "\r\n";
            }
        }
    }

    $body .= "--{$boundary}--\r\n";
    return $body;
}

$multipartContentType = null;
$bodyToSend = null;

if (!empty($_FILES)) {
    $bodyToSend = buildMultipartBody($_POST, $_FILES, $multipartContentType);
} else {
    $rawInput = file_get_contents('php://input');
    if ($rawInput !== false && strlen($rawInput) > 0) {
        $bodyToSend = $rawInput;
    } elseif (!empty($_POST)) {
        $bodyToSend = http_build_query($_POST);
    }
}

// Build forwarded headers
$headers = [];
$incomingContentType = $_SERVER['CONTENT_TYPE'] ?? '';
$hasContentType = false;
$hasAuth = false;

if (function_exists('getallheaders')) {
    foreach (getallheaders() as $name => $value) {
        $lowerName = strtolower($name);
        if (in_array($lowerName, ['host', 'content-length'])) continue;
        if ($multipartContentType && $lowerName === 'content-type') continue;
        if ($lowerName === 'content-type') $hasContentType = true;
        if ($lowerName === 'authorization') $hasAuth = true;
        $headers[] = "$name: $value";
    }
}

if ($multipartContentType) {
    $headers[] = $multipartContentType;
    $hasContentType = true;
} elseif (!$hasContentType && !empty($incomingContentType)) {
    $headers[] = "Content-Type: " . $incomingContentType;
    $hasContentType = true;
}

if (!$hasAuth && !empty($_SERVER['HTTP_AUTHORIZATION'])) {
    $headers[] = "Authorization: " . $_SERVER['HTTP_AUTHORIZATION'];
}

$ch = curl_init();
curl_setopt($ch, CURLOPT_URL, $targetUrl);
curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 3);
curl_setopt($ch, CURLOPT_TIMEOUT, 30);
curl_setopt($ch, CURLOPT_HEADER, true);

if ($bodyToSend !== null) {
    curl_setopt($ch, CURLOPT_POSTFIELDS, $bodyToSend);
}

if (!empty($headers)) {
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
}

$response = curl_exec($ch);

// หากเชื่อมต่อไปยัง Node.js สำเร็จ ให้ส่งผลลัพธ์กลับตามปกติ
if ($response !== false) {
    $headerSize = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    $resHeaders = substr($response, 0, $headerSize);
    $resBody = substr($response, $headerSize);

    http_response_code($httpCode);

    foreach (explode("\r\n", $resHeaders) as $headerLine) {
        if (stripos($headerLine, 'Content-Type:') === 0) {
            header($headerLine);
            break;
        }
    }

    echo $resBody;
    exit;
}

// ========================================================
// Standalone PHP Fallback (ทำงานอัตโนมัติหากไม่ได้เปิด Node.js)
// ========================================================
$curlErr = curl_error($ch);
curl_close($ch);

$uploadsDir = __DIR__ . '/backend/uploads';
if (!is_dir($uploadsDir)) {
    @mkdir($uploadsDir, 0777, true);
}

$dbPath = __DIR__ . '/backend/nursing.db';

// 1. อัปโหลดรูปกิจกรรม (Upload Activity Images)
if ($route === 'upload-activity-images') {
    header('Content-Type: application/json; charset=utf-8');
    $savedUrls = [];

    foreach ($_FILES as $fInfo) {
        if (isset($fInfo['name']) && is_array($fInfo['name'])) {
            $cnt = count($fInfo['name']);
            for ($i = 0; $i < $cnt; $i++) {
                if ($fInfo['error'][$i] === UPLOAD_ERR_OK && is_uploaded_file($fInfo['tmp_name'][$i])) {
                    $ext = pathinfo($fInfo['name'][$i], PATHINFO_EXTENSION);
                    $newFn = round(microtime(true) * 1000) . '-' . mt_rand(100000000, 999999999) . '.' . ($ext ?: 'jpg');
                    if (move_uploaded_file($fInfo['tmp_name'][$i], $uploadsDir . '/' . $newFn)) {
                        $savedUrls[] = '/uploads/' . $newFn;
                    }
                }
            }
        } elseif (isset($fInfo['tmp_name'])) {
            if ($fInfo['error'] === UPLOAD_ERR_OK && is_uploaded_file($fInfo['tmp_name'])) {
                $ext = pathinfo($fInfo['name'], PATHINFO_EXTENSION);
                $newFn = round(microtime(true) * 1000) . '-' . mt_rand(100000000, 999999999) . '.' . ($ext ?: 'jpg');
                if (move_uploaded_file($fInfo['tmp_name'], $uploadsDir . '/' . $newFn)) {
                    $savedUrls[] = '/uploads/' . $newFn;
                }
            }
        }
    }

    if (!empty($savedUrls)) {
        echo json_encode(['message' => 'อัปโหลดรูปภาพสำเร็จ', 'urls' => $savedUrls], JSON_UNESCAPED_UNICODE);
    } else {
        http_response_code(400);
        echo json_encode(['error' => 'ไม่พบไฟล์รูปภาพที่อัปโหลด'], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

// 2. อัปโหลดสไลด์ PDF (Upload Presentation PDF)
if ($route === 'upload-presentation-pdf') {
    header('Content-Type: application/json; charset=utf-8');
    $pdfUrl = '';
    $origName = '';

    foreach ($_FILES as $fInfo) {
        if (isset($fInfo['tmp_name']) && is_uploaded_file($fInfo['tmp_name']) && $fInfo['error'] === UPLOAD_ERR_OK) {
            $origName = basename($fInfo['name']);
            $ext = pathinfo($fInfo['name'], PATHINFO_EXTENSION);
            $newFn = round(microtime(true) * 1000) . '-' . mt_rand(100000000, 999999999) . '.' . ($ext ?: 'pdf');
            if (move_uploaded_file($fInfo['tmp_name'], $uploadsDir . '/' . $newFn)) {
                $pdfUrl = '/uploads/' . $newFn;
                break;
            }
        }
    }

    if ($pdfUrl) {
        echo json_encode(['message' => 'อัปโหลดสไลด์ PDF สำเร็จ', 'url' => $pdfUrl, 'originalname' => $origName], JSON_UNESCAPED_UNICODE);
    } else {
        http_response_code(400);
        echo json_encode(['error' => 'ไม่พบไฟล์ PDF ที่อัปโหลด'], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

// 3. อัปโหลดรูปประจำตัวหัวหน้า (Upload Avatar)
if ($route === 'upload-avatar') {
    header('Content-Type: application/json; charset=utf-8');
    $avatarUrl = '';

    foreach ($_FILES as $fInfo) {
        if (isset($fInfo['tmp_name']) && is_uploaded_file($fInfo['tmp_name']) && $fInfo['error'] === UPLOAD_ERR_OK) {
            $ext = pathinfo($fInfo['name'], PATHINFO_EXTENSION);
            $newFn = round(microtime(true) * 1000) . '-' . mt_rand(100000000, 999999999) . '.' . ($ext ?: 'jpg');
            if (move_uploaded_file($fInfo['tmp_name'], $uploadsDir . '/' . $newFn)) {
                $avatarUrl = '/uploads/' . $newFn;
                break;
            }
        }
    }

    if ($avatarUrl) {
        echo json_encode(['message' => 'อัปโหลดรูปสำเร็จ', 'url' => $avatarUrl], JSON_UNESCAPED_UNICODE);
    } else {
        http_response_code(400);
        echo json_encode(['error' => 'ไม่พบไฟล์รูปภาพ'], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

// 4. บันทึกและดึงข้อมูลกลุ่มงานผ่าน SQLite ตรงๆ
if (file_exists($dbPath)) {
    try {
        $pdo = new PDO('sqlite:' . $dbPath);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

        $pdo->exec("
            CREATE TABLE IF NOT EXISTS daily_visitors (
                visit_date TEXT PRIMARY KEY,
                unique_visitors INTEGER DEFAULT 0,
                total_hits INTEGER DEFAULT 0
            )
        ");
        $pdo->exec("
            CREATE TABLE IF NOT EXISTS visitor_sessions (
                visit_date TEXT NOT NULL,
                visitor_id TEXT NOT NULL,
                created_at TEXT NOT NULL,
                PRIMARY KEY (visit_date, visitor_id)
            )
        ");

        $getVisitorStats = function() use ($pdo) {
            $tz = new DateTimeZone('Asia/Bangkok');
            $todayStr = (new DateTime('now', $tz))->format('Y-m-d');
            $monthPrefix = substr($todayStr, 0, 7) . '%';
            $stmt = $pdo->prepare("
                SELECT
                    COALESCE(SUM(unique_visitors), 0) AS total_visitors,
                    COALESCE(SUM(total_hits), 0) AS total_hits,
                    COALESCE(SUM(CASE WHEN visit_date = ? THEN unique_visitors ELSE 0 END), 0) AS today_visitors,
                    COALESCE(SUM(CASE WHEN visit_date LIKE ? THEN unique_visitors ELSE 0 END), 0) AS month_visitors
                FROM daily_visitors
            ");
            $stmt->execute([$todayStr, $monthPrefix]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            return [
                'total_visitors' => (int)($row['total_visitors'] ?? 0),
                'today_visitors' => (int)($row['today_visitors'] ?? 0),
                'month_visitors' => (int)($row['month_visitors'] ?? 0),
                'total_hits' => (int)($row['total_hits'] ?? 0)
            ];
        };

        // สถิติผู้เข้าชมเว็บไซต์ (GET visitors/stats)
        if ($route === 'visitors/stats' && $method === 'GET') {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode($getVisitorStats(), JSON_UNESCAPED_UNICODE);
            exit;
        }

        // บันทึกและดึงสถิติผู้เข้าชมเว็บไซต์ (POST visitors/hit)
        if ($route === 'visitors/hit' && $method === 'POST') {
            header('Content-Type: application/json; charset=utf-8');
            $tz = new DateTimeZone('Asia/Bangkok');
            $todayStr = (new DateTime('now', $tz))->format('Y-m-d');
            $input = json_decode($rawInput, true);
            $rawVisitorId = isset($input['visitor_id']) ? trim((string)$input['visitor_id']) : '';
            $fallbackIp = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
            $visitorId = $rawVisitorId !== '' ? substr($rawVisitorId, 0, 80) : ('ip_' . $fallbackIp);
            $nowStr = gmdate('c');

            $pdo->prepare('INSERT OR IGNORE INTO daily_visitors (visit_date, unique_visitors, total_hits) VALUES (?, 0, 0)')
                ->execute([$todayStr]);

            $insSess = $pdo->prepare('INSERT OR IGNORE INTO visitor_sessions (visit_date, visitor_id, created_at) VALUES (?, ?, ?)');
            $insSess->execute([$todayStr, $visitorId, $nowStr]);
            $isNewToday = $insSess->rowCount() > 0 ? 1 : 0;

            $pdo->prepare('UPDATE daily_visitors SET unique_visitors = unique_visitors + ?, total_hits = total_hits + 1 WHERE visit_date = ?')
                ->execute([$isNewToday, $todayStr]);

            echo json_encode($getVisitorStats(), JSON_UNESCAPED_UNICODE);
            exit;
        }

        // นับยอดเข้าชมข่าวสาร/กิจกรรมแต่ละรายการ (POST posts/:id/view)
        if (preg_match('#^posts/(\d+)/view$#', $route, $m) && $method === 'POST') {
            header('Content-Type: application/json; charset=utf-8');
            $postId = (int)$m[1];
            $upPost = $pdo->prepare('UPDATE posts SET views = COALESCE(views, 0) + 1 WHERE id = ?');
            $upPost->execute([$postId]);
            if ($upPost->rowCount() === 0) {
                http_response_code(404);
                echo json_encode(['error' => 'ไม่พบข้อมูล'], JSON_UNESCAPED_UNICODE);
                exit;
            }
            $selPost = $pdo->prepare('SELECT id, COALESCE(views, 0) AS views FROM posts WHERE id = ?');
            $selPost->execute([$postId]);
            $postRow = $selPost->fetch(PDO::FETCH_ASSOC);
            echo json_encode([
                'id' => (int)$postRow['id'],
                'views' => (int)$postRow['views']
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }

        // ดึงข้อมูล 16 กลุ่มงาน
        if ($route === 'units' && $method === 'GET') {
            header('Content-Type: application/json; charset=utf-8');
            $stmt = $pdo->query('SELECT * FROM units ORDER BY id ASC');
            $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
            $result = array_map(function($r) {
                $r['rnCount'] = (int)($r['rn_count'] ?? 0);
                $r['tnCount'] = (int)($r['tn_count'] ?? 0);
                $r['pnCount'] = (int)($r['pn_count'] ?? 0);
                $r['clusterLabel'] = $r['cluster_label'] ?? '';
                $r['websiteUrl'] = $r['website_url'] ?? '';
                $r['detailUrl'] = $r['detail_url'] ?? '';
                $r['canvaUrl'] = $r['canva_url'] ?? '';
                $r['canvaPdf'] = $r['canva_pdf'] ?? '';
                $r['activities'] = json_decode($r['activities'] ?? '[]', true) ?: [];
                $r['team'] = json_decode($r['team'] ?? '[]', true) ?: [];
                $r['duties'] = json_decode($r['duties'] ?? '[]', true) ?: [];
                return $r;
            }, $rows);
            echo json_encode($result, JSON_UNESCAPED_UNICODE);
            exit;
        }

        // แก้ไขข้อมูลกลุ่มงาน (PUT units/:id)
        if (preg_match('#^units/(\d+)$#', $route, $m) && $method === 'PUT') {
            header('Content-Type: application/json; charset=utf-8');
            $unitId = (int)$m[1];

            $input = json_decode($rawInput, true);
            if (!$input && !empty($_POST)) {
                $input = $_POST;
            }

            if (!$input) {
                http_response_code(400);
                echo json_encode(['error' => 'ข้อมูลที่ส่งมาไม่ถูกต้อง'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $stmtCur = $pdo->prepare('SELECT * FROM units WHERE id = ?');
            $stmtCur->execute([$unitId]);
            $current = $stmtCur->fetch(PDO::FETCH_ASSOC);

            if (!$current) {
                http_response_code(404);
                echo json_encode(['error' => 'ไม่พบข้อมูลกลุ่มงาน'], JSON_UNESCAPED_UNICODE);
                exit;
            }

            $name = $input['name'] ?? $current['name'];
            $leader = $input['leader'] ?? $current['leader'];
            $leaderPos = $input['leader_pos'] ?? ($input['leaderPos'] ?? $current['leader_pos']);
            $avatar = $input['avatar'] ?? $current['avatar'];
            $phone = $input['phone'] ?? $current['phone'];
            $location = $input['location'] ?? $current['location'];
            $hours = $input['hours'] ?? $current['hours'];
            $rnCount = isset($input['rn_count']) ? (int)$input['rn_count'] : (isset($input['rnCount']) ? (int)$input['rnCount'] : (int)$current['rn_count']);
            $tnCount = isset($input['tn_count']) ? (int)$input['tn_count'] : (isset($input['tnCount']) ? (int)$input['tnCount'] : (int)$current['tn_count']);
            $pnCount = isset($input['pn_count']) ? (int)$input['pn_count'] : (isset($input['pnCount']) ? (int)$input['pnCount'] : (int)$current['pn_count']);
            $desc = $input['desc'] ?? $current['desc'];
            $services = $input['services'] ?? ($current['services'] ?? '');
            $canvaUrl = $input['canva_url'] ?? ($input['canvaUrl'] ?? ($current['canva_url'] ?? ''));
            $canvaPdf = $input['canva_pdf'] ?? ($input['canvaPdf'] ?? ($current['canva_pdf'] ?? ''));

            $duties = $input['duties'] ?? $current['duties'];
            if (is_array($duties)) $duties = json_encode($duties, JSON_UNESCAPED_UNICODE);

            $team = $input['team'] ?? $current['team'];
            if (is_array($team)) $team = json_encode($team, JSON_UNESCAPED_UNICODE);

            $activities = $input['activities'] ?? ($current['activities'] ?? '[]');
            if (is_array($activities)) $activities = json_encode($activities, JSON_UNESCAPED_UNICODE);

            $sql = "UPDATE units SET
                      name = ?, leader = ?, leader_pos = ?, avatar = ?, phone = ?, location = ?, hours = ?,
                      rn_count = ?, tn_count = ?, pn_count = ?, desc = ?, duties = ?, team = ?,
                      services = ?, canva_url = ?, canva_pdf = ?, activities = ?
                    WHERE id = ?";
            $upStmt = $pdo->prepare($sql);
            $upStmt->execute([
                $name, $leader, $leaderPos, $avatar, $phone, $location, $hours,
                $rnCount, $tnCount, $pnCount, $desc, $duties, $team,
                $services, $canvaUrl, $canvaPdf, $activities, $unitId
            ]);

            // ซิงค์ลงไฟล์ units-data.js
            $unitsFile = __DIR__ . '/frontend/js/units-data.js';
            if (file_exists($unitsFile)) {
                $allUnitsStmt = $pdo->query('SELECT * FROM units ORDER BY id ASC');
                $allUnits = $allUnitsStmt->fetchAll(PDO::FETCH_ASSOC);
                $synced = array_map(function($r) {
                    return [
                        'id' => (int)$r['id'],
                        'name' => $r['name'],
                        'cluster' => $r['cluster'],
                        'clusterLabel' => $r['cluster_label'],
                        'websiteUrl' => $r['website_url'],
                        'detailUrl' => $r['detail_url'],
                        'leader' => $r['leader'],
                        'leaderPos' => $r['leader_pos'],
                        'avatar' => $r['avatar'],
                        'phone' => $r['phone'],
                        'location' => $r['location'],
                        'hours' => $r['hours'],
                        'rnCount' => (int)($r['rn_count'] ?? 0),
                        'tnCount' => (int)($r['tn_count'] ?? 0),
                        'pnCount' => (int)($r['pn_count'] ?? 0),
                        'desc' => $r['desc'],
                        'services' => $r['services'] ?? '',
                        'canvaUrl' => $r['canva_url'] ?? '',
                        'canvaPdf' => $r['canva_pdf'] ?? '',
                        'activities' => json_decode($r['activities'] ?? '[]', true) ?: [],
                        'duties' => json_decode($r['duties'] ?? '[]', true) ?: [],
                        'team' => json_decode($r['team'] ?? '[]', true) ?: [],
                        'iconSvg' => $r['icon_svg'],
                        'iconImage' => $r['icon_image']
                    ];
                }, $allUnits);

                $jsContent = "/**\n * ข้อมูลและช่องทางติดต่อของทั้ง 16 กลุ่มงานการพยาบาล โรงพยาบาลแม่สอด\n * Nursing Division, Mae Sot Hospital (อัปเดตอัตโนมัติจากฐานข้อมูล)\n */\n\nconst unitsData = " . json_encode($synced, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) . ";\n";
                @file_put_contents($unitsFile, $jsContent);
            }

            echo json_encode(['message' => 'บันทึกข้อมูลกลุ่มงานสำเร็จ', 'avatar' => $avatar, 'canva_pdf' => $canvaPdf], JSON_UNESCAPED_UNICODE);
            exit;
        }
    } catch (Exception $e) {
        // Fallback SQLite Error
    }
}

// กรณีอื่นๆ ที่ต้องใช้ Node.js
http_response_code(503);
header('Content-Type: application/json; charset=utf-8');
echo json_encode([
    'error' => 'ไม่สามารถเชื่อมต่อ Node.js Backend Server ได้ (Port 4000)',
    'detail' => 'กรุณาตรวจสอบว่าได้เปิดไฟล์ start_server.bat ไว้ที่เครื่องแม่ข่ายแล้วหรือไม่ (' . $curlErr . ')'
], JSON_UNESCAPED_UNICODE);
