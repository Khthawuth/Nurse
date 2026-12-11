/* ================= Admin Core: Storage, API, Auth, Modals, Navigation & Init ================= */

// ================= Safe Storage Polyfill (แก้ปัญหา Edge Tracking Prevention) =================
const memoryStore = {};
const safeStorage = {
  getItem(key) {
try {
  const val = window.localStorage.getItem(key);
  if (val !== null && val !== undefined) return val;
} catch (e) {}
try {
  const val = window.sessionStorage.getItem(key);
  if (val !== null && val !== undefined) return val;
} catch (e) {}
try {
  const m = document.cookie.match(new RegExp('(?:^|; )' + encodeURIComponent(key) + '=([^;]*)'));
  if (m) return decodeURIComponent(m[1]);
} catch (e) {}
return memoryStore[key] || null;
  },
  setItem(key, value) {
memoryStore[key] = String(value);
try { window.localStorage.setItem(key, value); } catch (e) {}
try { window.sessionStorage.setItem(key, value); } catch (e) {}
try {
  document.cookie = encodeURIComponent(key) + '=' + encodeURIComponent(value) + '; path=/; max-age=86400; SameSite=Lax';
} catch (e) {}
  },
  removeItem(key) {
delete memoryStore[key];
try { window.localStorage.removeItem(key); } catch (e) {}
try { window.sessionStorage.removeItem(key); } catch (e) {}
try {
  document.cookie = encodeURIComponent(key) + '=; path=/; max-age=0';
} catch (e) {}
  }
};

// ================= Dynamic API Base URL & Media Resolver =================
function getApiCandidateBases() {
  const protocol = window.location.protocol;
  const host = window.location.hostname;
  const port = window.location.port;
  const pathname = window.location.pathname;
  const candidates = [];

  // 1. เปิดจากไฟล์ตรงๆ
  if (protocol === 'file:' || !host) {
    return ['http://localhost:4000/api', 'http://127.0.0.1:4000/api'];
  }

  // 2. พอร์ต 4000 ตรงๆ
  if (port === '4000') {
    return ['/api'];
  }

  // 3. ผ่าน Apache พอร์ต 80 (เช่น http://172.16.39.7/Nurse/...)
  const frontendIdx = pathname.toLowerCase().indexOf('/frontend');
  if (frontendIdx !== -1) {
    const subPath = pathname.substring(0, frontendIdx);
    if (subPath) candidates.push(`${subPath}/api`);
  }
  candidates.push('/Nurse/api');
  candidates.push('/api');

  if (host === 'localhost' || host === '127.0.0.1') {
    candidates.push('http://localhost:4000/api');
    candidates.push('http://127.0.0.1:4000/api');
  }

  return [...new Set(candidates)];
}

function getApiBaseUrl() {
  try {
    const saved = safeStorage.getItem('nursing_active_api_base');
    if (saved && !saved.includes(':4000')) return saved;
  } catch (e) {}

  const candidates = getApiCandidateBases();
  return candidates[0] || '/Nurse/api';
}

function getUploadsBaseUrl() {
  const apiBase = getApiBaseUrl();
  return apiBase.replace(/\/api\/?$/, '');
}

function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('images/') || url.startsWith('./images/')) {
    return url;
  }
  const uploadsBase = getUploadsBaseUrl();
  if (/^https?:\/\/(localhost|127\.0\.0\.1):4000/i.test(url)) {
    if (uploadsBase === '') {
      return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1):4000/i, '');
    } else {
      return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1):4000/i, uploadsBase);
    }
  }
  if (url.startsWith('/uploads/')) {
    return uploadsBase ? `${uploadsBase}${url}` : url;
  }
  return url;
}

const API_BASE = getApiBaseUrl();
const API_URL = `${API_BASE}/posts`;
const HERO_API_URL = `${API_BASE}/hero-banners`;
const UNITS_API_URL = `${API_BASE}/units`;
const USERS_API_URL = `${API_BASE}/developer/users`;
const LOGS_API_URL = `${API_BASE}/developer/logs`;
const REQUESTS_API_URL = `${API_BASE}/requests`;

let token = safeStorage.getItem('nursing_token');
let role = safeStorage.getItem('nursing_user_role');
let modalActionCallback = null;

if (!token || token === 'undefined' || token === 'null') {
  token = 'admin_session_active';
  safeStorage.setItem('nursing_token', token);
  if (!safeStorage.getItem('nursing_user_name')) {
    safeStorage.setItem('nursing_user_name', 'ผู้พัฒนาระบบหลัก');
    safeStorage.setItem('nursing_user_role', 'developer');
    safeStorage.setItem('nursing_username', 'dev');
  }
}

const currentUserId = safeStorage.getItem('nursing_user_id') || 1;
const currentUsername = safeStorage.getItem('nursing_username') || 'dev';
document.getElementById('current-user-display').innerText = `ผู้ใช้งาน: ${safeStorage.getItem('nursing_user_name') || 'ผู้พัฒนาระบบหลัก'}`;

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function openAlertModal(title, desc, type = 'success', isConfirm = false, onConfirm = null) {
  const modal = document.getElementById('admin-alert-modal');
  const icon = document.getElementById('admin-modal-icon');
  const actions = document.getElementById('admin-modal-actions');

  document.getElementById('admin-modal-title').innerText = title;
  document.getElementById('admin-modal-desc').innerText = desc;

  icon.className = `custom-modal-icon ${type}`;
  if (type === 'success') icon.innerHTML = '<i class="fa-solid fa-circle-check"></i>';
  else if (type === 'error') icon.innerHTML = '<i class="fa-solid fa-circle-xmark"></i>';
  else icon.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';

  if (isConfirm) {
    actions.innerHTML = `
      <button type="button" class="pagination-btn-modern" style="flex:1; justify-content:center;" onclick="closeAdminAlert()">ยกเลิก</button>
      <button type="button" class="custom-modal-btn" style="flex:1; background:#ef4444;" id="btn-admin-confirm-yes">ยืนยัน</button>
    `;
    document.getElementById('btn-admin-confirm-yes').onclick = () => {
      closeAdminAlert();
      if (onConfirm) onConfirm();
    };
  } else {
    actions.innerHTML = `<button type="button" class="custom-modal-btn" onclick="closeAdminAlert()">ตกลง</button>`;
  }

  modal.classList.remove('hidden');
  modal.style.display = 'flex';
}

function closeAdminAlert() {
  const modal = document.getElementById('admin-alert-modal');
  modal.classList.add('hidden');
  modal.style.display = 'none';
  if (modalActionCallback) {
    modalActionCallback();
    modalActionCallback = null;
  }
}

function setBtnRefreshing(btn, isRefreshing) {
  if (!btn) return;
  const icon = btn.querySelector('i');
  if (isRefreshing) {
    btn.disabled = true;
    if (icon) icon.classList.add('fa-spin');
  } else {
    btn.disabled = false;
    if (icon) icon.classList.remove('fa-spin');
  }
}

function toggleAdminSidebar(show) {
  const sidebar = document.querySelector('.admin-sidebar');
  const backdrop = document.getElementById('admin-sidebar-backdrop');
  if (!sidebar) return;

  const isOpen = show !== undefined ? show : !sidebar.classList.contains('open');
  if (isOpen) {
    sidebar.classList.add('open');
    if (backdrop) backdrop.classList.add('show');
    if (window.innerWidth <= 992) {
      document.body.style.overflow = 'hidden';
    }
  } else {
    sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('show');
    document.body.style.overflow = '';
  }
}

window.addEventListener('resize', () => {
  if (window.innerWidth > 992) {
    const sidebar = document.querySelector('.admin-sidebar');
    const backdrop = document.getElementById('admin-sidebar-backdrop');
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('show');
    document.body.style.overflow = '';
  }
});

function switchAdminTab(tabName) {
  if (window.innerWidth <= 992) {
    toggleAdminSidebar(false);
  }
  const tabs = ['posts', 'hero', 'units', 'users', 'logs', 'requests'];
  tabs.forEach(t => {
    const btn = document.getElementById(`tab-btn-${t}`);
    const sec = document.getElementById(`section-${t}-manage`);
    if (btn) btn.classList.toggle('active', t === tabName);
    if (sec) sec.style.display = (t === tabName) ? 'block' : 'none';
  });

  if (tabName === 'posts') loadPosts();
  else if (tabName === 'hero') loadHeroBannersAdmin();
  else if (tabName === 'units') loadAdminUnits();
  else if (tabName === 'users') loadAdminUsers();
  else if (tabName === 'logs') loadAdminLogs();
  else if (tabName === 'requests') loadAdminRequests();
  initAdminRealtimeSync();
}


function updateLiveThaiDate() {
  const el = document.getElementById('live-thai-date');
  if (!el) return;
  const now = new Date();
  const thaiDays = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'];
  const thaiMonths = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  const dayName = thaiDays[now.getDay()];
  const day = now.getDate();
  const month = thaiMonths[now.getMonth()];
  const year = now.getFullYear() + 543;
  const time = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  el.innerHTML = `<i class="fa-regular fa-calendar-days"></i> ${dayName}ที่ ${day} ${month} ${year} • ${time} น.`;
}


function logout() {
  localStorage.clear();
  window.location.href = 'index.html';
}

function initAdminRealtimeSync() {
  // BroadcastChannel listener
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      const bc = new BroadcastChannel('nurse_system_requests');
      bc.onmessage = (evt) => {
        if (evt.data && evt.data.type === 'NEW_REQUEST') {
          loadAdminRequests(false);
          showAdminToast('มีคำขอใหม่ส่งเข้ามาในระบบ', 'info');
        }
      };
    } catch (e) {}
  }

  // SSE listener
  try {
    const evtSource = new EventSource(`${REQUESTS_API_URL}/events`);
    evtSource.onmessage = (evt) => {
      try {
        const payload = JSON.parse(evt.data);
        if (payload.type === 'NEW_REQUEST') {
          loadAdminRequests(false);
          showAdminToast('มีคำขอใหม่ส่งเข้ามาในระบบ', 'info');
        }
      } catch (e) {}
    };
  } catch (e) {}
}

document.addEventListener('DOMContentLoaded', () => {
  updateLiveThaiDate();
  setInterval(updateLiveThaiDate, 30000);
  initModernDropzones();
  loadPosts();
  loadHeroBannersAdmin();
  loadAdminUnits();
  loadAdminUsers();
  loadAdminLogs();
  loadAdminRequests();

  if (window.location.hash === '#requests' || window.location.hash === '#tickets') {
    switchAdminTab('requests');
  } else if (window.location.hash === '#units') {
    switchAdminTab('units');
  }

  // ตรวจสอบ query param เช่น admin.html?unitId=1 เพื่อเปิดโมดอลแก้ไขกลุ่มงานทันที
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const targetUnitId = parseInt(urlParams.get('unitId'), 10);
    if (targetUnitId) {
      switchAdminTab('units');
      setTimeout(() => {
        openEditUnitModal(targetUnitId);
      }, 350);
    }
  } catch (e) {}
});
