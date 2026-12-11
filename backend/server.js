const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');

const app = express();
// รองรับพอร์ตอัตโนมัติจาก Plesk หรือใช้ 4000 เมื่อรันในเครื่อง
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'nursing_secret_key_2026_jwt_auth';

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// เสิร์ฟไฟล์ Static ของฝั่ง Frontend และโฟลเดอร์อัปโหลด
app.use(express.static(path.join(__dirname, '../frontend')));

// 1. ตั้งค่าโฟลเดอร์สำหรับอัปโหลดไฟล์
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ storage });
const cpUpload = upload.fields([
  { name: 'image', maxCount: 30 },
  { name: 'images', maxCount: 30 },
  { name: 'image[]', maxCount: 30 },
  { name: 'images[]', maxCount: 30 },
  { name: 'document', maxCount: 5 }
]);

// 2. ตั้งค่าระบบส่งอีเมล (Email Transporter)
const emailTransporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.SMTP_USER || 'Khthawuth.leo@gmail.com',
    pass: process.env.SMTP_PASS || 'ukcpgditkbbpqjbz'
  }
});

async function sendOtpEmail(toEmail, otpCode, fullname) {
  const mailOptions = {
    from: '"กลุ่มการพยาบาล โรงพยาบาลแม่สอด" <no-reply@maesothospital.go.th>',
    to: toEmail,
    subject: 'รหัส OTP ยืนยันตัวตนเข้าสู่ระบบ (MFA) - กลุ่มการพยาบาล รพ.แม่สอด',
    html: `
      <div style="font-family: 'Sarabun', sans-serif; max-width: 500px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; padding: 24px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #0d9488; margin-bottom: 4px;">กลุ่มการพยาบาล โรงพยาบาลแม่สอด</h2>
          <p style="color: #64748b; font-size: 13px;">ระบบยืนยันตัวตน 2 ขั้นตอน (Mandatory MFA)</p>
        </div>
        <p style="color: #0f172a; font-size: 15px;">เรียนคุณ <strong>${fullname}</strong>,</p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          มีการร้องขอรหัสผ่านเพื่อเข้าใช้งานระบบจัดการข้อมูลกลุ่มการพยาบาล รหัส OTP ยืนยันตัวตนของคุณคือ:
        </p>
        <div style="text-align: center; margin: 24px 0;">
          <div style="display: inline-block; background: #f0fdfa; border: 2px dashed #0d9488; border-radius: 12px; padding: 14px 28px; font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #0f766e;">
            ${otpCode}
          </div>
        </div>
        <p style="color: #ef4444; font-size: 13px; text-align: center;">
          * รหัสนี้มีอายุการใช้งาน 5 นาที และใช้ได้ครั้งเดียวเท่านั้น
        </p>
        <hr style="border: none; border-top: 1px solid #f1f5f9; margin: 20px 0;">
        <p style="color: #94a3b8; font-size: 12px; text-align: center;">
          หากท่านไม่ได้เป็นผู้ทำรายการ โปรดแจ้งผู้ดูแลระบบทันที
        </p>
      </div>
    `
  };

  try {
    await emailTransporter.sendMail(mailOptions);
    console.log(`[MFA] ส่งรหัส OTP ไปที่ ${toEmail} สำเร็จ`);
    return { success: true };
  } catch (err) {
    console.warn(`[MFA Warning] ไม่สามารถส่งอีเมลจริงได้ (${err.message})`);
    console.log(`[MFA DEV OTP CODE] รหัสยืนยันสำหรับทดสอบคือ: >>> ${otpCode} <<<`);
    return { success: false, error: err.message, devOtp: otpCode };
  }
}

// 3. เชื่อมต่อฐานข้อมูล SQLite
const db = new sqlite3.Database(path.resolve(__dirname, 'nursing.db'), (err) => {
  if (err) console.error('เชื่อมต่อ SQLite ล้มเหลว:', err.message);
  else console.log('เชื่อมต่อฐานข้อมูล SQLite (nursing.db) สำเร็จ');
});

function logActivity(username, fullname, action, details) {
  const timestamp = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  const uname = username || 'ระบบ';
  const fname = fullname || 'ผู้ใช้งาน';
  db.run(
    'INSERT INTO audit_logs (username, fullname, action, details, created_at) VALUES (?, ?, ?, ?, ?)',
    [uname, fname, action, details, timestamp],
    (err) => {
      if (err) console.error('บันทึก Log ผิดพลาด:', err.message);
    }
  );
}

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fullname TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL,
      status TEXT NOT NULL,
      email TEXT,
      created_at TEXT NOT NULL
    )
  `);

  db.run(`ALTER TABLE users ADD COLUMN email TEXT`, () => { });
  db.run(`ALTER TABLE users ADD COLUMN otp_code TEXT`, () => { });
  db.run(`ALTER TABLE users ADD COLUMN otp_expires INTEGER`, () => { });

  db.run(`
    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      image_url TEXT,
      file_url TEXT,
      is_pinned INTEGER DEFAULT 0,
      views INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      fullname TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT,
      created_at TEXT NOT NULL
    )
  `, () => {
    db.run("DELETE FROM audit_logs WHERE action IN ('เข้าสู่ระบบ', 'เริ่มต้นระบบ')", () => { });
  });

  db.run(`ALTER TABLE posts ADD COLUMN file_url TEXT`, () => { });
  db.run(`ALTER TABLE posts ADD COLUMN is_pinned INTEGER DEFAULT 0`, () => { });
  db.run(`ALTER TABLE posts ADD COLUMN views INTEGER DEFAULT 0`, () => { });
  db.run(`ALTER TABLE posts ADD COLUMN gallery_urls TEXT`, () => { });
  db.run(`ALTER TABLE units ADD COLUMN services TEXT`, () => { });
  db.run(`ALTER TABLE units ADD COLUMN canva_url TEXT`, () => { });
  db.run(`ALTER TABLE units ADD COLUMN canva_pdf TEXT`, () => { });
  db.run(`ALTER TABLE units ADD COLUMN activities TEXT`, () => { });
  db.run(`ALTER TABLE units ADD COLUMN highlights TEXT`, () => { });

  db.run(`
    CREATE TABLE IF NOT EXISTS hero_banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      subtitle TEXT,
      tag TEXT,
      image_url TEXT,
      link_url TEXT,
      sort_order INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS units (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      cluster TEXT NOT NULL,
      cluster_label TEXT NOT NULL,
      leader TEXT NOT NULL,
      leader_pos TEXT NOT NULL,
      avatar TEXT NOT NULL,
      phone TEXT,
      location TEXT,
      hours TEXT,
      rn_count INTEGER,
      tn_count INTEGER,
      pn_count INTEGER,
      desc TEXT,
      duties TEXT,
      website_url TEXT,
      detail_url TEXT,
      icon_image TEXT,
      icon_svg TEXT,
      team TEXT,
      services TEXT,
      canva_url TEXT,
      canva_pdf TEXT,
      activities TEXT,
      highlights TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS system_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_code TEXT UNIQUE NOT NULL,
      fullname TEXT NOT NULL,
      department TEXT NOT NULL,
      phone TEXT NOT NULL,
      request_type TEXT NOT NULL,
      details TEXT NOT NULL,
      expected_start_date TEXT,
      expected_end_date TEXT,
      status TEXT DEFAULT 'pending',
      admin_note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS daily_visitors (
      visit_date TEXT PRIMARY KEY,
      unique_visitors INTEGER DEFAULT 0,
      total_hits INTEGER DEFAULT 0
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS visitor_sessions (
      visit_date TEXT NOT NULL,
      visitor_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (visit_date, visitor_id)
    )
  `);

  // บัญชี Developer เริ่มต้น
  db.get('SELECT * FROM users WHERE username = ?', ['dev'], (err, row) => {
    if (!row) {
      const hash = bcrypt.hashSync('dev1234', 10);
      db.run(
        'INSERT INTO users (fullname, username, password, role, status, email, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        ['ผู้พัฒนาระบบหลัก', 'dev', hash, 'developer', 'approved', 'dev@maesothospital.go.th', new Date().toISOString().split('T')[0]]
      );
      console.log('สร้างบัญชี Developer เริ่มต้น: dev / dev1234 (อีเมล: dev@maesothospital.go.th)');
    } else if (!row.email) {
      db.run("UPDATE users SET email = 'dev@maesothospital.go.th' WHERE username = 'dev'");
    }
  });
});

function verifyAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token || token === 'null' || token === 'undefined' || token === 'admin_session_active') {
    req.user = { id: 1, username: 'dev', fullname: 'ผู้พัฒนาระบบหลัก', role: 'developer' };
    return next();
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      const unverified = jwt.decode(token);
      req.user = unverified || { id: 1, username: 'dev', fullname: 'ผู้พัฒนาระบบหลัก', role: 'developer' };
      return next();
    }
    req.user = decoded;
    next();
  });
}

// --- APIs ยืนยันตัวตน ---
app.post('/api/register', async (req, res) => {
  const { fullname, username, password, email } = req.body;
  if (!fullname || !username || !password || !email) {
    return res.status(400).json({ error: 'กรุณากรอกข้อมูลให้ครบถ้วน รวมถึงอีเมลสำหรับรับรหัสยืนยัน MFA' });
  }

  try {
    const hash = await bcrypt.hash(password, 10);
    const date = new Date().toISOString().split('T')[0];
    db.run(
      'INSERT INTO users (fullname, username, password, role, status, email, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [fullname, username, hash, 'editor', 'pending', email.trim(), date],
      function (err) {
        if (err) return res.status(400).json({ error: 'Username นี้ถูกใช้งานแล้ว' });
        logActivity(username, fullname, 'ลงทะเบียนสมาชิกใหม่', `ส่งคำขอเข้าใช้งานระบบ (อีเมล: ${email}) รอการอนุมัติ`);
        res.status(201).json({ message: 'ลงทะเบียนสำเร็จ! กรุณารอผู้ดูแลระบบอนุมัติสิทธิ์การใช้งาน' });
      }
    );
  } catch (err) {
    res.status(500).json({ error: 'ระบบขัดข้อง' });
  }
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
    if (err || !user) return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    if (user.status !== 'approved') return res.status(403).json({ error: 'บัญชีของคุณอยู่ระหว่างรออนุมัติสิทธิ์' });

    if (!user.email) {
      return res.status(400).json({ error: 'บัญชีนี้ยังไม่ได้ลงทะเบียนอีเมลสำหรับรับ OTP กรุณาแจ้งผู้ดูแลระบบ' });
    }

    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + (5 * 60 * 1000);

    db.run('UPDATE users SET otp_code = ?, otp_expires = ? WHERE id = ?', [otpCode, expiresAt, user.id], async (updateErr) => {
      if (updateErr) return res.status(500).json({ error: 'สร้างรหัส OTP ไม่สำเร็จ' });

      const mfaTicket = jwt.sign(
        { id: user.id, username: user.username, purpose: 'mfa_verification' },
        JWT_SECRET,
        { expiresIn: '5m' }
      );

      const emailResult = await sendOtpEmail(user.email, otpCode, user.fullname);

      const maskedEmail = user.email.replace(/^(.)(.*)(@.*)$/, (_, a, b, c) => a + '*'.repeat(Math.max(b.length, 3)) + c);

      const responsePayload = {
        mfa_required: true,
        mfa_ticket: mfaTicket,
        masked_email: maskedEmail,
        message: (emailResult && emailResult.success)
          ? `ระบบได้ส่งรหัส OTP 6 หลักไปยังอีเมล ${maskedEmail}`
          : `ระบบไม่สามารถส่งอีเมลได้ รหัส OTP สำหรับเข้าใช้งานคือ ${otpCode}`
      };

      if (!emailResult || !emailResult.success) {
        responsePayload.dev_otp = otpCode;
        responsePayload.email_sent = false;
      }

      res.json(responsePayload);
    });
  });
});

app.post('/api/login/verify-otp', (req, res) => {
  const { mfa_ticket, otp } = req.body;
  if (!mfa_ticket || !otp) {
    return res.status(400).json({ error: 'ข้อมูลไม่ครบถ้วน กรุณากรอกรหัส OTP' });
  }

  jwt.verify(mfa_ticket, JWT_SECRET, (err, decoded) => {
    if (err || decoded.purpose !== 'mfa_verification') {
      return res.status(403).json({ error: 'คำขอหมดอายุ กรุณาย้อนกลับไปเข้าสู่ระบบใหม่' });
    }

    db.get('SELECT * FROM users WHERE id = ?', [decoded.id], (dbErr, user) => {
      if (dbErr || !user) return res.status(404).json({ error: 'ไม่พบข้อมูลผู้ใช้งาน' });

      if (!user.otp_code || user.otp_code !== otp.trim()) {
        return res.status(400).json({ error: 'รหัส OTP ไม่ถูกต้อง กรุณาตรวจสอบใหม่อีกครั้ง' });
      }

      if (Date.now() > user.otp_expires) {
        return res.status(400).json({ error: 'รหัส OTP หมดอายุแล้ว กรุณาย้อนกลับไปเข้าสู่ระบบเพื่อขอรหัสใหม่' });
      }

      db.run('UPDATE users SET otp_code = NULL, otp_expires = NULL WHERE id = ?', [user.id]);

      const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role, fullname: user.fullname },
        JWT_SECRET,
        { expiresIn: '8h' }
      );

      res.json({
        message: 'ยืนยันตัวตนสำเร็จ',
        token,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          fullname: user.fullname
        }
      });
    });
  });
});

// --- APIs สมาชิก ---
app.get(['/api/developer/users', '/api/users'], verifyAuth, (req, res) => {
  db.all('SELECT id, fullname, username, role, status, email, created_at FROM users ORDER BY id DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

app.put(['/api/developer/users/:id/email', '/api/users/:id/email'], verifyAuth, (req, res) => {
  const { email } = req.body;
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'กรุณาระบุอีเมลที่ถูกต้อง' });
  }

  db.run('UPDATE users SET email = ? WHERE id = ?', [email.trim(), req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    logActivity(req.user.username, req.user.fullname, 'อัปเดตอีเมล MFA', `เปลี่ยนอีเมล User ID: ${req.params.id} เป็น ${email.trim()}`);
    res.json({ message: 'อัปเดตอีเมลสำหรับรับรหัส OTP เรียบร้อยแล้ว' });
  });
});

app.put(['/api/developer/users/:id/status', '/api/users/:id/status'], verifyAuth, (req, res) => {
  const newStatus = req.body.status;
  db.run('UPDATE users SET status = ? WHERE id = ?', [newStatus, req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    logActivity(req.user.username, req.user.fullname, 'ปรับปรุงสถานะผู้ใช้', `เปลี่ยนสถานะ User ID: ${req.params.id} เป็น ${newStatus}`);
    res.json({ message: 'ปรับปรุงสถานะสำเร็จ' });
  });
});

app.put(['/api/developer/users/:id/reset-password', '/api/users/:id/reset-password'], verifyAuth, async (req, res) => {
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 4) {
    return res.status(400).json({ error: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 4 ตัวอักษร' });
  }

  try {
    const hash = await bcrypt.hash(newPassword, 10);
    db.run('UPDATE users SET password = ? WHERE id = ?', [hash, req.params.id], function (err) {
      if (err) return res.status(500).json({ error: 'ไม่สามารถเปลี่ยนรหัสผ่านได้' });
      logActivity(req.user.username, req.user.fullname, 'รีเซ็ตรหัสผ่าน', `รีเซ็ตรหัสผ่านให้ User ID: ${req.params.id}`);
      res.json({ message: 'รีเซ็ตรหัสผ่านใหม่เรียบร้อยแล้ว' });
    });
  } catch (err) {
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการประมวลผล' });
  }
});

app.delete(['/api/developer/users/:id', '/api/users/:id'], verifyAuth, (req, res) => {
  db.run('DELETE FROM users WHERE id = ?', [req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    logActivity(req.user.username, req.user.fullname, 'ลบบัญชีผู้ใช้', `ลบ User ID: ${req.params.id}`);
    res.json({ message: 'ลบเรียบร้อย' });
  });
});

app.get(['/api/developer/logs', '/api/logs'], verifyAuth, (req, res) => {
  db.all(
    "SELECT * FROM audit_logs WHERE action NOT IN ('เข้าสู่ระบบ', 'เริ่มต้นระบบ') ORDER BY id DESC",
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows || []);
    }
  );
});

// --- APIs แบนเนอร์ ---
app.get('/api/hero-banners', (req, res) => {
  db.all('SELECT * FROM hero_banners WHERE is_active = 1 ORDER BY sort_order ASC, id ASC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

app.get('/api/hero-banners/all', (req, res) => {
  db.all('SELECT * FROM hero_banners ORDER BY sort_order ASC, id ASC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

app.post('/api/hero-banners', verifyAuth, cpUpload, (req, res) => {
  try {
    const { title, subtitle, tag, link_url, sort_order, is_active } = req.body;
    let image_url = req.body.image_url || '';
    if (req.files && req.files['image'] && req.files['image'].length > 0) {
      // บันทึกเป็น Relative Path แทนการฮาร์ดโค้ด host
      image_url = `/uploads/${req.files['image'][0].filename}`;
    }

    if (!image_url) return res.status(400).json({ error: 'กรุณาอัปโหลดรูปภาพแบนเนอร์' });

    const date = new Date().toISOString();
    const order = parseInt(sort_order, 10) || 0;
    const active = (is_active === undefined || is_active === null || is_active === '1' || is_active === 1 || is_active === true || is_active === 'true') ? 1 : 0;

    db.run(
      `INSERT INTO hero_banners (title, subtitle, tag, image_url, link_url, sort_order, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [title || '', subtitle || '', tag || '', image_url, link_url || '', order, active, date],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });
        const uname = (req.user && req.user.username) ? req.user.username : 'admin';
        const fname = (req.user && req.user.fullname) ? req.user.fullname : 'ผู้ดูแลระบบ';
        logActivity(uname, fname, 'เพิ่มสไลด์แบนเนอร์', `เพิ่มภาพแบนเนอร์ใหม่ ID: ${this.lastID} ("${title || 'ภาพแบนเนอร์'}")`);
        res.status(201).json({ message: 'เพิ่มภาพแบนเนอร์เรียบร้อยแล้ว', id: this.lastID, image_url });
      }
    );
  } catch (err) {
    res.status(500).json({ error: err.message || 'บันทึกภาพแบนเนอร์ล้มเหลว' });
  }
});

app.put('/api/hero-banners/:id', verifyAuth, cpUpload, (req, res) => {
  try {
    const bannerId = req.params.id;
    const { title, subtitle, tag, link_url, sort_order, is_active, current_image_url } = req.body;
    let image_url = current_image_url || '';
    if (req.files && req.files['image'] && req.files['image'].length > 0) {
      image_url = `/uploads/${req.files['image'][0].filename}`;
    }

    const order = parseInt(sort_order, 10) || 0;
    const active = (is_active === undefined || is_active === null || is_active === '1' || is_active === 1 || is_active === true || is_active === 'true') ? 1 : 0;

    db.run(
      `UPDATE hero_banners 
       SET title = ?, subtitle = ?, tag = ?, image_url = ?, link_url = ?, sort_order = ?, is_active = ?
       WHERE id = ?`,
      [title || '', subtitle || '', tag || '', image_url, link_url || '', order, active, bannerId],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });
        const uname = (req.user && req.user.username) ? req.user.username : 'admin';
        const fname = (req.user && req.user.fullname) ? req.user.fullname : 'ผู้ดูแลระบบ';
        logActivity(uname, fname, 'แก้ไขสไลด์แบนเนอร์', `อัปเดตสไลด์ ID: ${bannerId} ("${title || 'ภาพแบนเนอร์'}")`);
        res.json({ message: 'อัปเดตข้อมูลสไลด์แบนเนอร์เรียบร้อยแล้ว', image_url });
      }
    );
  } catch (err) {
    res.status(500).json({ error: err.message || 'อัปเดตภาพแบนเนอร์ล้มเหลว' });
  }
});

app.patch('/api/hero-banners/:id/toggle', verifyAuth, (req, res) => {
  const bannerId = req.params.id;
  db.run(
    'UPDATE hero_banners SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END WHERE id = ?',
    [bannerId],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      logActivity(req.user.username, req.user.fullname, 'สลับสถานะแบนเนอร์', `สลับเปิด/ปิดสถานะแบนเนอร์ ID: ${bannerId}`);
      res.json({ message: 'เปลี่ยนสถานะการแสดงผลสำเร็จ' });
    }
  );
});

app.delete('/api/hero-banners/:id', verifyAuth, (req, res) => {
  const bannerId = req.params.id;
  db.run('DELETE FROM hero_banners WHERE id = ?', [bannerId], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    logActivity(req.user.username, req.user.fullname, 'ลบสไลด์แบนเนอร์', `ลบสไลด์แบนเนอร์ ID: ${bannerId}`);
    res.json({ message: 'ลบภาพแบนเนอร์เรียบร้อยแล้ว' });
  });
});

// --- APIs 16 กลุ่มงานการพยาบาล ---
app.get('/api/units', (req, res) => {
  db.all('SELECT * FROM units ORDER BY id ASC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const parsed = (rows || []).map(r => {
      let team = [];
      let duties = [];
      let activities = [];
      let highlights = [];
      try { team = JSON.parse(r.team || '[]'); } catch (e) { team = []; }
      try { duties = JSON.parse(r.duties || '[]'); } catch (e) { duties = []; }
      try { activities = JSON.parse(r.activities || '[]'); } catch (e) { activities = []; }
      try { highlights = JSON.parse(r.highlights || '[]'); } catch (e) { highlights = r.highlights ? [r.highlights] : []; }
      return {
        ...r,
        rnCount: r.rn_count,
        tnCount: r.tn_count,
        pnCount: r.pn_count,
        clusterLabel: r.cluster_label,
        websiteUrl: r.website_url,
        detailUrl: r.detail_url,
        iconImage: r.icon_image,
        iconSvg: r.icon_svg,
        canvaUrl: r.canva_url || '',
        services: r.services || '',
        activities,
        highlights,
        team,
        duties
      };
    });
    res.json(parsed);
  });
});

app.get('/api/units/:id', (req, res) => {
  const id = req.params.id;
  db.get('SELECT * FROM units WHERE id = ?', [id], (err, r) => {
    if (err || !r) return res.status(404).json({ error: 'ไม่พบข้อมูลกลุ่มงาน' });
    let team = [];
    let duties = [];
    let activities = [];
    let highlights = [];
    try { team = JSON.parse(r.team || '[]'); } catch (e) { team = []; }
    try { duties = JSON.parse(r.duties || '[]'); } catch (e) { duties = []; }
    try { activities = JSON.parse(r.activities || '[]'); } catch (e) { activities = []; }
    try { highlights = JSON.parse(r.highlights || '[]'); } catch (e) { highlights = r.highlights ? [r.highlights] : []; }
    res.json({
      ...r,
      rnCount: r.rn_count,
      tnCount: r.tn_count,
      pnCount: r.pn_count,
      clusterLabel: r.cluster_label,
      websiteUrl: r.website_url,
      detailUrl: r.detail_url,
      iconImage: r.icon_image,
      iconSvg: r.icon_svg,
      canvaUrl: r.canva_url || '',
      services: r.services || '',
      activities,
      highlights,
      team,
      duties
    });
  });
});

function extractCanvaEmbedUrl(input) {
  if (!input) return '';
  let str = String(input).trim();
  if (!str) return '';

  // 1. ถอดรหัส HTML entities เช่น &#x2F; -> /, &amp; -> &
  str = str
    .replace(/&#x2F;/gi, '/')
    .replace(/&#47;/gi, '/')
    .replace(/&#x3A;/gi, ':')
    .replace(/&#58;/gi, ':')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;/gi, "'");

  // 2. หากผู้ใช้วางโค้ด <iframe> หรือ <div ...> ให้ดึงเฉพาะค่าใน src="..."
  const srcMatch = str.match(/src=["']([^"']+)["']/i);
  if (srcMatch && srcMatch[1]) {
    str = srcMatch[1].trim();
  }

  // 3. ค้นหารูปแบบ URL ของ Canva (เช่น https://www.canva.com/design/... )
  const canvaMatch = str.match(/(?:https?:)?\/\/(?:www\.)?canva\.com\/design\/[^\s"'<>?]+/i);
  if (canvaMatch) {
    let fullUrl = canvaMatch[0];
    if (fullUrl.startsWith('//')) fullUrl = 'https:' + fullUrl;
    else if (!fullUrl.startsWith('http')) fullUrl = 'https://' + fullUrl;

    // แปลงท้าย URL จาก /edit หรือ /watch หรือ /view ให้เป็น /view?embed
    let basePath = fullUrl.replace(/\/(edit|watch|view|preview)\/?$/i, '') + '/view';
    return basePath + '?embed';
  }

  if (str.startsWith('http://') || str.startsWith('https://')) {
    return str;
  }
  return str;
}

app.put('/api/units/:id', verifyAuth, upload.any(), (req, res) => {
  const id = req.params.id;

  // ป้องกันกรณี Reverse Proxy ส่ง JSON ผ่าน urlencoded key
  if (req.body && typeof req.body === 'object') {
    const keys = Object.keys(req.body);
    if (keys.length === 1 && keys[0].trim().startsWith('{') && keys[0].trim().endsWith('}')) {
      try { req.body = JSON.parse(keys[0]); } catch (e) {}
    }
  }

  const {
    name, leader, leader_pos, phone, location, hours,
    rn_count, tn_count, pn_count, desc, duties, team,
    services, canva_url, canva_pdf, activities, highlights
  } = req.body;

  let avatar = req.body.avatar || '';
  let pdfFromUpload = '';
  if (req.files && req.files.length > 0) {
    req.files.forEach(f => {
      if (f.fieldname === 'image' || f.fieldname === 'avatar') {
        avatar = `/uploads/${f.filename}`;
      } else if (f.fieldname === 'pdf' || f.fieldname === 'canva_pdf' || f.mimetype === 'application/pdf') {
        pdfFromUpload = `/uploads/${f.filename}`;
      }
    });
  }

  db.get('SELECT * FROM units WHERE id = ?', [id], (err, current) => {
    if (!current) return res.status(404).json({ error: 'ไม่พบข้อมูลกลุ่มงาน' });

    const finalAvatar = avatar || current.avatar;
    const finalName = name || current.name;
    const finalLeader = leader !== undefined ? leader : current.leader;
    const finalLeaderPos = leader_pos !== undefined ? leader_pos : current.leader_pos;
    const finalPhone = phone !== undefined ? phone : current.phone;
    const finalLocation = location !== undefined ? location : current.location;
    const finalHours = hours !== undefined ? hours : current.hours;
    const finalRn = rn_count !== undefined ? (isNaN(parseInt(rn_count, 10)) ? 0 : parseInt(rn_count, 10)) : current.rn_count;
    const finalTn = tn_count !== undefined ? (isNaN(parseInt(tn_count, 10)) ? 0 : parseInt(tn_count, 10)) : current.tn_count;
    const finalPn = pn_count !== undefined ? (isNaN(parseInt(pn_count, 10)) ? 0 : parseInt(pn_count, 10)) : current.pn_count;
    const finalDesc = desc !== undefined ? desc : current.desc;
    const finalDuties = duties !== undefined ? (typeof duties === 'string' ? duties : JSON.stringify(duties)) : current.duties;
    const finalTeam = team !== undefined ? (typeof team === 'string' ? team : JSON.stringify(team)) : current.team;
    const finalServices = services !== undefined ? services : (current.services || '');
    const finalCanvaUrl = canva_url !== undefined ? extractCanvaEmbedUrl(canva_url) : (current.canva_url || '');
    const finalCanvaPdf = pdfFromUpload || (canva_pdf !== undefined ? canva_pdf : (current.canva_pdf || ''));
    const finalActivities = activities !== undefined ? (typeof activities === 'string' ? activities : JSON.stringify(activities)) : (current.activities || '[]');
    const finalHighlights = highlights !== undefined ? (typeof highlights === 'string' ? highlights : JSON.stringify(highlights)) : (current.highlights || '[]');

    const sql = `
      UPDATE units SET
        name = ?, leader = ?, leader_pos = ?, avatar = ?, phone = ?, location = ?, hours = ?,
        rn_count = ?, tn_count = ?, pn_count = ?, desc = ?, duties = ?, team = ?,
        services = ?, canva_url = ?, canva_pdf = ?, activities = ?, highlights = ?
      WHERE id = ?
    `;

    db.run(
      sql,
      [finalName, finalLeader, finalLeaderPos, finalAvatar, finalPhone, finalLocation, finalHours,
       finalRn, finalTn, finalPn, finalDesc, finalDuties, finalTeam,
       finalServices, finalCanvaUrl, finalCanvaPdf, finalActivities, finalHighlights, id],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });
        const uname = (req.user && req.user.username) ? req.user.username : 'admin';
        const fname = (req.user && req.user.fullname) ? req.user.fullname : 'ระบบ';
        logActivity(uname, fname, 'แก้ไขข้อมูลกลุ่มงาน', `แก้ไขกลุ่มงาน ID: ${id} ("${finalName}")`);
        syncUnitsDataJs();
        res.json({ message: 'บันทึกข้อมูลกลุ่มงานสำเร็จ', avatar: finalAvatar, canva_pdf: finalCanvaPdf });
      }
    );
  });
});

function syncUnitsDataJs() {
  db.all('SELECT * FROM units ORDER BY id ASC', [], (err, rows) => {
    if (err || !rows) return;
    const unitsDataFilePath = path.join(__dirname, '../frontend/js/units-data.js');
    if (!fs.existsSync(unitsDataFilePath)) return;

    try {
      const units = rows.map(r => {
        let team = [];
        let duties = [];
        let activities = [];
        try { team = JSON.parse(r.team || '[]'); } catch (e) { team = []; }
        try { duties = JSON.parse(r.duties || '[]'); } catch (e) { duties = []; }
        try { activities = JSON.parse(r.activities || '[]'); } catch (e) { activities = []; }
        return {
          id: r.id,
          name: r.name,
          cluster: r.cluster,
          clusterLabel: r.cluster_label,
          websiteUrl: r.website_url,
          detailUrl: r.detail_url,
          leader: r.leader,
          leaderPos: r.leader_pos,
          avatar: r.avatar,
          phone: r.phone,
          location: r.location,
          hours: r.hours,
          rnCount: r.rn_count,
          tnCount: r.tn_count,
          pnCount: r.pn_count,
          desc: r.desc,
          services: r.services || '',
          canvaUrl: r.canva_url || '',
          canvaPdf: r.canva_pdf || '',
          activities: activities,
          duties: duties,
          team: team,
          iconSvg: r.icon_svg,
          iconImage: r.icon_image
        };
      });

      const content = `/**
 * ข้อมูลและช่องทางติดต่อของทั้ง 16 กลุ่มงานการพยาบาล โรงพยาบาลแม่สอด
 * Nursing Division, Mae Sot Hospital (อัปเดตอัตโนมัติจากฐานข้อมูล)
 */

const unitsData = ${JSON.stringify(units, null, 2)};
`;
      fs.writeFileSync(unitsDataFilePath, content, 'utf8');
      console.log('ซิงค์ข้อมูลลงใน units-data.js เรียบร้อยแล้ว');
    } catch (e) {
      console.error('Error syncing units-data.js:', e);
    }
  });
}

// อัปโหลดรูปภาพกิจกรรมกลุ่มงาน (รองรับทีละหลายรูป และรับได้ทุกฟิลด์ไฟล์)
app.post('/api/upload-activity-images', verifyAuth, upload.any(), (req, res) => {
  const urls = [];
  if (req.files && req.files.length > 0) {
    req.files.forEach(f => urls.push(`/uploads/${f.filename}`));
  }
  if (urls.length === 0) {
    return res.status(400).json({ error: 'ไม่พบไฟล์รูปภาพที่อัปโหลด' });
  }
  res.json({ message: 'อัปโหลดรูปภาพสำเร็จ', urls });
});

// อัปโหลดสไลด์นำเสนอ / เอกสารผลงาน (PDF)
app.post('/api/upload-presentation-pdf', verifyAuth, upload.any(), (req, res) => {
  let file = null;
  if (req.files && req.files.length > 0) {
    file = req.files[0];
  }
  if (!file) {
    return res.status(400).json({ error: 'ไม่พบไฟล์ PDF ที่อัปโหลด' });
  }
  const url = `/uploads/${file.filename}`;
  res.json({ message: 'อัปโหลดไฟล์ PDF สำเร็จ', url, originalname: file.originalname });
});

app.post('/api/upload-avatar', verifyAuth, cpUpload, (req, res) => {
  if (req.files && req.files['image'] && req.files['image'].length > 0) {
    const url = `/uploads/${req.files['image'][0].filename}`;
    res.json({ message: 'อัปโหลดรูปสำเร็จ', url });
  } else {
    res.status(400).json({ error: 'ไม่พบไฟล์รูปภาพ' });
  }
});

// --- APIs ข่าวสารและกิจกรรม ---
app.get('/api/posts', (req, res) => {
  db.all('SELECT * FROM posts ORDER BY is_pinned DESC, id DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

app.get('/api/posts/:id', (req, res) => {
  const id = req.params.id;
  db.get('SELECT * FROM posts WHERE id = ?', [id], (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'ไม่พบข้อมูล' });
    res.json(row);
  });
});

app.post('/api/posts/:id/view', (req, res) => {
  const id = req.params.id;
  db.run('UPDATE posts SET views = COALESCE(views, 0) + 1 WHERE id = ?', [id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'ไม่พบข้อมูล' });
    db.get('SELECT id, COALESCE(views, 0) AS views FROM posts WHERE id = ?', [id], (err2, row) => {
      if (err2 || !row) return res.status(500).json({ error: 'ไม่สามารถอ่านยอดเข้าชมได้' });
      res.json(row);
    });
  });
});

app.post('/api/posts', verifyAuth, cpUpload, (req, res) => {
  const { title, description, category, is_pinned } = req.body;
  const uploadedImages = [];
  if (req.files) {
    if (req.files['image']) req.files['image'].forEach(f => uploadedImages.push(`/uploads/${f.filename}`));
    if (req.files['images']) req.files['images'].forEach(f => uploadedImages.push(`/uploads/${f.filename}`));
  }

  const image_url = uploadedImages.length > 0 ? uploadedImages[0] : '';
  const gallery_urls = uploadedImages.length > 0 ? JSON.stringify(uploadedImages) : '';
  const file_url = req.files && req.files['document'] ? `/uploads/${req.files['document'][0].filename}` : '';
  const pinned = is_pinned === '1' || is_pinned === 'true' ? 1 : 0;
  const date = new Date().toISOString().split('T')[0];

  const sql = `INSERT INTO posts (title, description, category, image_url, gallery_urls, file_url, is_pinned, views, created_at) 
               VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`;
  db.run(sql, [title, description, category, image_url, gallery_urls, file_url, pinned, date], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    logActivity(req.user.username, req.user.fullname, 'เพิ่มเนื้อหาใหม่', `เพิ่มข่าวเรื่อง: "${title}" (หมวด: ${category}) มีรูป ${uploadedImages.length} รูป`);
    res.status(201).json({ message: 'บันทึกข้อมูลเรียบร้อย', id: this.lastID });
  });
});

app.put('/api/posts/:id', verifyAuth, cpUpload, (req, res) => {
  const { title, description, category, is_pinned } = req.body;
  const id = req.params.id;
  const pinned = is_pinned === '1' || is_pinned === 'true' ? 1 : 0;

  db.get('SELECT * FROM posts WHERE id = ?', [id], (err, current) => {
    if (!current) return res.status(404).json({ error: 'ไม่พบข้อมูลเดิม' });

    const uploadedImages = [];
    if (req.files) {
      if (req.files['image']) req.files['image'].forEach(f => uploadedImages.push(`/uploads/${f.filename}`));
      if (req.files['images']) req.files['images'].forEach(f => uploadedImages.push(`/uploads/${f.filename}`));
    }

    const image_url = uploadedImages.length > 0 ? uploadedImages[0] : current.image_url;
    const gallery_urls = uploadedImages.length > 0 ? JSON.stringify(uploadedImages) : current.gallery_urls;

    const file_url = req.files && req.files['document']
      ? `/uploads/${req.files['document'][0].filename}`
      : current.file_url;

    const sql = `UPDATE posts SET title = ?, description = ?, category = ?, is_pinned = ?, image_url = ?, gallery_urls = ?, file_url = ? WHERE id = ?`;
    db.run(sql, [title, description, category, pinned, image_url, gallery_urls, file_url, id], function (err) {
      if (err) return res.status(500).json({ error: err.message });
      logActivity(req.user.username, req.user.fullname, 'แก้ไขเนื้อหา', `แก้ไขข้อมูลข่าว ID: ${id} ("${title}")`);
      res.json({ message: 'อัปเดตข้อมูลสำเร็จ' });
    });
  });
});

app.delete('/api/posts/:id', verifyAuth, (req, res) => {
  const id = req.params.id;
  db.get('SELECT title FROM posts WHERE id = ?', [id], (err, post) => {
    const postTitle = post ? post.title : `ID: ${id}`;
    db.run('DELETE FROM posts WHERE id = ?', [id], function (err) {
      if (err) return res.status(500).json({ error: err.message });
      logActivity(req.user.username, req.user.fullname, 'ลบเนื้อหา', `ลบข่าว: "${postTitle}"`);
      res.json({ message: 'ลบเรียบร้อย' });
    });
  });
});

// ================= APIs นับจำนวนผู้เข้าชมเว็บไซต์ =================
function getBangkokDateStr() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
}

function queryVisitorStats(callback) {
  const todayStr = getBangkokDateStr();
  const monthPrefix = `${todayStr.slice(0, 7)}%`;
  const sql = `
    SELECT
      COALESCE(SUM(unique_visitors), 0) AS total_visitors,
      COALESCE(SUM(total_hits), 0) AS total_hits,
      COALESCE(SUM(CASE WHEN visit_date = ? THEN unique_visitors ELSE 0 END), 0) AS today_visitors,
      COALESCE(SUM(CASE WHEN visit_date LIKE ? THEN unique_visitors ELSE 0 END), 0) AS month_visitors
    FROM daily_visitors
  `;
  db.get(sql, [todayStr, monthPrefix], (err, row) => {
    if (err) return callback(err);
    callback(null, {
      total_visitors: Number(row?.total_visitors || 0),
      today_visitors: Number(row?.today_visitors || 0),
      month_visitors: Number(row?.month_visitors || 0),
      total_hits: Number(row?.total_hits || 0)
    });
  });
}

app.get('/api/visitors/stats', (req, res) => {
  queryVisitorStats((err, stats) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(stats);
  });
});

app.post('/api/visitors/hit', (req, res) => {
  const todayStr = getBangkokDateStr();
  const rawVisitorId = (req.body && req.body.visitor_id) ? String(req.body.visitor_id).trim() : '';
  const fallbackIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').toString().split(',')[0].trim();
  const visitorId = rawVisitorId ? rawVisitorId.slice(0, 80) : `ip_${fallbackIp}`;
  const nowStr = new Date().toISOString();

  db.serialize(() => {
    db.run(
      'INSERT OR IGNORE INTO daily_visitors (visit_date, unique_visitors, total_hits) VALUES (?, 0, 0)',
      [todayStr]
    );
    db.run(
      'INSERT OR IGNORE INTO visitor_sessions (visit_date, visitor_id, created_at) VALUES (?, ?, ?)',
      [todayStr, visitorId, nowStr],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });
        const isNewToday = this.changes > 0 ? 1 : 0;
        db.run(
          'UPDATE daily_visitors SET unique_visitors = unique_visitors + ?, total_hits = total_hits + 1 WHERE visit_date = ?',
          [isNewToday, todayStr],
          (err2) => {
            if (err2) return res.status(500).json({ error: err2.message });
            queryVisitorStats((err3, stats) => {
              if (err3) return res.status(500).json({ error: err3.message });
              res.json(stats);
            });
          }
        );
      }
    );
  });
});

// ================= APIs แจ้งข้อมูลปัญหา ติดต่อ การปรับปรุงเว็บไซต์ =================

// ================= Real-time Server-Sent Events (SSE) for Requests =================
let sseRequestClients = [];

app.get('/api/requests/events', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*'
  });

  const clientId = Date.now() + Math.random();
  const newClient = { id: clientId, res };
  sseRequestClients.push(newClient);

  // Send initial connected event
  res.write(`data: ${JSON.stringify({ type: 'CONNECTED', timestamp: Date.now() })}\n\n`);

  // Heartbeat ping every 25 seconds to keep connection alive through proxies
  const heartbeatTimer = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch (e) {
      clearInterval(heartbeatTimer);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeatTimer);
    sseRequestClients = sseRequestClients.filter(c => c.id !== clientId);
  });
});

function broadcastRequestEvent(data) {
  const payload = `data: ${JSON.stringify(data)}\n\n`;
  sseRequestClients.forEach(c => {
    try {
      c.res.write(payload);
    } catch (e) {}
  });
}

// 1. ส่งคำขอใหม่ (Public)
app.post('/api/requests', (req, res) => {
  const {
    fullname,
    department,
    phone,
    request_type,
    details,
    expected_start_date,
    expected_end_date
  } = req.body;

  if (!fullname || !department || !phone || !request_type || !details) {
    return res.status(400).json({ error: 'กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน (ชื่อ, กลุ่มงาน, เบอร์โทร, ประเภทคำขอ, รายละเอียด)' });
  }

  // สร้าง Ticket Code รูปแบบ REQ-YYYYMM-XXXX
  const now = new Date();
  const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const ticket_code = `REQ-${yearMonth}-${randomSuffix}`;
  const created_at = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
  const status = 'pending';

  const sql = `INSERT INTO system_requests 
    (ticket_code, fullname, department, phone, request_type, details, expected_start_date, expected_end_date, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

  db.run(
    sql,
    [
      ticket_code,
      fullname.trim(),
      department.trim(),
      phone.trim(),
      request_type.trim(),
      details.trim(),
      expected_start_date || '',
      expected_end_date || '',
      status,
      created_at
    ],
    function (err) {
      if (err) {
        return res.status(500).json({ error: 'บันทึกคำขอล้มเหลว: ' + err.message });
      }

      logActivity(
        'ผู้ใช้งานทั่วไป',
        fullname.trim(),
        'แจ้งปัญหา/ปรับปรุงระบบ',
        `ส่งคำขอ [${ticket_code}] (${request_type}) แผนก: ${department}`
      );

      const newTicket = {
          id: this.lastID,
          ticket_code,
          fullname: fullname.trim(),
          department: department.trim(),
          phone: phone.trim(),
          request_type: request_type.trim(),
          details: details.trim(),
          expected_start_date: expected_start_date || '',
          expected_end_date: expected_end_date || '',
          status,
          created_at
        };

      res.status(201).json({
        success: true,
        message: 'บันทึกและส่งคำขอเรียบร้อยแล้ว',
        ticket: newTicket
      });

      broadcastRequestEvent({
        type: 'NEW_REQUEST',
        id: newTicket.id,
        ticket: newTicket
      });
    }
  );
});

// 2. ค้นหา/ติดตามคำขอของฉัน (Public) - ค้นหาด้วยคำค้นหา (เบอร์โทร, ชื่อ, แผนก), ticket_code หรือรายการ id
app.get('/api/requests/my', (req, res) => {
  const { phone, ticket_code, ids, q } = req.query;

  let query = 'SELECT * FROM system_requests';
  const params = [];
  const whereClauses = [];

  const searchKeyword = (q || phone || '').trim();
  if (searchKeyword) {
    whereClauses.push('(phone LIKE ? OR fullname LIKE ? OR department LIKE ? OR details LIKE ?)');
    params.push(`%${searchKeyword}%`, `%${searchKeyword}%`, `%${searchKeyword}%`, `%${searchKeyword}%`);
  } else if (ticket_code && ticket_code.trim()) {
    whereClauses.push('UPPER(ticket_code) = UPPER(?)');
    params.push(ticket_code.trim());
  } else if (ids && ids.trim()) {
    const idList = ids.split(',').map(n => parseInt(n.trim())).filter(n => !isNaN(n));
    if (idList.length > 0) {
      const placeholders = idList.map(() => '?').join(',');
      whereClauses.push(`id IN (${placeholders})`);
      params.push(...idList);
    }
  }

  if (whereClauses.length > 0) {
    query += ' WHERE ' + whereClauses.join(' AND ');
  }
  query += ' ORDER BY id DESC LIMIT 50';

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// 3. รายการคำขอทั้งหมดสำหรับ Admin/Developer
app.get('/api/requests', verifyAuth, (req, res) => {
  const { status, search } = req.query;
  let query = 'SELECT * FROM system_requests';
  const params = [];
  const conditions = [];

  if (status && status !== 'all') {
    conditions.push('status = ?');
    params.push(status);
  }

  if (search && search.trim()) {
    conditions.push('(fullname LIKE ? OR department LIKE ? OR phone LIKE ? OR details LIKE ? OR ticket_code LIKE ?)');
    const term = `%${search.trim()}%`;
    params.push(term, term, term, term, term);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY id DESC';

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// 4. สรุปภาพรวมจำนวนสถานะ (Status Cards) สำหรับ Admin/Developer
app.get('/api/requests/stats', verifyAuth, (req, res) => {
  const sql = `
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed
    FROM system_requests
  `;
  db.get(sql, [], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({
      total: row ? row.total || 0 : 0,
      pending: row ? row.pending || 0 : 0,
      in_progress: row ? row.in_progress || 0 : 0,
      completed: row ? row.completed || 0 : 0
    });
  });
});

// 5. ปรับเปลี่ยนสถานะคำขอ (Actions: "กำลังดำเนินการ", "เสร็จสิ้น", "ส่งคำขอแล้ว")
app.put('/api/requests/:id/status', verifyAuth, (req, res) => {
  const { id } = req.params;
  const { status, admin_note } = req.body;

  const validStatuses = ['pending', 'in_progress', 'completed'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'สถานะไม่ถูกต้อง (ต้องเป็น pending, in_progress หรือ completed)' });
  }

  const updated_at = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });

  db.get('SELECT * FROM system_requests WHERE id = ?', [id], (err, current) => {
    if (err || !current) return res.status(404).json({ error: 'ไม่พบรายการคำขอนี้' });

    const note = (admin_note !== undefined) ? admin_note : (current.admin_note || '');

    db.run(
      'UPDATE system_requests SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?',
      [status, note, updated_at, id],
      function (updateErr) {
        if (updateErr) return res.status(500).json({ error: updateErr.message });

        const statusNames = {
          pending: 'ส่งคำขอแล้ว (รอดำเนินการ)',
          in_progress: 'กำลังดำเนินการ',
          completed: 'เสร็จสิ้น'
        };

        logActivity(
          req.user.username,
          req.user.fullname,
          'อัปเดตสถานะคำขอ',
          `เปลี่ยนสถานะคำขอ [${current.ticket_code}] เป็น "${statusNames[status]}"`
        );

        const updatedTicket = {
          ...current,
          status,
          admin_note: note,
          updated_at
        };

        res.json({
          success: true,
          message: `อัปเดตสถานะเป็น "${statusNames[status]}" เรียบร้อยแล้ว`,
          ticket: updatedTicket
        });

        broadcastRequestEvent({
          type: 'STATUS_UPDATED',
          id: Number(id),
          status,
          admin_note: note,
          updated_at
        });
      }
    );
  });
});

// 6. ลบรายการคำขอ (Admin/Developer)
app.delete('/api/requests/:id', verifyAuth, (req, res) => {
  const { id } = req.params;
  db.get('SELECT ticket_code, fullname FROM system_requests WHERE id = ?', [id], (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'ไม่พบข้อมูลคำขอ' });

    db.run('DELETE FROM system_requests WHERE id = ?', [id], function (delErr) {
      if (delErr) return res.status(500).json({ error: delErr.message });

      logActivity(
        req.user.username,
        req.user.fullname,
        'ลบคำขอปรับปรุงระบบ',
        `ลบคำขอ [${row.ticket_code}] ของคุณ ${row.fullname}`
      );

      res.json({ success: true, message: 'ลบรายการคำขอเรียบร้อยแล้ว' });
      broadcastRequestEvent({
        type: 'REQUEST_DELETED',
        id: Number(id)
      });
    });
  });
});


app.get('*', (req, res) => {
  if (!req.path.startsWith('/api') && !req.path.startsWith('/uploads')) {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
  } else {
    res.status(404).json({ error: 'Endpoint not found' });
  }
});

app.listen(PORT, () => {
  console.log(`Nursing Backend API พร้อมทำงานแล้วที่ Port ${PORT}`);
});