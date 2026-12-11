/**
 * กลุ่มการพยาบาล โรงพยาบาลแม่สอด
 * Nursing Division, Mae Sot Hospital
 * Frontend Logic & Interactions (Modern Healthcare Edition)
 */

let allFetchedPosts = [];

// ================= 0. Dynamic API Base URL Configuration & Media Resolver =================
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

function getApiCandidateBases() {
  const protocol = window.location.protocol;
  const host = window.location.hostname;
  const port = window.location.port;
  const pathname = window.location.pathname;
  const candidates = [];

  // 1. ถ้าเปิดจากไฟล์ตรงๆ (file://) หรือไม่มี host ให้ชี้ไปที่ localhost:4000
  if (protocol === 'file:' || !host) {
    return ['http://localhost:4000/api', 'http://127.0.0.1:4000/api'];
  }

  // 2. ถ้าเปิดผ่านพอร์ต 4000 ของ Node.js โดยตรง
  if (port === '4000') {
    return ['/api'];
  }

  // 3. ถ้าเปิดผ่าน Apache พอร์ต 80 (เช่น http://IP/Nurse/frontend/index.html)
  // ต่าง VLAN จะคุยผ่าน Apache พอร์ต 80 เท่านั้น (ห้ามต่อตรงไปที่ 4000)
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

let activeApiBase = null;

async function fetchWithFallback(endpoint, options = {}) {
  if (activeApiBase && !activeApiBase.includes(':4000')) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(`${activeApiBase}${endpoint}`, { ...options, signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) return await res.json();
    } catch (e) {
      activeApiBase = null;
    }
  }

  const uniqueBases = getApiCandidateBases();
  let lastError = null;

  for (const base of uniqueBases) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(`${base}${endpoint}`, { ...options, signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        activeApiBase = base;
        safeStorage.setItem('nursing_active_api_base', base);
        return await res.json();
      }
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError || new Error(`Failed to fetch ${endpoint}`);
}

function getUploadsBaseUrl() {
  const apiBase = activeApiBase || getApiBaseUrl();
  return apiBase.replace(/\/api\/?$/, '');
}

function resolveMediaUrl(url) {
  if (!url) return '';
  // ถ้าเป็น relative path ของ frontend เช่น images/... ให้คงเดิม
  if (url.startsWith('images/') || url.startsWith('./images/')) {
    return url;
  }
  const uploadsBase = getUploadsBaseUrl();
  // ถ้าเป็น full URL ที่ชี้ไปที่ localhost:4000 หรือ 127.0.0.1:4000
  if (/^https?:\/\/(localhost|127\.0\.0\.1):4000/i.test(url)) {
    if (uploadsBase === '') {
      // อยู่บน Production ให้แปลงเป็น relative /uploads/...
      return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1):4000/i, '');
    } else {
      // อยู่บน Local/LAN ให้ชี้ตาม uploadsBase ปัจจุบัน
      return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1):4000/i, uploadsBase);
    }
  }
  // ถ้าเป็น relative path /uploads/...
  if (url.startsWith('/uploads/')) {
    return uploadsBase ? `${uploadsBase}${url}` : url;
  }
  return url;
}

// ================= 1. Modern Compact Dropdown Menu & Mobile Menu =================
function toggleDropdown(menuId) {
  const currentMenu = document.getElementById(menuId);
  if (!currentMenu) return;
  const isOpen = !currentMenu.classList.contains('hidden');
  closeAllDropdowns();
  if (!isOpen) {
    currentMenu.classList.remove('hidden');
    const btn = currentMenu.previousElementSibling;
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }
}

function closeAllDropdowns() {
  document.querySelectorAll('.dropdown-menu, .mega-popup').forEach(p => {
    p.classList.add('hidden');
    const btn = p.previousElementSibling;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  });
}

function toggleMobileMenu() {
  const navLinks = document.querySelector('.nav-links');
  if (navLinks) {
    navLinks.classList.toggle('mobile-open');
  }
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.nav-dropdown')) {
    closeAllDropdowns();
  }
  const navLinks = document.querySelector('.nav-links');
  if (navLinks && navLinks.classList.contains('mobile-open') && !e.target.closest('.mobile-toggle-btn') && !e.target.closest('.nav-dropdown')) {
    navLinks.classList.remove('mobile-open');
  }
});

// ================= 2. วันที่ภาษาไทย & Utilities =================
function formatThaiDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;

  const thaiMonths = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];
  const day = date.getDate();
  const month = thaiMonths[date.getMonth()];
  const year = date.getFullYear() + 543; // พ.ศ.
  return `${day} ${month} ${year}`;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function highlightKeyword(text, keyword) {
  if (!text || !keyword || keyword.trim() === '') return text;
  const escaped = keyword.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  return text.replace(regex, '<mark class="search-highlight-text">$1</mark>');
}

// ================= 3. ดึงข้อมูลข่าวสาร & กิจกรรมหน้าแรก =================
const POSTS_PER_PAGE = 8;
let currentNewsPage = 1;
let currentActivityPage = 1;
let currentNewsSearch = '';
let currentActivitySearch = '';

function getNewsPosts() {
  let list = allFetchedPosts.filter(p => p.category === 'news');
  if (currentNewsSearch && currentNewsSearch.trim() !== '') {
    const q = currentNewsSearch.trim().toLowerCase();
    list = list.filter(p =>
      (p.title && p.title.toLowerCase().includes(q)) ||
      (p.description && p.description.toLowerCase().includes(q))
    );
  }
  return list;
}

function getActivityPosts() {
  let list = allFetchedPosts.filter(p => p.category === 'activity');
  if (currentActivitySearch && currentActivitySearch.trim() !== '') {
    const q = currentActivitySearch.trim().toLowerCase();
    list = list.filter(p =>
      (p.title && p.title.toLowerCase().includes(q)) ||
      (p.description && p.description.toLowerCase().includes(q))
    );
  }
  return list;
}

function handleNewsSearch(keyword) {
  currentNewsSearch = keyword || '';
  const clearBtn = document.getElementById('btn-clear-news-search');
  const resultBar = document.getElementById('news-search-result-bar');

  if (clearBtn) {
    if (currentNewsSearch.trim() !== '') {
      clearBtn.classList.remove('hidden');
    } else {
      clearBtn.classList.add('hidden');
    }
  }

  renderNewsSection(1);

  if (resultBar) {
    if (currentNewsSearch.trim() !== '') {
      const count = getNewsPosts().length;
      resultBar.classList.remove('hidden');
      resultBar.innerHTML = `
        <div>
          <i class="fa-solid fa-magnifying-glass" style="color: var(--primary-600); margin-right: 6px;"></i>
          <span>ผลการค้นหาข่าวสำหรับ:</span> <strong class="search-highlight">"${escapeHtml(currentNewsSearch)}"</strong>
          <span>(พบทั้งหมด <strong>${count}</strong> รายการ)</span>
        </div>
        <button type="button" class="btn-reset-search-chip" onclick="clearNewsSearch()">
          <i class="fa-solid fa-xmark"></i> ล้างการค้นหา
        </button>
      `;
    } else {
      resultBar.classList.add('hidden');
      resultBar.innerHTML = '';
    }
  }
}

function clearNewsSearch() {
  currentNewsSearch = '';
  const input = document.getElementById('news-search-input');
  const clearBtn = document.getElementById('btn-clear-news-search');
  const resultBar = document.getElementById('news-search-result-bar');

  if (input) input.value = '';
  if (clearBtn) clearBtn.classList.add('hidden');
  if (resultBar) {
    resultBar.classList.add('hidden');
    resultBar.innerHTML = '';
  }

  renderNewsSection(1);
}

function handleActivitySearch(keyword) {
  currentActivitySearch = keyword || '';
  const clearBtn = document.getElementById('btn-clear-activity-search');
  const resultBar = document.getElementById('activity-search-result-bar');

  if (clearBtn) {
    if (currentActivitySearch.trim() !== '') {
      clearBtn.classList.remove('hidden');
    } else {
      clearBtn.classList.add('hidden');
    }
  }

  renderActivitySection(1);

  if (resultBar) {
    if (currentActivitySearch.trim() !== '') {
      const count = getActivityPosts().length;
      resultBar.classList.remove('hidden');
      resultBar.innerHTML = `
        <div>
          <i class="fa-solid fa-magnifying-glass" style="color: var(--primary-600); margin-right: 6px;"></i>
          <span>ผลการค้นหากิจกรรมสำหรับ:</span> <strong class="search-highlight">"${escapeHtml(currentActivitySearch)}"</strong>
          <span>(พบทั้งหมด <strong>${count}</strong> รายการ)</span>
        </div>
        <button type="button" class="btn-reset-search-chip" onclick="clearActivitySearch()">
          <i class="fa-solid fa-xmark"></i> ล้างการค้นหา
        </button>
      `;
    } else {
      resultBar.classList.add('hidden');
      resultBar.innerHTML = '';
    }
  }
}

function clearActivitySearch() {
  currentActivitySearch = '';
  const input = document.getElementById('activity-search-input');
  const clearBtn = document.getElementById('btn-clear-activity-search');
  const resultBar = document.getElementById('activity-search-result-bar');

  if (input) input.value = '';
  if (clearBtn) clearBtn.classList.add('hidden');
  if (resultBar) {
    resultBar.classList.add('hidden');
    resultBar.innerHTML = '';
  }

  renderActivitySection(1);
}

async function loadDynamicPosts() {
  const newsGrid = document.getElementById('dynamic-news-grid');
  const activityGrid = document.getElementById('dynamic-activity-grid');

  try {
    allFetchedPosts = await fetchWithFallback('/posts');
    renderNewsSection(1);
    renderActivitySection(1);
  } catch (err) {
    console.warn('โหลดข้อมูลจาก API ไม่สำเร็จ:', err);
    if (newsGrid) {
      newsGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 40px 20px;">
          <i class="fa-solid fa-circle-exclamation" style="color: #f59e0b; font-size: 32px; margin-bottom: 12px; display: block;"></i>
          <p style="color: #64748b;">กำลังเชื่อมต่อระบบฐานข้อมูลข่าวสาร...</p>
        </div>
      `;
    }
    if (activityGrid) {
      activityGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 40px 20px;">
          <i class="fa-solid fa-circle-exclamation" style="color: #f59e0b; font-size: 32px; margin-bottom: 12px; display: block;"></i>
          <p style="color: #64748b;">กำลังเชื่อมต่อระบบฐานข้อมูลกิจกรรม...</p>
        </div>
      `;
    }
  }
}

function renderNewsSection(page = 1) {
  const newsGrid = document.getElementById('dynamic-news-grid');
  const paginationContainer = document.getElementById('news-pagination');
  if (!newsGrid) return;

  const newsList = getNewsPosts();
  currentNewsPage = page;

  if (newsList.length === 0) {
    if (currentNewsSearch.trim() !== '') {
      newsGrid.innerHTML = `
        <div class="empty-search-state" style="grid-column: 1 / -1; text-align: center; padding: 40px 20px;">
          <i class="fa-solid fa-magnifying-glass" style="font-size: 32px; color: #cbd5e1; margin-bottom: 10px; display: block;"></i>
          <h3 style="color: #0f172a; margin-bottom: 6px;">ไม่พบข่าวประชาสัมพันธ์ที่ตรงกับ "${escapeHtml(currentNewsSearch)}"</h3>
          <p style="color: #64748b; margin-bottom: 16px;">ลองตรวจสอบตัวสะกด หรือค้นหาด้วยคำอื่น</p>
          <button type="button" class="btn-outline" onclick="clearNewsSearch()">
            <i class="fa-solid fa-rotate-left"></i> ดูข่าวประชาสัมพันธ์ทั้งหมด
          </button>
        </div>
      `;
    } else {
      newsGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 40px 20px;">
          <i class="fa-solid fa-newspaper" style="font-size: 32px; color: #cbd5e1; margin-bottom: 10px; display: block;"></i>
          <p style="color: #64748b;">ยังไม่มีข่าวประชาสัมพันธ์ในขณะนี้</p>
        </div>
      `;
    }
    if (paginationContainer) paginationContainer.innerHTML = '';
    return;
  }

  const totalPages = Math.ceil(newsList.length / POSTS_PER_PAGE);
  if (currentNewsPage > totalPages) currentNewsPage = totalPages;
  if (currentNewsPage < 1) currentNewsPage = 1;

  const startIndex = (currentNewsPage - 1) * POSTS_PER_PAGE;
  const pageItems = newsList.slice(startIndex, startIndex + POSTS_PER_PAGE);

  newsGrid.innerHTML = '';
  pageItems.forEach((item, index) => {
    newsGrid.innerHTML += createCardHtml(item, currentNewsSearch, index);
  });

  if (paginationContainer) {
    paginationContainer.innerHTML = createPaginationHtml('news', totalPages, currentNewsPage);
  }

  initScrollReveal();
}

function renderActivitySection(page = 1) {
  const activityGrid = document.getElementById('dynamic-activity-grid');
  const paginationContainer = document.getElementById('activity-pagination');
  if (!activityGrid) return;

  const activityList = getActivityPosts();
  currentActivityPage = page;

  if (activityList.length === 0) {
    if (currentActivitySearch.trim() !== '') {
      activityGrid.innerHTML = `
        <div class="empty-search-state" style="grid-column: 1 / -1; text-align: center; padding: 40px 20px;">
          <i class="fa-solid fa-magnifying-glass" style="font-size: 32px; color: #cbd5e1; margin-bottom: 10px; display: block;"></i>
          <h3 style="color: #0f172a; margin-bottom: 6px;">ไม่พบกิจกรรมที่ตรงกับ "${escapeHtml(currentActivitySearch)}"</h3>
          <p style="color: #64748b; margin-bottom: 16px;">ลองตรวจสอบตัวสะกด หรือค้นหาด้วยคำอื่น</p>
          <button type="button" class="btn-outline" onclick="clearActivitySearch()">
            <i class="fa-solid fa-rotate-left"></i> ดูกิจกรรมทั้งหมด
          </button>
        </div>
      `;
    } else {
      activityGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 40px 20px;">
          <i class="fa-solid fa-calendar-check" style="font-size: 32px; color: #cbd5e1; margin-bottom: 10px; display: block;"></i>
          <p style="color: #64748b;">ยังไม่มีกิจกรรมในขณะนี้</p>
        </div>
      `;
    }
    if (paginationContainer) paginationContainer.innerHTML = '';
    return;
  }

  const totalPages = Math.ceil(activityList.length / POSTS_PER_PAGE);
  if (currentActivityPage > totalPages) currentActivityPage = totalPages;
  if (currentActivityPage < 1) currentActivityPage = 1;

  const startIndex = (currentActivityPage - 1) * POSTS_PER_PAGE;
  const pageItems = activityList.slice(startIndex, startIndex + POSTS_PER_PAGE);

  activityGrid.innerHTML = '';
  pageItems.forEach((item, index) => {
    activityGrid.innerHTML += createCardHtml(item, currentActivitySearch, index);
  });

  if (paginationContainer) {
    paginationContainer.innerHTML = createPaginationHtml('activity', totalPages, currentActivityPage);
  }

  initScrollReveal();
}

function createPaginationHtml(type, totalPages, currentPage) {
  if (totalPages <= 1) return '';

  let html = `<nav class="pagination-wrapper" aria-label="การแบ่งหน้า" style="display:flex; justify-content:center; gap:8px; margin-top:30px;">`;

  const isFirst = currentPage === 1;
  html += `
    <button type="button" class="pagination-btn prev-btn" ${isFirst ? 'disabled' : ''} 
      onclick="goToPage('${type}', ${currentPage - 1})" aria-label="หน้าก่อนหน้า">
      <i class="fa-solid fa-chevron-left"></i> ก่อนหน้า
    </button>
  `;

  for (let p = 1; p <= totalPages; p++) {
    const isActive = p === currentPage;
    html += `
      <button type="button" class="pagination-btn num-btn ${isActive ? 'active' : ''}" 
        onclick="goToPage('${type}', ${p})" aria-label="หน้าที่ ${p}" ${isActive ? 'aria-current="page"' : ''}>
        ${p}
      </button>
    `;
  }

  const isLast = currentPage === totalPages;
  html += `
    <button type="button" class="pagination-btn next-btn" ${isLast ? 'disabled' : ''} 
      onclick="goToPage('${type}', ${currentPage + 1})" aria-label="หน้าถัดไป">
      ถัดไป <i class="fa-solid fa-chevron-right"></i>
    </button>
  `;

  html += `</nav>`;
  return html;
}

function goToPage(type, targetPage) {
  if (type === 'news') {
    renderNewsSection(targetPage);
    const section = document.getElementById('news-section');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (type === 'activity') {
    renderActivitySection(targetPage);
    const section = document.getElementById('activities-section');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function createCardHtml(item, searchKeyword = '', index = 0) {
  const isNews = item.category === 'news';
  const categoryLabel = isNews ? 'ข่าวประชาสัมพันธ์' : 'กิจกรรม';
  const dateFormatted = formatThaiDate(item.created_at);
  const fallbackImg = isNews ? 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?w=500&auto=format&fit=crop&q=80' : 'images/welcome-hero.jpg';

  const safeTitle = escapeHtml(item.title || '');
  const safeDesc = escapeHtml(item.description || '');

  const displayTitle = searchKeyword ? highlightKeyword(safeTitle, searchKeyword) : safeTitle;
  const displayDesc = searchKeyword ? highlightKeyword(safeDesc, searchKeyword) : safeDesc;

  const delaySec = ((index % 4) * 0.08).toFixed(2);

  return `
    <article class="news-card reveal-bounce" style="animation-delay: ${delaySec}s;">
      ${item.is_pinned ? `
        <div class="pinned-badge" style="position:absolute; top:12px; left:12px; background:#ea580c; color:#fff; font-size:11px; font-weight:700; padding:3px 10px; border-radius:50px; z-index:2; box-shadow:0 2px 6px rgba(0,0,0,0.2);">
          <i class="fa-solid fa-thumbtack"></i> ปักหมุด
        </div>` : ''}
      <div class="card-media">
        <img src="${resolveMediaUrl(item.image_url) || fallbackImg}" 
             alt="${safeTitle}" 
             loading="lazy" 
             onerror="this.onerror=null; this.src='${fallbackImg}';">
        <span class="category-tag">${categoryLabel}</span>
      </div>
      <div class="card-body">
        <div class="card-meta">
          <span><i class="fa-regular fa-calendar"></i> ${dateFormatted}</span>
          <span class="post-view-count" data-post-views="${item.id}" title="จำนวนผู้เข้าชม">
            <i class="fa-regular fa-eye"></i> ${Number(item.views || 0).toLocaleString('th-TH')} ครั้ง
          </span>
        </div>
        <h4 class="card-title">${displayTitle}</h4>
        <p class="card-text">${displayDesc}</p>
        <button type="button" class="card-link-btn" onclick="openPostDetail(event, ${item.id})">
          อ่านรายละเอียด <i class="fa-solid fa-arrow-right"></i>
        </button>
      </div>
    </article>
  `;
}

// ================= 4. Modal อ่านต่อ & Photo Gallery =================
let currentModalImages = [];
let currentLightboxIndex = 0;

function openPostDetail(event, id) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }

  const post = allFetchedPosts.find(p => p.id == id);
  if (!post) return;

  const modalTitle = document.getElementById('modal-title');
  const modalImg = document.getElementById('modal-img');
  const modalGallery = document.getElementById('modal-gallery');
  const modalText = document.getElementById('modal-text');

  if (modalTitle) modalTitle.innerText = post.title;

  currentModalImages = [];
  if (post.gallery_urls) {
    try {
      const parsed = JSON.parse(post.gallery_urls);
      if (Array.isArray(parsed) && parsed.length > 0) {
        currentModalImages = parsed.map(u => resolveMediaUrl(u));
      }
    } catch (e) {
      console.warn('แปลงข้อมูล gallery_urls ไม่สำเร็จ:', e);
    }
  }
  if (currentModalImages.length === 0 && post.image_url) {
    currentModalImages = [resolveMediaUrl(post.image_url)];
  }

  const fallbackImg = post.category === 'news' ? 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?w=800&auto=format&fit=crop&q=80' : 'images/welcome-hero.jpg';
  const mainImgUrl = currentModalImages.length > 0 ? currentModalImages[0] : fallbackImg;

  if (modalImg) {
    modalImg.src = mainImgUrl;
    modalImg.onerror = () => { modalImg.src = fallbackImg; };
  }

  if (modalGallery) {
    if (currentModalImages.length > 1) {
      modalGallery.classList.remove('hidden');
      modalGallery.innerHTML = '';

      const maxThumbnails = 4;
      const displayCount = Math.min(currentModalImages.length, maxThumbnails);

      for (let i = 0; i < displayCount; i++) {
        const imgUrl = currentModalImages[i];
        const isLastThumb = (i === maxThumbnails - 1) && (currentModalImages.length > maxThumbnails);
        const remainingCount = currentModalImages.length - maxThumbnails + 1;

        const thumbItem = document.createElement('div');
        thumbItem.className = `gallery-thumb-item ${i === 0 ? 'active-thumb' : ''}`;
        thumbItem.onclick = () => openLightbox(i);

        thumbItem.innerHTML = `
          <img src="${imgUrl}" alt="รูปภาพที่ ${i + 1}" loading="lazy" onerror="this.src='${fallbackImg}'">
          ${isLastThumb ? `<div class="gallery-more-overlay">+${remainingCount} ภาพ</div>` : ''}
        `;
        modalGallery.appendChild(thumbItem);
      }
    } else {
      modalGallery.classList.add('hidden');
      modalGallery.innerHTML = '';
    }
  }

  const initialViews = Number(post.views || 0);
  const metaHtml = `
    <div class="modal-post-meta">
      <span><i class="fa-regular fa-calendar"></i> ${formatThaiDate(post.created_at)}</span>
      <span class="post-view-count" data-post-views="${post.id}">
        <i class="fa-regular fa-eye"></i> ${initialViews.toLocaleString('th-TH')} ครั้ง
      </span>
    </div>
  `;
  let descHtml = `${metaHtml}<div style="white-space: pre-wrap; line-height: 1.85;">${escapeHtml(post.description || '')}</div>`;
  if (post.file_url) {
    const resolvedFileUrl = resolveMediaUrl(post.file_url);
    descHtml += `
      <div style="margin-top: 24px; padding: 16px 20px; background: #fff7ed; border: 1.5px dashed #fb923c; border-radius: 12px;">
        <strong style="color: #c2410c; display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
          <i class="fa-solid fa-paperclip"></i> เอกสารแนบสำหรับดาวน์โหลด:
        </strong>
        <a href="${resolvedFileUrl}" target="_blank" rel="noopener noreferrer" style="display: inline-flex; align-items: center; gap: 8px; background: #ea580c; color: white; padding: 9px 18px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px;">
          <i class="fa-solid fa-file-pdf"></i> คลิกเพื่อเปิดดู / ดาวน์โหลดเอกสารแนบ
        </a>
      </div>
    `;
  }

  if (modalText) modalText.innerHTML = descHtml;

  const modal = document.getElementById('news-modal');
  if (modal) modal.classList.remove('hidden');

  incrementPostView(post.id);
}

async function incrementPostView(id) {
  try {
    const data = await fetchWithFallback(`/posts/${id}/view`, { method: 'POST' });
    if (data && typeof data.views !== 'undefined') {
      const updatedViews = Number(data.views || 0);
      const post = allFetchedPosts.find(p => p.id == id);
      if (post) post.views = updatedViews;

      document.querySelectorAll(`[data-post-views="${id}"]`).forEach(el => {
        el.innerHTML = `<i class="fa-regular fa-eye"></i> ${updatedViews.toLocaleString('th-TH')} ครั้ง`;
      });
    }
  } catch (err) {
    console.warn('ไม่สามารถบันทึกยอดเข้าชมข่าวได้:', err.message);
  }
}

function openLightboxCurrent() {
  openLightbox(0);
}

// ================= 4.5 Fullscreen Lightbox Viewer =================
function openLightbox(index = 0) {
  if (!currentModalImages || currentModalImages.length === 0) return;
  currentLightboxIndex = index;

  const lightbox = document.getElementById('lightbox-modal');
  const lightboxImg = document.getElementById('lightbox-img');
  const counter = document.getElementById('lightbox-counter');
  const prevBtn = document.querySelector('.lightbox-prev');
  const nextBtn = document.querySelector('.lightbox-next');

  if (lightboxImg) lightboxImg.src = currentModalImages[currentLightboxIndex];
  if (counter) counter.innerText = `${currentLightboxIndex + 1} / ${currentModalImages.length}`;

  if (prevBtn) prevBtn.disabled = currentModalImages.length <= 1;
  if (nextBtn) nextBtn.disabled = currentModalImages.length <= 1;

  if (lightbox) lightbox.classList.remove('hidden');

  document.removeEventListener('keydown', handleLightboxKeydown);
  document.addEventListener('keydown', handleLightboxKeydown);
}

function closeLightbox(event) {
  if (!event || event.target.id === 'lightbox-modal' || event.target.classList.contains('lightbox-close-btn') || event.key === 'Escape') {
    const lightbox = document.getElementById('lightbox-modal');
    if (lightbox) lightbox.classList.add('hidden');
    document.removeEventListener('keydown', handleLightboxKeydown);
  }
}

function prevLightboxImage(event) {
  if (event) event.stopPropagation();
  if (currentModalImages.length <= 1) return;
  currentLightboxIndex = (currentLightboxIndex - 1 + currentModalImages.length) % currentModalImages.length;
  updateLightboxView();
}

function nextLightboxImage(event) {
  if (event) event.stopPropagation();
  if (currentModalImages.length <= 1) return;
  currentLightboxIndex = (currentLightboxIndex + 1) % currentModalImages.length;
  updateLightboxView();
}

function updateLightboxView() {
  const lightboxImg = document.getElementById('lightbox-img');
  const counter = document.getElementById('lightbox-counter');
  if (lightboxImg) {
    lightboxImg.src = currentModalImages[currentLightboxIndex];
  }
  if (counter) {
    counter.innerText = `${currentLightboxIndex + 1} / ${currentModalImages.length}`;
  }
}

function handleLightboxKeydown(e) {
  if (e.key === 'Escape') closeLightbox(e);
  else if (e.key === 'ArrowLeft') prevLightboxImage();
  else if (e.key === 'ArrowRight') nextLightboxImage();
}

function closeNewsModal(event) {
  if (!event || event.target.id === 'news-modal' || event.target.closest('.btn-close-modal') || event.target.closest('.btn-back')) {
    const modal = document.getElementById('news-modal');
    if (modal) modal.classList.add('hidden');
  }
}

// ================= 5. ดูทั้งหมด =================
function openAllModal(category) {
  closeAllDropdowns();
  const targetCategory = category === 'activity' ? 'activity' : 'news';
  window.location.href = `all-posts.html?type=${targetCategory}`;
}

function closeAllModal(event) {
  if (!event || event.target.id === 'view-all-modal' || event.target.closest('.btn-close-modal') || event.target.closest('.btn-back')) {
    const modal = document.getElementById('view-all-modal');
    if (modal) modal.classList.add('hidden');
  }
}

// ================= 6. ตรวจสอบสถานะการล็อกอิน =================
function checkNavUserStatus() {
  const token = safeStorage.getItem('nursing_token');
  const loginBtn = document.getElementById('nav-login-link');

  if (token && loginBtn) {
    loginBtn.innerHTML = '<i class="fa-solid fa-gauge-high"></i> จัดการข้อมูล (Admin)';
    loginBtn.href = 'admin.html';
  }
}

// ================= 7. Scroll Reveal & Interaction =================
let scrollRevealObserver = null;

function initScrollReveal() {
  document.body.classList.add('js-enabled');
  const selector = '.reveal-on-scroll, .reveal-bounce, .reveal-scale, .reveal-stagger';

  if (!('IntersectionObserver' in window)) {
    document.querySelectorAll(selector).forEach(el => el.classList.add('is-visible'));
    return;
  }

  if (!scrollRevealObserver) {
    scrollRevealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          scrollRevealObserver.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.01,
      rootMargin: '120px 0px 120px 0px'
    });
  }

  document.querySelectorAll(selector).forEach(el => {
    if (!el.classList.contains('is-visible')) {
      scrollRevealObserver.observe(el);
    }
  });
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function initScrollInteractions() {
  const progressBar = document.getElementById('scroll-progress-bar');
  const backToTopBtn = document.getElementById('back-to-top-btn');
  const mainHeader = document.querySelector('.navbar-wrapper') || document.getElementById('main-header');
  const quickSidebar = document.getElementById('floating-quick-sidebar');

  const onScroll = () => {
    const winScroll = document.documentElement.scrollTop || document.body.scrollTop;
    const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;

    if (progressBar) {
      const scrolled = height > 0 ? (winScroll / height) * 100 : 0;
      progressBar.style.width = scrolled + '%';
    }

    // Scroll Animation Effect: แถบเมนู Navbar ด้านบนย่อขนาดและลอยเด่นขึ้นมาเมื่อเลื่อนหน้าจอ (สไตล์รูปที่ 1)
    if (mainHeader) {
      if (winScroll > 30) {
        mainHeader.classList.add('is-scrolled');
      } else {
        mainHeader.classList.remove('is-scrolled');
      }
    }

    // Floating Quick Sidebar: แถบเมนูลัดด้านข้างขยับเลื่อนเข้ามาแสดงเมื่อเลื่อนหน้าจอลงมา
    if (quickSidebar) {
      if (winScroll > 200) {
        quickSidebar.classList.add('is-visible');
      } else {
        quickSidebar.classList.remove('is-visible');
      }
    }

    if (backToTopBtn) {
      if (winScroll > 320) {
        backToTopBtn.classList.add('is-visible');
      } else {
        backToTopBtn.classList.remove('is-visible');
      }
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// ================= 7.5 ระบบสไลเดอร์แบนเนอร์หน้าแรก (Hero Carousel) =================
let heroCurrentSlide = 0;
let heroSlideCount = 0;
let heroAutoSlideTimer = null;
let heroBannersData = [];

async function loadHeroBannerSlider() {
  const track = document.getElementById('hero-carousel-track');
  if (!track) return;

  try {
    const banners = await fetchWithFallback('/hero-banners');
    if (Array.isArray(banners) && banners.length > 0) {
      heroBannersData = banners;
    }
  } catch (err) {
    console.debug('โหลดแบนเนอร์จาก API ไม่สำเร็จ ใช้ค่าเริ่มต้น:', err);
  }

  if (!heroBannersData || heroBannersData.length === 0) {
    heroBannersData = [
      {
        id: 1,
        title: '',
        subtitle: '',
        image_url: 'images/welcome-hero.jpg',
        link_url: ''
      }
    ];
  }

  renderHeroSlides(heroBannersData);
  setupHeroCarouselControls();
}

function renderHeroSlides(banners) {
  const track = document.getElementById('hero-carousel-track');
  const dotsContainer = document.getElementById('hero-carousel-dots');
  const prevBtn = document.getElementById('hero-carousel-prev');
  const nextBtn = document.getElementById('hero-carousel-next');

  if (!track) return;

  heroSlideCount = banners.length;
  heroCurrentSlide = 0;

  track.innerHTML = banners.map((b, idx) => {
    const hasLink = b.link_url && b.link_url.trim() !== '';
    const clickAttr = hasLink ? `onclick="window.location.href='${escapeHtml(b.link_url)}'"` : '';
    const classHasLink = hasLink ? 'has-link' : '';

    const hasCaption = (b.title && b.title.trim()) || (b.subtitle && b.subtitle.trim());
    let captionHtml = '';
    if (hasCaption) {
      captionHtml = `
        <div class="hero-slide-caption">
          ${b.tag ? `<span class="hero-slide-tag"><i class="fa-solid fa-award"></i> ${escapeHtml(b.tag)}</span>` : ''}
          ${b.title ? `<h2 class="hero-slide-title">${escapeHtml(b.title)}</h2>` : ''}
          ${b.subtitle ? `<p class="hero-slide-subtitle">${escapeHtml(b.subtitle)}</p>` : ''}
        </div>
      `;
    }

    return `
      <div class="hero-slide ${classHasLink}" ${clickAttr} role="group" aria-roledescription="slide" aria-label="สไลด์ที่ ${idx + 1} จาก ${banners.length}">
        <img src="${escapeHtml(resolveMediaUrl(b.image_url))}" alt="${escapeHtml(b.title || 'แบนเนอร์ประชาสัมพันธ์ โรงพยาบาลแม่สอด')}" class="hero-slide-img" onerror="this.src='images/welcome-hero.jpg'">
        ${captionHtml}
      </div>
    `;
  }).join('');

  if (dotsContainer) {
    if (heroSlideCount <= 1) {
      dotsContainer.classList.add('hidden');
    } else {
      dotsContainer.classList.remove('hidden');
      dotsContainer.innerHTML = banners.map((_, idx) => `
        <button type="button" class="hero-dot ${idx === 0 ? 'active' : ''}" onclick="goToHeroSlide(${idx})" aria-label="ไปยังสไลด์ที่ ${idx + 1}"></button>
      `).join('');
    }
  }

  if (prevBtn && nextBtn) {
    if (heroSlideCount <= 1) {
      prevBtn.classList.add('hidden');
      nextBtn.classList.add('hidden');
    } else {
      prevBtn.classList.remove('hidden');
      nextBtn.classList.remove('hidden');
    }
  }

  updateHeroCarouselView();
}

function updateHeroCarouselView() {
  const track = document.getElementById('hero-carousel-track');
  const dots = document.querySelectorAll('.hero-dot');
  const slides = document.querySelectorAll('.hero-slide');

  if (track) {
    track.style.transform = `translateX(-${heroCurrentSlide * 100}%)`;
  }

  slides.forEach((slide, idx) => {
    if (idx === heroCurrentSlide) {
      slide.classList.add('active');
    } else {
      slide.classList.remove('active');
    }
  });

  dots.forEach((dot, idx) => {
    if (idx === heroCurrentSlide) {
      dot.classList.add('active');
    } else {
      dot.classList.remove('active');
    }
  });
}

function moveHeroSlide(direction) {
  if (heroSlideCount <= 1) return;
  heroCurrentSlide = (heroCurrentSlide + direction + heroSlideCount) % heroSlideCount;
  updateHeroCarouselView();
  restartHeroAutoSlide();
}

function goToHeroSlide(index) {
  if (index < 0 || index >= heroSlideCount) return;
  heroCurrentSlide = index;
  updateHeroCarouselView();
  restartHeroAutoSlide();
}

function startHeroAutoSlide() {
  if (heroSlideCount <= 1) return;
  stopHeroAutoSlide();
  heroAutoSlideTimer = setInterval(() => {
    heroCurrentSlide = (heroCurrentSlide + 1) % heroSlideCount;
    updateHeroCarouselView();
  }, 3000);
}

function stopHeroAutoSlide() {
  if (heroAutoSlideTimer) {
    clearInterval(heroAutoSlideTimer);
    heroAutoSlideTimer = null;
  }
}

function restartHeroAutoSlide() {
  stopHeroAutoSlide();
  startHeroAutoSlide();
}

function setupHeroCarouselControls() {
  const container = document.getElementById('hero-carousel-card');
  if (!container) return;

  container.addEventListener('mouseenter', stopHeroAutoSlide);
  container.addEventListener('mouseleave', startHeroAutoSlide);

  let touchStartX = 0;
  let touchEndX = 0;

  container.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
  }, { passive: true });

  container.addEventListener('touchend', (e) => {
    touchEndX = e.changedTouches[0].screenX;
    const diff = touchStartX - touchEndX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) {
        moveHeroSlide(1);
      } else {
        moveHeroSlide(-1);
      }
    }
  }, { passive: true });

  startHeroAutoSlide();
}

// ================= 7.6 แถบเมนูลัด Floating Quick Sidebar ด้านข้างจอ (ลอยขยับเมื่อเลื่อนหน้าจอ) =================
function initFloatingSidebar() {
  if (document.getElementById('floating-quick-sidebar')) return;

  const sidebar = document.createElement('aside');
  sidebar.className = 'floating-quick-sidebar';
  sidebar.id = 'floating-quick-sidebar';
  sidebar.setAttribute('aria-label', 'แถบเมนูลัดด่วน');

  sidebar.innerHTML = `
    <div class="sidebar-pill-card">
      <div class="sidebar-pill-header">
        <span class="sidebar-pill-dot"></span>
        <span class="sidebar-pill-title">เมนูลัด</span>
      </div>
      <div class="sidebar-pill-items">
        <a href="index.html" class="sidebar-pill-btn" data-tooltip="หน้าแรก">
          <i class="fa-solid fa-house"></i>
        </a>
        <a href="structure.html" class="sidebar-pill-btn" data-tooltip="หน่วยงานภายใน">
          <i class="fa-solid fa-hospital-user"></i>
        </a>
        <a href="calendar.html" class="sidebar-pill-btn" data-tooltip="ปฏิทินกิจกรรม">
          <i class="fa-solid fa-calendar-alt"></i>
        </a>
        <a href="system-request.html" class="sidebar-pill-btn" data-tooltip="ติดต่อเรา / ส่งคำร้อง">
          <i class="fa-solid fa-comments"></i>
        </a>
        <button type="button" class="sidebar-pill-btn btn-to-top" onclick="scrollToTop()" data-tooltip="เลื่อนขึ้นบนสุด">
          <i class="fa-solid fa-arrow-up"></i>
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(sidebar);
}

// ================= 7.7 เอฟเฟกต์แคปซูลเมนูนำทาง (Dynamic Pill Hover Effect) =================
function initNavPillIndicator() {
  const navLinks = document.querySelector('.nav-links');
  if (!navLinks) return;

  const navBtns = navLinks.querySelectorAll('.nav-btn');
  navBtns.forEach(btn => {
    btn.addEventListener('mouseenter', () => {
      btn.style.transform = 'translateY(-2px)';
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.transform = '';
    });
  });
}

// ================= 7.8 น้องพยาบาลผู้ช่วยแนะนำหน้าเว็บ (Floating Nurse Mascot) =================
function initNurseMascot() {
  if (document.getElementById('nurse-mascot-widget')) return;

  const pageName = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();

  const pageTips = {
    'index.html': [
      'อยากเช็กดวงวันนี้ไหมคะ? คลิกที่หนูเพื่อ "ดูดวงพลิกชะตา" ไพ่ยิปซีแม่นๆ ได้เลย ✨🔮',
      'สวัสดีค่ะ! ยินดีต้อนรับสู่กลุ่มการพยาบาล รพ.แม่สอด คลิกดูเมนูลัดหรือเปิดไพ่ยิปซีได้นะคะ 💜',
      'ดูดวงไพ่ยิปซีได้ฟรี ไม่จำกัดรอบ! คลิกที่ตัวหนูแล้วเลือก "ดูดวงพลิกชะตา" เลยค่ะ 🃏✨'
    ],
    'tarot.html': [
      'ตั้งจิตอธิษฐานให้สงบ แล้วเลือกไพ่ที่ดึงดูดใจคุณมากที่สุดได้เลยค่ะ 🔮✨',
      'สามารถสับไพ่และเปิดดูดวงใหม่ได้ไม่จำกัดรอบเลยนะคะ ขอให้มีแต่เรื่องดีๆ ค่ะ 💜'
    ],
    'calendar.html': [
      'หน้านี้แสดงปฏิทินกิจกรรมและการอบรมค่ะ แวะคลิกที่หนูไป "ดูดวงพลิกชะตา" พักสมองได้นะคะ 🔮',
      'คลิกที่หนูเพื่อเปิดไพ่ยิปซีเช็กดวงวันนี้ได้เลยค่ะ ✨'
    ],
    'structure.html': [
      'สำรวจ 16 กลุ่มงานการพยาบาลได้ที่นี่ค่ะ หรือคลิกที่หนูไป "ดูดวงพลิกชะตา" ก็ได้นะคะ 🔮',
      'คลิกที่ตัวหนูเพื่อเปิดเมนูลัดและกิจกรรมดูดวงไพ่ยิปซีได้เลยค่ะ ✨'
    ],
    'unit-detail.html': [
      'กำลังดูข้อมูลหน่วยงานอยู่ค่ะ แวะคลิกที่หนูไปเปิดไพ่ "ดูดวงพลิกชะตา" ได้นะคะ 🔮',
      'คลิกที่หนูเพื่อดูเมนูลัดไปยังหน่วยงาน 16 กลุ่มงาน หรือข่าวสารทั้งหมดได้ค่ะ 💜'
    ],
    'all-posts.html': [
      'รวมข่าวสารและกิจกรรมทั้งหมดอยู่ที่นี่ค่ะ คลิกที่หนูเพื่อไป "ดูดวงพลิกชะตา" ได้นะคะ 🔮✨',
      'อยากรู้ดวงการงาน การเงิน ความรัก วันนี้ไหมคะ? คลิกที่หนูเลยค่ะ 🃏'
    ],
    'system-request.html': [
      'แจ้งขอใช้ระบบได้ที่หน้านี้ค่ะ เสร็จแล้วแวะคลิกที่หนูไป "ดูดวงพลิกชะตา" ได้นะคะ 🔮'
    ],
    'vision.html': [
      'ร่วมเรียนรู้วิสัยทัศน์องค์กรของเราค่ะ หรือคลิกที่หนูเพื่อลอง "ดูดวงพลิกชะตา" นะคะ 🔮✨'
    ],
    'strategy.html': [
      'ดูแผนยุทธศาสตร์ได้ที่นี่ค่ะ แวะคลิกที่หนูไปเปิดไพ่ยิปซีเช็กดวงวันนี้ได้นะคะ 🔮'
    ],
    'roles.html': [
      'ดูบทบาทหน้าที่กลุ่มการพยาบาลค่ะ หรือคลิกที่หนูเพื่อไป "ดูดวงพลิกชะตา" ได้เลย 🔮✨'
    ]
  };

  const tips = pageTips[pageName] || [
    'อยากรู้ดวงวันนี้ไหมคะ? คลิกที่หนูเพื่อ "ดูดวงพลิกชะตา" ไพ่ยิปซีได้เลยค่ะ 🔮✨',
    'คลิกที่หนูเพื่อเปิดเมนูลัดและกิจกรรมดูดวงไพ่ยิปซีฟรี ไม่จำกัดรอบค่ะ 💜'
  ];

  const widget = document.createElement('div');
  widget.id = 'nurse-mascot-widget';
  widget.className = 'nurse-mascot-widget';
  widget.setAttribute('aria-label', 'ผู้ช่วยแนะนำหน้าเว็บ น้องพยาบาลแม่สอด');

  let isMinimized = false;
  try {
    isMinimized = sessionStorage.getItem('nurseMascotMinimized') === '1';
  } catch (e) {}
  if (isMinimized) {
    widget.classList.add('is-minimized');
  }

  widget.innerHTML = `
    <div class="mascot-menu-panel is-hidden" id="mascot-menu-panel" role="dialog" aria-label="เมนูลัดแนะนำหน้าเว็บ">
      <div class="mascot-menu-header">
        <div class="mascot-menu-title">
          <i class="fa-solid fa-heart"></i>
          <span>น้องพยาบาลช่วยนำทาง</span>
        </div>
        <button type="button" class="mascot-menu-close" id="mascot-menu-close" aria-label="ปิดเมนูลัด">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
      <div class="mascot-menu-list">
        <a href="structure.html" class="mascot-menu-link">
          <span class="mascot-menu-icon"><i class="fa-solid fa-hospital-user"></i></span>
          <span>หน่วยงาน 16 กลุ่มงาน</span>
        </a>
        <a href="all-posts.html" class="mascot-menu-link">
          <span class="mascot-menu-icon"><i class="fa-solid fa-newspaper"></i></span>
          <span>ข่าวสารและกิจกรรมทั้งหมด</span>
        </a>
        <a href="tarot.html" class="mascot-menu-link mascot-menu-link--tarot">
          <span class="mascot-menu-icon"><i class="fa-solid fa-wand-magic-sparkles"></i></span>
          <span>ดูดวงพลิกชะตา</span>
          <span class="mascot-menu-badge">ไพ่ยิปซี</span>
        </a>
      </div>
    </div>

    <div class="mascot-bubble" id="mascot-bubble" title="คลิกเพื่อดูคำแนะนำถัดไป">
      <button type="button" class="mascot-bubble-close" id="mascot-bubble-close" aria-label="ซ่อนข้อความแนะนำ">
        <i class="fa-solid fa-xmark"></i>
      </button>
      <div class="mascot-bubble-tag">
        <i class="fa-solid fa-wand-magic-sparkles"></i> น้องพยาบาลแนะนำ
      </div>
      <p class="mascot-bubble-text" id="mascot-bubble-text">${tips[0]}</p>
    </div>

    <div class="mascot-character-wrap" id="mascot-character-wrap">
      <button type="button" class="mascot-hide-btn" id="mascot-hide-btn" title="พับเก็บน้องพยาบาล" aria-label="พับเก็บน้องพยาบาล">
        <i class="fa-solid fa-minus"></i>
      </button>
      <span class="mascot-heart" aria-hidden="true"><i class="fa-solid fa-heart"></i></span>
      <span class="mascot-sparkle sp-1" aria-hidden="true">✦</span>
      <span class="mascot-sparkle sp-2" aria-hidden="true"><i class="fa-solid fa-star"></i></span>
      <span class="mascot-sparkle sp-3" aria-hidden="true">✦</span>
      <button type="button" class="mascot-character-btn" id="mascot-character-btn" aria-label="เปิดเมนูลัดน้องพยาบาล">
        <img src="images/nurse-mascot.png" alt="น้องพยาบาลกลุ่มการพยาบาล โรงพยาบาลแม่สอด" class="mascot-img" loading="lazy">
      </button>
    </div>

    <button type="button" class="mascot-minimized-btn" id="mascot-minimized-btn" aria-label="เรียกน้องพยาบาลกลับมา">
      <img src="images/nurse-mascot.png" alt="น้องพยาบาล" class="mascot-minimized-avatar">
      <span>น้องพยาบาล 💜</span>
    </button>
  `;

  document.body.appendChild(widget);
  if (typeof window.mountThemeSwitcherInMascot === 'function') {
    window.mountThemeSwitcherInMascot();
  }

  const bubble = document.getElementById('mascot-bubble');
  const bubbleText = document.getElementById('mascot-bubble-text');
  const bubbleClose = document.getElementById('mascot-bubble-close');
  const menuPanel = document.getElementById('mascot-menu-panel');
  const menuClose = document.getElementById('mascot-menu-close');
  const charWrap = document.getElementById('mascot-character-wrap');
  const charBtn = document.getElementById('mascot-character-btn');
  const hideBtn = document.getElementById('mascot-hide-btn');
  const restoreBtn = document.getElementById('mascot-minimized-btn');

  let tipIndex = 0;
  let bubbleDismissed = false;

  const setTip = (idx) => {
    tipIndex = idx % tips.length;
    if (bubbleText) {
      bubbleText.textContent = tips[tipIndex];
    }
  };

  // สลับข้อความแนะนำอัตโนมัติอย่างนุ่มนวล
  let tipTimer = setInterval(() => {
    if (!bubbleDismissed && menuPanel.classList.contains('is-hidden') && !widget.classList.contains('is-minimized')) {
      setTip(tipIndex + 1);
    }
  }, 6500);

  // คลิกกล่องคำพูดเพื่อเปลี่ยนข้อความถัดไป
  bubble.addEventListener('click', (e) => {
    if (e.target.closest('#mascot-bubble-close')) return;
    setTip(tipIndex + 1);
  });

  bubbleClose.addEventListener('click', (e) => {
    e.stopPropagation();
    bubbleDismissed = true;
    bubble.classList.add('is-hidden');
  });

  // คลิกตัวการ์ตูนเพื่อเปิด/ปิดเมนูลัด + เด้งทักทาย
  charBtn.addEventListener('click', () => {
    charWrap.classList.remove('is-bouncing');
    void charWrap.offsetWidth;
    charWrap.classList.add('is-bouncing');

    const isMenuHidden = menuPanel.classList.contains('is-hidden');
    if (isMenuHidden) {
      menuPanel.classList.remove('is-hidden');
      bubble.classList.add('is-hidden');
    } else {
      menuPanel.classList.add('is-hidden');
      if (!bubbleDismissed) {
        bubble.classList.remove('is-hidden');
      }
    }
  });

  menuClose.addEventListener('click', () => {
    menuPanel.classList.add('is-hidden');
    if (!bubbleDismissed) {
      bubble.classList.remove('is-hidden');
    }
  });

  hideBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    menuPanel.classList.add('is-hidden');
    widget.classList.add('is-minimized');
    try {
      sessionStorage.setItem('nurseMascotMinimized', '1');
    } catch (err) {}
  });

  restoreBtn.addEventListener('click', () => {
    widget.classList.remove('is-minimized');
    bubbleDismissed = false;
    bubble.classList.remove('is-hidden');
    try {
      sessionStorage.setItem('nurseMascotMinimized', '0');
    } catch (err) {}
  });

  // แสดงผลแบบค่อยๆ ลอยขึ้นมาหลังโหลดหน้าเสร็จ
  requestAnimationFrame(() => {
    setTimeout(() => {
      widget.classList.add('is-ready');
    }, 350);
  });
}

// ================= 8. Website Visitor Counter =================
function getOrCreateVisitorId() {
  let visitorId = safeStorage.getItem('nursing_visitor_id');
  if (!visitorId) {
    visitorId = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    safeStorage.setItem('nursing_visitor_id', visitorId);
  }
  return visitorId;
}

function formatCounterVal(val) {
  return typeof val === 'number' && !Number.isNaN(val) ? val.toLocaleString('th-TH') : (val ?? '-');
}

function renderVisitorCounterUI(stats) {
  if (!stats) return;
  const total = formatCounterVal(stats.total_visitors);

  const html = `
    <span class="visitor-stat-item visitor-stat-total" title="ผู้เข้าชมเว็บไซต์ทั้งหมด">
      <i class="fa-solid fa-eye"></i> ผู้เข้าชมทั้งหมด <strong>${total}</strong>
    </span>
  `;

  let container = document.getElementById('site-visitor-counter');
  if (!container) {
    const footerBottom = document.querySelector('.footer-bottom');
    if (footerBottom) {
      container = document.createElement('div');
      container.id = 'site-visitor-counter';
      container.className = 'footer-visitor-counter';
      footerBottom.appendChild(container);
    }
  }
  if (container) {
    container.innerHTML = html;
  }
}

async function initVisitorCounter() {
  renderVisitorCounterUI({ today_visitors: '-', month_visitors: '-', total_visitors: '-' });
  try {
    const visitorId = getOrCreateVisitorId();
    const stats = await fetchWithFallback('/visitors/hit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitor_id: visitorId })
    });
    renderVisitorCounterUI(stats);
  } catch (err) {
    console.warn('ไม่สามารถโหลดข้อมูลจำนวนผู้เข้าชมได้:', err.message);
  }
}

function ensureThemeSwitcherLoaded() {
  if (typeof window.setSiteTheme === 'function') return;
  if (document.getElementById('nursing-theme-switcher-js')) return;
  const s = document.createElement('script');
  s.id = 'nursing-theme-switcher-js';
  s.src = 'js/theme-switcher.js?v=3.0';
  document.body.appendChild(s);
}

// ================= 9. Initial Load =================
document.addEventListener('DOMContentLoaded', () => {
  ensureThemeSwitcherLoaded();
  initScrollReveal();
  initScrollInteractions();
  initFloatingSidebar();
  initNurseMascot();
  initNavPillIndicator();
  loadHeroBannerSlider();
  loadDynamicPosts();
  checkNavUserStatus();
  initVisitorCounter();

  document.querySelectorAll('.subpage-nav-tabs .subpage-tab-link[href^="#"]').forEach(tab => {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.subpage-nav-tabs .subpage-tab-link[href^="#"]').forEach(t => t.classList.remove('active'));
      this.classList.add('active');
    });
  });
});