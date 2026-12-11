/**
 * ระบบเปลี่ยนธีมหน้าเว็บไซต์ (Theme Switcher)
 * แสดงเมนูเปลี่ยนธีมและปุ่มเพลงคริสต์มาสเฉพาะในเมนูน้องพยาบาล (Nurse Mascot)
 */
(function () {
  const THEME_STORAGE_KEY = 'nursing_site_theme';
  const BANNER_DISMISS_KEY = 'nursing_xmas_banner_closed';
  const VALID_THEMES = ['default', 'christmas'];

  const SANTA_HAT_SVG = `
    <svg viewBox="0 0 64 56" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M12 42C14 22 28 8 48 10C40 16 38 26 42 42H12Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M22 22C29 14 38 11 46 11C39 16 37 23 38 30" fill="#ef4444"/>
      <circle cx="51" cy="12" r="6" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.8"/>
      <rect x="7" y="39" width="39" height="11" rx="5.5" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
    </svg>
  `;

  const GARLAND_SVG = `
    <svg viewBox="0 0 180 140" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M-10 8C42 22 92 26 168 8C136 42 82 54 0 58L-10 8Z" fill="#14532d"/>
      <path d="M-8 14C34 32 76 40 144 18C112 46 66 56 -4 68L-8 14Z" fill="#15803d"/>
      <path d="M0 0C22 36 30 74 14 128C-2 92 -6 46 0 0Z" fill="#166534"/>
      <circle cx="42" cy="48" r="10" fill="#dc2626" stroke="#fbbf24" stroke-width="2"/>
      <circle cx="39" cy="44" r="3" fill="#fca5a5"/>
      <circle cx="96" cy="36" r="8.5" fill="#f59e0b" stroke="#fef08a" stroke-width="2"/>
      <circle cx="94" cy="33" r="2.5" fill="#fef9c3"/>
      <circle cx="22" cy="88" r="8" fill="#fbbf24" stroke="#ffffff" stroke-width="1.5"/>
      <circle cx="66" cy="24" r="4" fill="#ef4444"/>
      <circle cx="74" cy="28" r="3.5" fill="#ef4444"/>
      <circle cx="64" cy="31" r="3.5" fill="#ef4444"/>
      <path d="M18 22L36 14L30 30L18 22Z" fill="#dc2626"/>
      <path d="M34 20L52 14L44 30L34 20Z" fill="#b91c1c"/>
      <circle cx="34" cy="22" r="4.5" fill="#fbbf24"/>
    </svg>
  `;

  const SANTA_SLEIGH_SVG = `
    <svg viewBox="0 0 260 90" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <!-- เส้นบังเหียน -->
      <path d="M74 52C110 46 142 44 176 44" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="3 2"/>
      <!-- กวางเรนเดียร์ตัวที่ 2 (หน้า) -->
      <g transform="translate(178, 20)">
        <ellipse cx="32" cy="30" rx="14" ry="8" fill="#92400e"/>
        <path d="M42 26L50 16L56 18L50 28Z" fill="#92400e"/>
        <circle cx="56" cy="18" r="3" fill="#ef4444"/>
        <path d="M46 16L43 6M46 16L50 7M49 15L53 8" stroke="#78350f" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M22 36L16 48M28 36L26 48M38 36L42 48M42 35L48 45" stroke="#78350f" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <!-- กวางเรนเดียร์ตัวที่ 1 (กลาง) -->
      <g transform="translate(122, 26)">
        <ellipse cx="30" cy="28" rx="13" ry="7.5" fill="#b45309"/>
        <path d="M39 24L47 15L52 17L47 26Z" fill="#b45309"/>
        <circle cx="52" cy="17" r="2.6" fill="#fbbf24"/>
        <path d="M43 15L40 6M43 15L47 7" stroke="#78350f" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M20 34L15 45M26 34L24 45M35 34L39 45M39 33L44 42" stroke="#78350f" stroke-width="2.2" stroke-linecap="round"/>
      </g>
      <!-- เลื่อน & ซานตาคลอส -->
      <g transform="translate(10, 22)">
        <!-- ถุงของขวัญ -->
        <circle cx="30" cy="30" r="11" fill="#15803d" stroke="#fbbf24" stroke-width="1.5"/>
        <!-- ตัวซานต้า -->
        <circle cx="50" cy="28" r="9" fill="#dc2626"/>
        <circle cx="50" cy="16" r="6" fill="#fed7aa"/>
        <path d="M44 20C46 25 54 25 56 20Z" fill="#ffffff"/>
        <path d="M44 14C46 6 54 6 58 10L53 15Z" fill="#dc2626"/>
        <circle cx="59" cy="10" r="2.5" fill="#ffffff"/>
        <!-- ตัวเลื่อน -->
        <path d="M16 34H68C72 34 74 46 66 48H22C16 48 14 40 16 34Z" fill="#b91c1c" stroke="#fbbf24" stroke-width="2"/>
        <path d="M10 54H76C82 54 85 48 80 45" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>
        <path d="M28 48V54M60 48V54" stroke="#fbbf24" stroke-width="2.5"/>
      </g>
      <!-- ประกายดาวท้ายเลื่อน -->
      <text x="2" y="54" fill="#fbbf24" font-size="12">✦</text>
      <text x="12" y="36" fill="#fde047" font-size="9">✦</text>
    </svg>
  `;

  const FOOTER_SKYLINE_SVG = `
    <svg viewBox="0 0 1440 84" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M0 54Q180 20 360 48T720 42T1080 50T1440 36V84H0Z" fill="#dcfce7" opacity="0.65"/>
      <path d="M0 64Q220 38 440 58T880 54T1320 60L1440 52V84H0Z" fill="#f0fdf4"/>
      <!-- ต้นคริสต์มาสซ้าย -->
      <g transform="translate(70, 14)">
        <polygon points="22,6 6,34 38,34" fill="#15803d"/>
        <polygon points="22,20 2,50 42,50" fill="#166534"/>
        <rect x="18" y="50" width="8" height="10" fill="#78350f"/>
        <circle cx="22" cy="5" r="3.5" fill="#fbbf24"/>
        <circle cx="16" cy="30" r="2.2" fill="#ef4444"/>
        <circle cx="28" cy="40" r="2.2" fill="#fbbf24"/>
      </g>
      <g transform="translate(122, 26)">
        <polygon points="16,4 4,28 28,28" fill="#16a34a"/>
        <polygon points="16,16 0,42 32,42" fill="#15803d"/>
        <rect x="13" y="42" width="6" height="8" fill="#78350f"/>
        <circle cx="16" cy="3" r="3" fill="#fde047"/>
      </g>
      <!-- กล่องของขวัญกลาง-ซ้าย -->
      <g transform="translate(210, 44)">
        <rect x="0" y="6" width="22" height="18" rx="2" fill="#dc2626"/>
        <rect x="9" y="6" width="4" height="18" fill="#fbbf24"/>
        <rect x="0" y="13" width="22" height="4" fill="#fbbf24"/>
      </g>
      <!-- ต้นคริสต์มาสขวา -->
      <g transform="translate(1260, 16)">
        <polygon points="22,6 6,34 38,34" fill="#15803d"/>
        <polygon points="22,20 2,50 42,50" fill="#166534"/>
        <rect x="18" y="50" width="8" height="10" fill="#78350f"/>
        <circle cx="22" cy="5" r="3.5" fill="#fbbf24"/>
        <circle cx="15" cy="34" r="2.2" fill="#fbbf24"/>
        <circle cx="27" cy="26" r="2.2" fill="#ef4444"/>
      </g>
      <g transform="translate(1320, 42)">
        <rect x="0" y="6" width="24" height="20" rx="2" fill="#b91c1c"/>
        <rect x="10" y="6" width="4" height="20" fill="#fde047"/>
        <rect x="0" y="14" width="24" height="4" fill="#fde047"/>
      </g>
      <path d="M0 72Q360 54 720 68T1440 62V84H0Z" fill="#072216"/>
    </svg>
  `;

  // ================= Web Audio API: เพลงคริสต์มาสแบบ Music Box =================
  const musicEngine = {
    ctx: null,
    timerId: null,
    isPlaying: false,
    step: 0,
    // Jingle Bells (ความถี่ Hz, ความยาวจังหวะ)
    notes: [
      [659.25, 1], [659.25, 1], [659.25, 2],
      [659.25, 1], [659.25, 1], [659.25, 2],
      [659.25, 1], [783.99, 1], [523.25, 1.5], [587.33, 0.5], [659.25, 4],
      [698.46, 1], [698.46, 1], [698.46, 1.5], [698.46, 0.5],
      [698.46, 1], [659.25, 1], [659.25, 1], [659.25, 0.5], [659.25, 0.5],
      [659.25, 1], [587.33, 1], [587.33, 1], [659.25, 1], [587.33, 2], [783.99, 2]
    ],
    playTone(freq, durationSec) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec * 0.92);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec);
    },
    tick() {
      if (!this.isPlaying) return;
      const [freq, beats] = this.notes[this.step % this.notes.length];
      const dur = beats * 0.28;
      this.playTone(freq, dur);
      this.step += 1;
      this.timerId = setTimeout(() => this.tick(), dur * 1000);
    },
    start() {
      if (this.isPlaying) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.isPlaying = true;
      this.step = 0;
      this.tick();
      updateMusicButtonUI();
    },
    stop() {
      this.isPlaying = false;
      if (this.timerId) {
        clearTimeout(this.timerId);
        this.timerId = null;
      }
      updateMusicButtonUI();
    },
    toggle() {
      if (this.isPlaying) this.stop();
      else this.start();
    }
  };

  function updateMusicButtonUI() {
    const btn = document.getElementById('mascot-music-toggle');
    if (!btn) return;
    btn.classList.toggle('is-playing', musicEngine.isPlaying);
    const statusEl = btn.querySelector('.mascot-music-status');
    if (statusEl) {
      statusEl.textContent = musicEngine.isPlaying ? 'กำลังเล่น' : 'ปิดอยู่';
    }
  }

  function getSavedTheme() {
    try {
      const val = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (VALID_THEMES.includes(val)) return val;
    } catch (e) {}
    return 'default';
  }

  function saveTheme(theme) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (e) {}
  }

  function ensureThemesStylesheet() {
    if (document.getElementById('nursing-themes-css')) return;
    const existing = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(link =>
      (link.getAttribute('href') || '').includes('themes.css')
    );
    if (existing) return;

    const link = document.createElement('link');
    link.id = 'nursing-themes-css';
    link.rel = 'stylesheet';
    link.href = 'css/themes.css?v=3.0';
    document.head.appendChild(link);
  }

  // ================= องค์ประกอบตกแต่งธีมคริสต์มาส =================
  function mountSnowLayer() {
    if (document.getElementById('christmas-snow-layer') || !document.body) return;
    const layer = document.createElement('div');
    layer.id = 'christmas-snow-layer';
    layer.setAttribute('aria-hidden', 'true');

    const symbols = ['❄', '❅', '❆'];
    const count = 38;
    for (let i = 0; i < count; i++) {
      const isGold = i % 6 === 4;
      const flake = document.createElement('span');
      flake.className = 'christmas-snowflake' + (isGold ? ' is-gold' : '');
      flake.textContent = isGold ? '✦' : symbols[i % symbols.length];

      const leftPct = ((i * 100) / count + (Math.random() * 3.5 - 1.75)).toFixed(2);
      const sizePx = isGold ? (10 + (i % 3) * 3) : (12 + (i % 5) * 4);
      const durationSec = (7.5 + (i % 6) * 2.1).toFixed(1);
      const delaySec = (-1 * (i * 0.7)).toFixed(1);
      const driftPx = ((i % 2 === 0 ? 1 : -1) * (20 + (i % 5) * 9)).toFixed(0);

      flake.style.left = `${Math.max(1, Math.min(98, leftPct))}%`;
      flake.style.fontSize = `${sizePx}px`;
      flake.style.animationDuration = `${durationSec}s`;
      flake.style.animationDelay = `${delaySec}s`;
      flake.style.setProperty('--snow-drift', `${driftPx}px`);
      layer.appendChild(flake);
    }

    document.body.appendChild(layer);
  }

  function unmountSnowLayer() {
    const layer = document.getElementById('christmas-snow-layer');
    if (layer) layer.remove();
  }

  function mountChristmasLights() {
    const header = document.getElementById('main-header') || document.querySelector('.navbar-wrapper');
    if (!header || document.getElementById('christmas-lights-bar')) return;

    const bar = document.createElement('div');
    bar.id = 'christmas-lights-bar';
    bar.className = 'christmas-lights-bar';
    bar.setAttribute('aria-hidden', 'true');

    const colors = ['bulb-red', 'bulb-gold', 'bulb-green', 'bulb-ice'];
    for (let i = 0; i < 30; i++) {
      const bulb = document.createElement('span');
      bulb.className = `christmas-bulb ${colors[i % colors.length]}`;
      bar.appendChild(bulb);
    }
    header.appendChild(bar);
  }

  function unmountChristmasLights() {
    const bar = document.getElementById('christmas-lights-bar');
    if (bar) bar.remove();
  }

  function mountCornerGarlands() {
    if (!document.body) return;
    if (!document.getElementById('christmas-garland-left')) {
      const left = document.createElement('div');
      left.id = 'christmas-garland-left';
      left.className = 'christmas-corner-garland christmas-corner-garland--left';
      left.innerHTML = GARLAND_SVG;
      document.body.appendChild(left);
    }
    if (!document.getElementById('christmas-garland-right')) {
      const right = document.createElement('div');
      right.id = 'christmas-garland-right';
      right.className = 'christmas-corner-garland christmas-corner-garland--right';
      right.innerHTML = GARLAND_SVG;
      document.body.appendChild(right);
    }
  }

  function unmountCornerGarlands() {
    const l = document.getElementById('christmas-garland-left');
    const r = document.getElementById('christmas-garland-right');
    if (l) l.remove();
    if (r) r.remove();
  }

  function mountSantaSleigh() {
    if (!document.body || document.getElementById('christmas-santa-sleigh')) return;
    const sleigh = document.createElement('div');
    sleigh.id = 'christmas-santa-sleigh';
    sleigh.setAttribute('aria-hidden', 'true');
    sleigh.innerHTML = SANTA_SLEIGH_SVG;
    document.body.appendChild(sleigh);
  }

  function unmountSantaSleigh() {
    const sleigh = document.getElementById('christmas-santa-sleigh');
    if (sleigh) sleigh.remove();
  }

  function mountGreetingBanner() {
    try {
      if (window.sessionStorage.getItem(BANNER_DISMISS_KEY) === '1') return;
    } catch (e) {}

    const header = document.getElementById('main-header') || document.querySelector('.navbar-wrapper');
    if (!header || document.getElementById('christmas-greeting-banner')) return;

    const banner = document.createElement('div');
    banner.id = 'christmas-greeting-banner';
    banner.className = 'christmas-greeting-banner';
    banner.innerHTML = `
      <span>🎄 <strong>Merry Christmas &amp; Happy Holidays</strong> • ส่งมอบความสุขและสุขภาพดีแด่ทุกท่าน — กลุ่มการพยาบาล โรงพยาบาลแม่สอด ✨</span>
      <button type="button" class="christmas-greeting-close" aria-label="ปิดป้ายอวยพร">&times;</button>
    `;

    banner.querySelector('.christmas-greeting-close').addEventListener('click', () => {
      banner.remove();
      try { window.sessionStorage.setItem(BANNER_DISMISS_KEY, '1'); } catch (e) {}
    });

    header.insertAdjacentElement('afterend', banner);
  }

  function unmountGreetingBanner() {
    const banner = document.getElementById('christmas-greeting-banner');
    if (banner) banner.remove();
  }

  function mountFooterSkyline() {
    const footer = document.querySelector('.site-footer');
    if (!footer || document.getElementById('christmas-footer-skyline')) return;
    const skyline = document.createElement('div');
    skyline.id = 'christmas-footer-skyline';
    skyline.className = 'christmas-footer-skyline';
    skyline.setAttribute('aria-hidden', 'true');
    skyline.innerHTML = FOOTER_SKYLINE_SVG;
    footer.parentNode.insertBefore(skyline, footer);
  }

  function unmountFooterSkyline() {
    const skyline = document.getElementById('christmas-footer-skyline');
    if (skyline) skyline.remove();
  }

  function mountSantaHats() {
    const logoWrap = document.querySelector('.brand-logo-wrap');
    if (logoWrap && !logoWrap.querySelector('.christmas-santa-hat--logo')) {
      const hat = document.createElement('span');
      hat.className = 'christmas-santa-hat christmas-santa-hat--logo';
      hat.innerHTML = SANTA_HAT_SVG;
      logoWrap.appendChild(hat);
    }

    const mascotWrap = document.getElementById('mascot-character-wrap');
    if (mascotWrap && !mascotWrap.querySelector('.christmas-santa-hat--mascot')) {
      const hat = document.createElement('span');
      hat.className = 'christmas-santa-hat christmas-santa-hat--mascot';
      hat.innerHTML = SANTA_HAT_SVG;
      mascotWrap.appendChild(hat);
    }
  }

  function unmountSantaHats() {
    document.querySelectorAll('.christmas-santa-hat').forEach(el => el.remove());
  }

  // ประกายดาวตามเมาส์เบาๆ
  let lastSparkleAt = 0;
  function handleCursorSparkle(e) {
    if (document.documentElement.getAttribute('data-theme') !== 'christmas') return;
    const now = Date.now();
    if (now - lastSparkleAt < 75) return;
    lastSparkleAt = now;

    const sp = document.createElement('span');
    sp.className = 'christmas-cursor-sparkle';
    const isStar = Math.random() > 0.45;
    sp.textContent = isStar ? '✦' : '❄';
    sp.style.color = isStar ? '#f59e0b' : '#38bdf8';
    sp.style.left = `${e.clientX}px`;
    sp.style.top = `${e.clientY}px`;
    document.body.appendChild(sp);
    setTimeout(() => sp.remove(), 760);
  }

  function enableCursorSparkles() {
    document.removeEventListener('mousemove', handleCursorSparkle);
    document.addEventListener('mousemove', handleCursorSparkle, { passive: true });
  }

  function disableCursorSparkles() {
    document.removeEventListener('mousemove', handleCursorSparkle);
  }

  function updateMascotThemeUI(theme) {
    document.querySelectorAll('.mascot-theme-pill').forEach(btn => {
      const isMatch = btn.dataset.themeChoice === theme;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    });

    const minLabel = document.querySelector('#mascot-minimized-btn span');
    if (minLabel) {
      minLabel.textContent = theme === 'christmas' ? 'น้องพยาบาล 🎄' : 'น้องพยาบาล 💜';
    }
    updateMusicButtonUI();
  }

  function applyTheme(theme) {
    const targetTheme = VALID_THEMES.includes(theme) ? theme : 'default';
    if (targetTheme === 'default') {
      document.documentElement.removeAttribute('data-theme');
      unmountSnowLayer();
      unmountChristmasLights();
      unmountCornerGarlands();
      unmountSantaSleigh();
      unmountGreetingBanner();
      unmountFooterSkyline();
      unmountSantaHats();
      disableCursorSparkles();
      musicEngine.stop();
    } else {
      document.documentElement.setAttribute('data-theme', targetTheme);
      mountSnowLayer();
      mountChristmasLights();
      mountCornerGarlands();
      mountSantaSleigh();
      mountGreetingBanner();
      mountFooterSkyline();
      mountSantaHats();
      enableCursorSparkles();
    }
    saveTheme(targetTheme);
    updateMascotThemeUI(targetTheme);
  }

  function mountThemeSwitcherInMascot() {
    const menuPanel = document.getElementById('mascot-menu-panel');
    if (!menuPanel) return;

    const menuList = menuPanel.querySelector('.mascot-menu-list');
    if (menuList && !document.getElementById('mascot-theme-box')) {
      const box = document.createElement('div');
      box.id = 'mascot-theme-box';
      box.className = 'mascot-theme-box';
      box.innerHTML = `
        <div class="mascot-theme-label">
          <i class="fa-solid fa-palette"></i>
          <span>ธีมเว็บไซต์</span>
        </div>
        <div class="mascot-theme-pills" role="group" aria-label="เลือกธีมเว็บไซต์">
          <button type="button" class="mascot-theme-pill" data-theme-choice="default" aria-pressed="true">
            <span class="pill-dot"></span>
            <span>ปกติ</span>
          </button>
          <button type="button" class="mascot-theme-pill" data-theme-choice="christmas" aria-pressed="false">
            <span class="pill-dot"></span>
            <span>คริสต์มาส 🎄</span>
          </button>
        </div>
        <button type="button" class="mascot-music-toggle" id="mascot-music-toggle" title="เปิด/ปิดเสียงเพลงคริสต์มาส">
          <span><i class="fa-solid fa-music"></i> เพลงคริสต์มาส</span>
          <span class="mascot-music-status">ปิดอยู่</span>
        </button>
      `;

      box.querySelectorAll('.mascot-theme-pill').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          applyTheme(btn.dataset.themeChoice || 'default');
        });
      });

      const musicBtn = box.querySelector('#mascot-music-toggle');
      if (musicBtn) {
        musicBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          musicEngine.toggle();
        });
      }

      menuList.appendChild(box);
    }

    applyTheme(getSavedTheme());
  }

  ensureThemesStylesheet();
  const initialTheme = getSavedTheme();
  if (initialTheme !== 'default') {
    document.documentElement.setAttribute('data-theme', initialTheme);
  }

  window.setSiteTheme = applyTheme;
  window.mountThemeSwitcherInMascot = mountThemeSwitcherInMascot;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountThemeSwitcherInMascot);
  } else {
    mountThemeSwitcherInMascot();
  }
})();
