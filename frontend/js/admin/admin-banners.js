/* ================= Admin Module 2: ภาพแบนเนอร์สไลด์ ================= */
// ================= 2. ภาพแบนเนอร์สไลด์ =================
let allHeroBannersCache = [];

async function handleRefreshHeroBanners(btn) {
  setBtnRefreshing(btn, true);
  await loadHeroBannersAdmin();
  setTimeout(() => setBtnRefreshing(btn, false), 400);
}

async function loadHeroBannersAdmin() {
  const tableBody = document.getElementById('hero-banners-table-body');
  const countDisplay = document.getElementById('hero-banner-count');
  try {
    const res = await fetch(`${HERO_API_URL}/all`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await res.json();
    allHeroBannersCache = Array.isArray(data) ? data : [];
    if (countDisplay) countDisplay.innerText = allHeroBannersCache.length;

    if (allHeroBannersCache.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: #94a3b8; padding: 24px;">ยังไม่มีภาพแบนเนอร์ในระบบ</td></tr>`;
      return;
    }

    tableBody.innerHTML = allHeroBannersCache.map(b => {
      const isActive = b.is_active == 1;
      const statusBadge = isActive
        ? `<span class="status-badge-active"><i class="fa-solid fa-circle-check"></i> เผยแพร่อยู่</span>`
        : `<span class="status-badge-pending"><i class="fa-solid fa-eye-slash"></i> ซ่อนไว้</span>`;

      const toggleBtn = isActive
        ? `<button type="button" class="btn-action-modern btn-action-view-hidden" title="คลิกเพื่อซ่อน" onclick="toggleHeroBannerStatus(${b.id})"><i class="fa-solid fa-eye-slash"></i></button>`
        : `<button type="button" class="btn-action-modern btn-action-view-active" title="คลิกเพื่อเปิดใช้งาน" onclick="toggleHeroBannerStatus(${b.id})"><i class="fa-solid fa-eye"></i></button>`;

      return `
        <tr>
          <td style="vertical-align: middle;">
            <div style="width: 100px; height: 50px; border-radius: 6px; overflow: hidden; border: 1px solid #cbd5e1; background: #0f172a; display: flex; align-items: center; justify-content: center;">
              <img src="${escapeHtml(resolveMediaUrl(b.image_url))}" style="max-width: 100%; max-height: 100%; object-fit: contain;" onerror="this.src='images/welcome-hero.jpg'">
            </div>
          </td>
          <td style="vertical-align: middle;">
            <strong style="color: #0f172a;">${escapeHtml(b.title || '(ภาพกราฟิกล้วน)')}</strong>
            ${b.tag ? `<br><span style="background: #ffedd5; color: #ea580c; font-size: 11px; padding: 1px 7px; border-radius: 4px; font-weight: 700;">${escapeHtml(b.tag)}</span>` : ''}
          </td>
          <td style="vertical-align: middle; font-size: 12.5px;">${b.link_url ? `<a href="${escapeHtml(b.link_url)}" target="_blank" style="color: #0284c7;">ลิงก์</a>` : '-'}</td>
          <td style="vertical-align: middle; text-align: center; font-weight: 700;">${b.sort_order || 1}</td>
          <td style="vertical-align: middle; text-align: center;">${statusBadge}</td>
          <td style="vertical-align: middle; text-align: center;">
            <div class="action-btn-group">
              ${toggleBtn}
              <button type="button" class="btn-action-modern btn-action-edit" title="แก้ไข" onclick="editHeroBanner(${b.id})"><i class="fa-solid fa-pen"></i></button>
              <button type="button" class="btn-action-modern btn-action-delete" title="ลบ" onclick="deleteHeroBanner(${b.id})"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
    updateKPIStats();
  } catch (err) {
    console.warn('โหลดแบนเนอร์ไม่สำเร็จ:', err);
  }
}

function previewHeroFile(event) {
  const file = event.target.files && event.target.files[0];
  handleHeroFileInput(file);
}

function handleHeroFileInput(file) {
  const card = document.getElementById('hero-file-selected-name');
  if (!file) {
    if (card) card.innerHTML = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    setHeroPreviewImage(e.target.result);
  };
  reader.readAsDataURL(file);

  if (card) {
    card.innerHTML = `
      <div class="doc-attachment-card" style="border-color: #bae6fd; background: #f0f9ff; margin-top: 10px;">
        <div class="doc-attachment-left">
          <div class="doc-attachment-icon" style="background: #e0f2fe; color: #0284c7;">
            <i class="fa-solid fa-image"></i>
          </div>
          <div class="doc-attachment-info">
            <h5 style="color: #0369a1;">${escapeHtml(file.name)}</h5>
            <span style="color: #0284c7;"><i class="fa-solid fa-hard-drive"></i> ขนาด ${formatFileSize(file.size)} • พร้อมบันทึก</span>
          </div>
        </div>
        <button type="button" class="btn-remove-attachment" onclick="clearSelectedHeroFile()" title="ยกเลิกไฟล์รูปนี้">
          <i class="fa-solid fa-xmark"></i> ยกเลิกรูปนี้
        </button>
      </div>
    `;
  }
}

function clearSelectedHeroFile() {
  const heroInput = document.getElementById('hero-file-input');
  if (heroInput) heroInput.value = '';
  const card = document.getElementById('hero-file-selected-name');
  if (card) card.innerHTML = '';
  const currentImg = document.getElementById('hero-current-image').value;
  setHeroPreviewImage(currentImg || 'images/welcome-hero.jpg');
}

function initModernDropzones() {
  const dropzoneConfigs = [
    {
      id: 'dropzone-image',
      onFiles: (files) => handlePostImagesInput(files)
    },
    {
      id: 'dropzone-doc',
      onFiles: (files) => {
        if (files && files[0]) {
          const docInput = document.getElementById('document');
          const dt = new DataTransfer();
          dt.items.add(files[0]);
          docInput.files = dt.files;
          handlePostDocumentInput(files[0]);
        }
      }
    },
    {
      id: 'dropzone-hero',
      onFiles: (files) => {
        if (files && files[0]) {
          const heroInput = document.getElementById('hero-file-input');
          const dt = new DataTransfer();
          dt.items.add(files[0]);
          heroInput.files = dt.files;
          handleHeroFileInput(files[0]);
        }
      }
    }
  ];

  dropzoneConfigs.forEach(({ id, onFiles }) => {
    const el = document.getElementById(id);
    if (!el) return;

    ['dragenter', 'dragover'].forEach(eventName => {
      el.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.classList.add('drag-active');
      });
    });

    ['dragleave', 'dragend'].forEach(eventName => {
      el.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.classList.remove('drag-active');
      });
    });

    el.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.remove('drag-active');
      if (e.dataTransfer && e.dataTransfer.files) {
        onFiles(e.dataTransfer.files);
      }
    });
  });
}

function updateHeroPreview() {
  const tagVal = document.getElementById('hero-input-tag').value.trim();
  const titleVal = document.getElementById('hero-input-title').value.trim();
  const subtitleVal = document.getElementById('hero-input-subtitle').value.trim();
  document.getElementById('preview-hero-tag').innerText = tagVal || 'Nursing Leadership';
  document.getElementById('preview-hero-title').innerText = titleVal || 'ตัวอย่างหัวข้อแบนเนอร์';
  document.getElementById('preview-hero-subtitle').innerText = subtitleVal || 'ตัวอย่างคำบรรยายย่อ';
}

function setHeroPreviewImage(src) {
  const imgSrc = src || 'images/welcome-hero.jpg';
  const previewImg = document.getElementById('preview-hero-img');
  if (previewImg) previewImg.src = imgSrc;
}

function setSaveHeroBtnState(isLoading, isEdit = false) {
  const saveBtn = document.getElementById('btn-save-hero');
  if (!saveBtn) return;
  if (isLoading) {
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังบันทึก...';
  } else {
    saveBtn.disabled = false;
    const text = isEdit ? 'บันทึกการแก้ไขแบนเนอร์' : 'บันทึกภาพแบนเนอร์ใหม่';
    saveBtn.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> <span id="btn-save-hero-text">${text}</span>`;
  }
}

async function saveHeroBanner() {
  const editId = document.getElementById('hero-edit-id').value;
  const title = document.getElementById('hero-input-title').value.trim();
  const subtitle = document.getElementById('hero-input-subtitle').value.trim();
  const tag = document.getElementById('hero-input-tag').value.trim();
  const link_url = document.getElementById('hero-input-link').value.trim();
  const sort_order = document.getElementById('hero-input-order').value || '1';
  const is_active = 1;
  const current_image_url = document.getElementById('hero-current-image').value;
  const fileInput = document.getElementById('hero-file-input');

  if (!editId && (!fileInput.files || fileInput.files.length === 0) && !current_image_url) {
    openAlertModal('ข้อมูลไม่ครบถ้วน', 'กรุณาเลือกไฟล์รูปภาพแบนเนอร์', 'warning');
    return;
  }

  setSaveHeroBtnState(true, !!editId);

  const formData = new FormData();
  formData.append('title', title);
  formData.append('subtitle', subtitle);
  formData.append('tag', tag);
  formData.append('link_url', link_url);
  formData.append('sort_order', sort_order);
  formData.append('is_active', is_active);
  formData.append('current_image_url', current_image_url);
  if (fileInput.files && fileInput.files.length > 0) formData.append('image', fileInput.files[0]);

  const currentToken = safeStorage.getItem('nursing_token') || 'admin_session_active';

  try {
    const url = editId ? `${HERO_API_URL}/${editId}` : HERO_API_URL;
    const method = editId ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Authorization': `Bearer ${currentToken}` },
      body: formData
    });

    let result = null;
    try {
      result = await res.json();
    } catch (parseErr) {
      result = { error: `ข้อผิดพลาดสถานะ ${res.status}: ${res.statusText}` };
    }

    setSaveHeroBtnState(false, !!editId);

    if (res.ok) {
      openAlertModal('บันทึกสำเร็จ!', 'อัปเดตข้อมูลภาพแบนเนอร์เรียบร้อยแล้ว', 'success');
      resetHeroBannerForm();
      loadHeroBannersAdmin();
    } else {
      openAlertModal('ผิดพลาด', (result && result.error) ? result.error : 'ไม่สามารถบันทึกได้', 'error');
    }
  } catch (err) {
    console.error('saveHeroBanner error:', err);
    setSaveHeroBtnState(false, !!editId);
    openAlertModal('ผิดพลาด', err.message || 'เชื่อมต่อเซิร์ฟเวอร์ล้มเหลว', 'error');
  }
}

function editHeroBanner(id) {
  const banner = allHeroBannersCache.find(b => b.id == id);
  if (!banner) return;
  document.getElementById('hero-edit-id').value = banner.id;
  document.getElementById('hero-current-image').value = banner.image_url || '';
  document.getElementById('hero-input-title').value = banner.title || '';
  document.getElementById('hero-input-subtitle').value = banner.subtitle || '';
  document.getElementById('hero-input-tag').value = banner.tag || '';
  document.getElementById('hero-input-link').value = banner.link_url || '';
  document.getElementById('hero-input-order').value = banner.sort_order || 1;

  document.getElementById('hero-form-title').innerHTML = `<i class="fa-solid fa-pen-to-square"></i> แก้ไขแบนเนอร์ ID: ${banner.id}`;
  const saveHeroText = document.getElementById('btn-save-hero-text');
  if (saveHeroText) {
    saveHeroText.innerText = 'บันทึกการแก้ไขแบนเนอร์';
  } else {
    const saveBtn = document.getElementById('btn-save-hero');
    if (saveBtn) saveBtn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> <span id="btn-save-hero-text">บันทึกการแก้ไขแบนเนอร์</span>';
  }
  document.getElementById('btn-cancel-hero-edit').style.display = 'inline-flex';
  setHeroPreviewImage(resolveMediaUrl(banner.image_url) || 'images/welcome-hero.jpg');
  updateHeroPreview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetHeroBannerForm() {
  document.getElementById('hero-edit-id').value = '';
  document.getElementById('hero-current-image').value = '';
  const fileInput = document.getElementById('hero-file-input');
  if (fileInput) fileInput.value = '';
  document.getElementById('hero-input-title').value = '';
  document.getElementById('hero-input-subtitle').value = '';
  document.getElementById('hero-input-tag').value = '';
  document.getElementById('hero-input-link').value = '';
  document.getElementById('hero-input-order').value = '1';
  const cancelBtn = document.getElementById('btn-cancel-hero-edit');
  if (cancelBtn) cancelBtn.style.display = 'none';
  const selectedNameCard = document.getElementById('hero-file-selected-name');
  if (selectedNameCard) selectedNameCard.innerHTML = '';
  const saveHeroText = document.getElementById('btn-save-hero-text');
  if (saveHeroText) {
    saveHeroText.innerText = 'บันทึกภาพแบนเนอร์ใหม่';
  } else {
    const saveBtn = document.getElementById('btn-save-hero');
    if (saveBtn) saveBtn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> <span id="btn-save-hero-text">บันทึกภาพแบนเนอร์ใหม่</span>';
  }
  const formTitle = document.getElementById('hero-form-title');
  if (formTitle) formTitle.innerHTML = '<i class="fa-solid fa-panorama"></i> เพิ่มภาพแบนเนอร์หน้าแรกใหม่';
  setHeroPreviewImage('images/welcome-hero.jpg');
  updateHeroPreview();
}

async function toggleHeroBannerStatus(id) {
  try {
    const res = await fetch(`${HERO_API_URL}/${id}/toggle`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) loadHeroBannersAdmin();
  } catch (err) { }
}

function deleteHeroBanner(id) {
  openAlertModal('ยืนยันการลบภาพแบนเนอร์?', 'ต้องการลบภาพแบนเนอร์นี้ออกจากระบบใช่หรือไม่?', 'warning', true, async () => {
    try {
      const res = await fetch(`${HERO_API_URL}/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        openAlertModal('ลบสำเร็จ!', 'ลบภาพแบนเนอร์เรียบร้อยแล้ว', 'success');
        loadHeroBannersAdmin();
      }
    } catch (err) { }
  });
}

function setPostAsHero(id) {
  const post = allPostsCache.find(p => p.id == id);
  if (!post) return;
  switchAdminTab('hero');
  document.getElementById('hero-edit-id').value = '';
  document.getElementById('hero-input-tag').value = post.category === 'news' ? 'ข่าวประชาสัมพันธ์' : 'กิจกรรม';
  document.getElementById('hero-input-title').value = post.title || '';
  document.getElementById('hero-input-subtitle').value = post.description ? post.description.substring(0, 150) : '';
  document.getElementById('hero-input-link').value = '#news-section';
  document.getElementById('hero-current-image').value = post.image_url || 'images/welcome-hero.jpg';
  document.getElementById('preview-hero-img').src = resolveMediaUrl(post.image_url) || 'images/welcome-hero.jpg';
  updateHeroPreview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  openAlertModal('นำเข้าข้อมูลสำเร็จ', `ดึงข้อมูลเรื่อง "${post.title}" เข้าสู่ฟอร์มแบนเนอร์แล้ว`, 'success');
}

