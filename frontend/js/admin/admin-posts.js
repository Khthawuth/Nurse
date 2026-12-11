/* ================= Admin Module 1: ข่าวสารและกิจกรรม ================= */
// ================= 1. ข่าวสารและกิจกรรม =================
let allPostsCache = [];
let filteredPosts = [];
let postsCurrentPage = 1;
let currentPostCategoryFilter = 'all';
const POSTS_PER_PAGE = 10;

function togglePostForm(show = true) {
  const box = document.getElementById('posts-form-box');
  if (show) {
    box.classList.add('active');
    box.scrollIntoView({ behavior: 'smooth' });
  } else {
    box.classList.remove('active');
    resetForm();
  }
}

function openNewPostForm() {
  resetForm();
  togglePostForm(true);
}

function togglePinCheckbox() {
  const chk = document.getElementById('is_pinned');
  chk.checked = !chk.checked;
  updatePinButtonState();
}

function updatePinButtonState() {
  const chk = document.getElementById('is_pinned');
  const btn = document.getElementById('pin-toggle-button');
  if (chk.checked) {
    btn.classList.add('pinned');
    btn.innerHTML = '<i class="fa-solid fa-thumbtack"></i> <span>ปักหมุดแล้ว (แสดงบนสุด)</span>';
  } else {
    btn.classList.remove('pinned');
    btn.innerHTML = '<i class="fa-solid fa-thumbtack"></i> <span>ปักหมุดข่าวนี้ไว้บนสุด (Pin to Top)</span>';
  }
}

function setPostCategoryFilter(cat, btn) {
  currentPostCategoryFilter = cat;
  document.querySelectorAll('.filter-chips-row .filter-chip').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  filterPostsLive();
}

function updateCategoryChipCounts() {
  const countAll = allPostsCache.length;
  const countNews = allPostsCache.filter(p => p.category === 'news').length;
  const countActivity = allPostsCache.filter(p => p.category === 'activity').length;
  const countPinned = allPostsCache.filter(p => p.is_pinned == 1 || p.is_pinned === true).length;

  const elAll = document.getElementById('chip-count-all');
  const elNews = document.getElementById('chip-count-news');
  const elAct = document.getElementById('chip-count-activity');
  const elPin = document.getElementById('chip-count-pinned');

  if (elAll) elAll.innerText = countAll;
  if (elNews) elNews.innerText = countNews;
  if (elAct) elAct.innerText = countActivity;
  if (elPin) elPin.innerText = countPinned;
}

async function handleRefreshPosts(btn) {
  setBtnRefreshing(btn, true);
  await loadPosts();
  setTimeout(() => setBtnRefreshing(btn, false), 400);
}

async function loadPosts() {
  try {
    const res = await fetch(API_URL);
    const data = await res.json();
    allPostsCache = Array.isArray(data) ? data : [];
    updateCategoryChipCounts();
    filterPostsLive();
    updateKPIStats();
  } catch (err) {
    const tbody = document.getElementById('posts-list');
    if (tbody) tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#ef4444; padding:24px;">เกิดข้อผิดพลาดในการโหลดข้อมูล</td></tr>';
  }
}

function filterPostsLive() {
  const q = document.getElementById('posts-search-input').value.toLowerCase().trim();
  let results = [...allPostsCache];

  if (currentPostCategoryFilter === 'news') {
    results = results.filter(p => p.category === 'news');
  } else if (currentPostCategoryFilter === 'activity') {
    results = results.filter(p => p.category === 'activity');
  } else if (currentPostCategoryFilter === 'pinned') {
    results = results.filter(p => p.is_pinned == 1 || p.is_pinned === true);
  }

  if (q) {
    results = results.filter(p => (p.title && p.title.toLowerCase().includes(q)) || (p.description && p.description.toLowerCase().includes(q)));
  }

  filteredPosts = results;
  postsCurrentPage = 1;
  renderPostsTable(1);
}

function renderPostsTable(page = 1) {
  const tbody = document.getElementById('posts-list');
  const countInfo = document.getElementById('posts-count-info');
  const pageSummary = document.getElementById('posts-page-summary');
  const paginationControls = document.getElementById('posts-pagination-controls');
  if (!tbody) return;

  const totalItems = filteredPosts.length;
  if (totalItems === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #94a3b8; padding: 32px;"><i class="fa-regular fa-folder-open" style="font-size: 32px; display: block; margin-bottom: 8px; color: #cbd5e1;"></i>ไม่พบรายการข้อมูล</td></tr>`;
    if (countInfo) countInfo.innerText = 'ทั้งหมด 0 รายการ';
    if (pageSummary) pageSummary.innerText = '';
    if (paginationControls) paginationControls.innerHTML = '';
    return;
  }

  const totalPages = Math.ceil(totalItems / POSTS_PER_PAGE) || 1;
  if (page < 1) page = 1;
  if (page > totalPages) page = totalPages;
  postsCurrentPage = page;

  const startIndex = (page - 1) * POSTS_PER_PAGE;
  const endIndex = Math.min(startIndex + POSTS_PER_PAGE, totalItems);
  const pageItems = filteredPosts.slice(startIndex, endIndex);

  tbody.innerHTML = pageItems.map(item => {
    const isPinned = item.is_pinned == 1 || item.is_pinned === true;
    const isNews = item.category === 'news';
    const categoryBadge = isNews
      ? '<span style="color:#0284c7; font-weight:600; background:#e0f2fe; padding:3px 10px; border-radius:6px; font-size:12px; display:inline-block; white-space:nowrap;">ข่าวสาร</span>'
      : '<span style="color:#059669; font-weight:600; background:#dcfce7; padding:3px 10px; border-radius:6px; font-size:12px; display:inline-block; white-space:nowrap;">กิจกรรม</span>';

    const fileChip = item.file_url
      ? `<a href="${resolveMediaUrl(item.file_url)}" target="_blank" class="file-chip"><i class="fa-solid fa-file-pdf"></i> เอกสาร</a>`
      : '<span style="color:#94a3b8; font-size:12px;">ไม่มี</span>';

    return `
      <tr>
        <td style="vertical-align: middle;"><img src="${resolveMediaUrl(item.image_url)}" class="thumb" onerror="this.src='https://via.placeholder.com/80x55?text=No+Image'"></td>
        <td style="vertical-align: middle;">
          ${isPinned ? '<span class="badge-pin"><i class="fa-solid fa-thumbtack"></i> ปักหมุด</span><br>' : ''}
          <strong style="color: #0f172a; font-size: 14px;">${escapeHtml(item.title)}</strong>
          <div style="font-size: 12px; color: #64748b; margin-top: 3px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center;">
            <span>วันที่บันทึก: ${escapeHtml(item.created_at || '-')}</span>
            <span style="color: #0284c7; font-weight: 600;"><i class="fa-regular fa-eye"></i> ยอดเข้าชม: ${Number(item.views || 0).toLocaleString('th-TH')} ครั้ง</span>
          </div>
        </td>
        <td style="vertical-align: middle; text-align: center;">${categoryBadge}</td>
        <td style="vertical-align: middle; text-align: center;">${fileChip}</td>
        <td style="vertical-align: middle; text-align: center;">
          <div class="action-btn-group">
            <button type="button" class="btn-action-modern btn-action-edit" title="แก้ไข" onclick="startEdit(${item.id})"><i class="fa-solid fa-pen"></i></button>
            <button type="button" class="btn-action-modern btn-action-delete" title="ลบ" onclick="askDelete(${item.id})"><i class="fa-solid fa-trash"></i></button>
            <button type="button" class="btn-info-star" title="นำขึ้นเป็นภาพไฮไลท์เด่นด้านบนสุด" onclick="setPostAsHero(${item.id})"><i class="fa-solid fa-star"></i> ไฮไลท์</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  if (countInfo) countInfo.innerHTML = `ทั้งหมด <strong>${totalItems}</strong> รายการ (แสดงหน้าละ ${POSTS_PER_PAGE} รายการ)`;
  if (pageSummary) pageSummary.innerHTML = `แสดงรายการที่ <strong>${startIndex + 1} - ${endIndex}</strong> จากทั้งหมด <strong>${totalItems}</strong> รายการ`;

  if (paginationControls) {
    if (totalItems <= POSTS_PER_PAGE) {
      paginationControls.innerHTML = '';
    } else {
      let html = `<button type="button" class="pagination-btn-modern" ${page === 1 ? 'disabled' : ''} onclick="changePostsPage(${page - 1})"><i class="fa-solid fa-chevron-left"></i> ก่อนหน้า</button>`;
      for (let p = 1; p <= totalPages; p++) {
        if (p === 1 || p === totalPages || (p >= page - 2 && p <= page + 2)) {
          html += `<button type="button" class="pagination-btn-modern ${p === page ? 'active' : ''}" onclick="changePostsPage(${p})">${p}</button>`;
        } else if (p === page - 3 || p === page + 3) {
          html += `<span style="padding: 0 4px; color: #94a3b8;">...</span>`;
        }
      }
      html += `<button type="button" class="pagination-btn-modern" ${page === totalPages ? 'disabled' : ''} onclick="changePostsPage(${page + 1})">ถัดไป <i class="fa-solid fa-chevron-right"></i></button>`;
      paginationControls.innerHTML = html;
    }
  }
}

function changePostsPage(p) {
  postsCurrentPage = p;
  renderPostsTable(p);
}

async function savePostData() {
  const editId = document.getElementById('edit-id').value;
  const isEditing = editId !== '';
  const title = document.getElementById('title').value.trim();
  const description = document.getElementById('description').value.trim();
  const imageFiles = document.getElementById('image').files;
  const docFile = document.getElementById('document').files[0];

  if (!title || !description) {
    openAlertModal('ข้อมูลไม่ครบถ้วน', 'กรุณาระบุหัวข้อเรื่องและเนื้อหารายละเอียด', 'warning');
    return;
  }
  if (!isEditing && (!imageFiles || imageFiles.length === 0)) {
    openAlertModal('ข้อมูลไม่ครบถ้วน', 'กรุณาเลือกรูปภาพประกอบข่าวอย่างน้อย 1 รูป', 'warning');
    return;
  }

  const saveBtn = document.getElementById('btn-save');
  saveBtn.disabled = true;
  saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> กำลังบันทึก...';

  const formData = new FormData();
  formData.append('category', document.getElementById('category').value);
  formData.append('is_pinned', document.getElementById('is_pinned').checked ? '1' : '0');
  formData.append('title', title);
  formData.append('description', description);
  if (imageFiles && imageFiles.length > 0) {
    for (let i = 0; i < imageFiles.length; i++) formData.append('images', imageFiles[i]);
  }
  if (docFile) formData.append('document', docFile);

  try {
    const url = isEditing ? `${API_URL}/${editId}` : API_URL;
    const method = isEditing ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData
    });
    const result = await res.json();
    saveBtn.disabled = false;
    saveBtn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> บันทึกข้อมูลขึ้นหน้าเว็บ';

    if (res.ok) {
      openAlertModal('บันทึกสำเร็จ!', isEditing ? 'อัปเดตข้อมูลข่าวสารเรียบร้อยแล้ว' : 'เผยแพร่ข่าวสารขึ้นหน้าเว็บเรียบร้อยแล้ว', 'success');
      togglePostForm(false);
      loadPosts();
    } else {
      openAlertModal('ผิดพลาด', result.error || 'ไม่สามารถบันทึกข้อมูลได้', 'error');
    }
  } catch (err) {
    saveBtn.disabled = false;
    saveBtn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> บันทึกข้อมูลขึ้นหน้าเว็บ';
    openAlertModal('การเชื่อมต่อขัดข้อง', 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ Backend ได้', 'error');
  }
}

async function startEdit(id) {
  try {
    const res = await fetch(`${API_URL}/${id}`);
    const data = await res.json();

    document.getElementById('edit-id').value = data.id;
    document.getElementById('category').value = data.category;
    document.getElementById('is_pinned').checked = data.is_pinned === 1;
    updatePinButtonState();
    document.getElementById('title').value = data.title;
    document.getElementById('description').value = data.description;
    document.getElementById('image').value = '';
    document.getElementById('document').value = '';
    selectedPostImages = [];

    const imgList = document.getElementById('image-preview-list');
    if (data.image_url) {
      imgList.innerHTML = `
        <div style="width: 100%; margin-top: 10px;">
          <span style="font-size: 12.5px; color: #64748b; font-weight: 600; display: block; margin-bottom: 6px;">
            <i class="fa-solid fa-circle-info" style="color: #0284c7;"></i> รูปภาพเดิมในระบบ (หากเลือกรูปใหม่ด้านบน ระบบจะอัปเดตแทนที่รูปเดิม):
          </span>
          <div class="upload-preview-card" style="width: 140px; aspect-ratio: 16/10;">
            <img src="${escapeHtml(resolveMediaUrl(data.image_url))}" class="upload-preview-thumb">
            <span class="upload-badge-cover"><i class="fa-solid fa-image"></i> รูปปัจจุบัน</span>
          </div>
        </div>
      `;
    } else {
      imgList.innerHTML = '';
    }

    const docContainer = document.getElementById('doc-preview-container');
    if (data.file_url) {
      docContainer.innerHTML = `
        <div class="doc-attachment-card" style="background: #f8fafc; border-color: #cbd5e1;">
          <div class="doc-attachment-left">
            <div class="doc-attachment-icon"><i class="fa-solid fa-file-lines"></i></div>
            <div class="doc-attachment-info">
              <h5>เอกสารแนบเดิมที่มีในระบบ</h5>
              <span><a href="${escapeHtml(resolveMediaUrl(data.file_url))}" target="_blank" style="color: #0284c7; text-decoration: underline;">คลิกเปิดดูไฟล์</a></span>
            </div>
          </div>
        </div>
      `;
    } else {
      docContainer.innerHTML = '';
    }

    document.getElementById('form-mode-title').innerHTML = `<i class="fa-solid fa-pen-to-square"></i> แก้ไขข้อมูล (ID: ${data.id})`;
    togglePostForm(true);
  } catch (err) {
    openAlertModal('ผิดพลาด', 'ดึงข้อมูลไม่สำเร็จ', 'error');
  }
}

function resetForm() {
  document.getElementById('edit-id').value = '';
  document.getElementById('title').value = '';
  document.getElementById('description').value = '';
  document.getElementById('image').value = '';
  document.getElementById('document').value = '';
  selectedPostImages = [];
  document.getElementById('is_pinned').checked = false;
  updatePinButtonState();
  document.getElementById('image-preview-list').innerHTML = '';
  document.getElementById('doc-preview-container').innerHTML = '';
  document.getElementById('form-mode-title').innerHTML = '<i class="fa-solid fa-pen-nib"></i> เขียนข่าวประชาสัมพันธ์ / กิจกรรมใหม่';
}

function openPostPreviewModal() {
  const title = document.getElementById('title').value.trim();
  const description = document.getElementById('description').value.trim();
  const category = document.getElementById('category').value;
  const isPinned = document.getElementById('is_pinned').checked;
  const imageFiles = document.getElementById('image').files;
  const docFile = document.getElementById('document').files[0];
  const editId = document.getElementById('edit-id').value;

  if (!title) {
    openAlertModal('ข้อมูลไม่ครบถ้วน', 'กรุณาระบุหัวข้อเรื่องเพื่อดูตัวอย่าง', 'warning');
    return;
  }

  let previewImg = 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?w=500&auto=format&fit=crop&q=80';
  if (imageFiles && imageFiles.length > 0) {
    previewImg = URL.createObjectURL(imageFiles[0]);
  } else if (editId) {
    const existing = allPostsCache.find(p => p.id == editId);
    if (existing && existing.image_url) previewImg = resolveMediaUrl(existing.image_url);
  }

  const isNews = category === 'news';
  const catLabel = isNews ? 'ข่าวประชาสัมพันธ์' : 'กิจกรรมและโครงการ';
  const docName = docFile ? docFile.name : '';
  const now = new Date();
  const thaiDate = now.toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });

  const contentBox = document.getElementById('preview-modal-content');
  contentBox.innerHTML = `
    <div style="display: grid; grid-template-columns: 300px 1fr; gap: 24px; align-items: start;">
      <div>
        <div style="font-size: 12.5px; font-weight: 700; color: #84339c; margin-bottom: 8px;">
          <i class="fa-solid fa-table-cells-large"></i> 1. มุมมองการ์ดบนหน้าแรก
        </div>
        <article class="news-card" style="box-shadow: 0 4px 16px rgba(0,0,0,0.08); pointer-events: none;">
          ${isPinned ? `
            <div class="pinned-badge" style="position: absolute; top: 12px; left: 12px;">
              <i class="fa-solid fa-thumbtack"></i> ปักหมุด
            </div>` : ''}
          <div class="card-media" style="height: 180px;">
            <img src="${previewImg}" style="width: 100%; height: 100%; object-fit: cover;">
            <span class="category-tag">${catLabel}</span>
          </div>
          <div class="card-body">
            <div class="card-meta">
              <span><i class="fa-regular fa-calendar"></i> ${thaiDate}</span>
            </div>
            <h4 class="card-title" style="font-size: 15px; margin-bottom: 6px;">${escapeHtml(title)}</h4>
            <p class="card-text" style="font-size: 13px;">${escapeHtml(description || 'ไม่มีเนื้อหารายละเอียด...')}</p>
            <div class="card-link-btn" style="color: #84339c; font-weight: 700; font-size: 12.5px;">
              อ่านรายละเอียด <i class="fa-solid fa-arrow-right"></i>
            </div>
          </div>
        </article>
      </div>

      <div>
        <div style="font-size: 12.5px; font-weight: 700; color: #84339c; margin-bottom: 8px;">
          <i class="fa-solid fa-newspaper"></i> 2. มุมมองเมื่อกดอ่านรายละเอียดฉบับเต็ม
        </div>
        <div style="background: #fafafc; border: 1.5px solid #e2e8f0; border-radius: 14px; padding: 22px;">
          <span style="display: inline-block; background: ${isNews ? '#e0f2fe' : '#dcfce7'}; color: ${isNews ? '#0369a1' : '#15803d'}; font-size: 11.5px; font-weight: 700; padding: 4px 12px; border-radius: 50px; margin-bottom: 10px;">
            ${catLabel}
          </span>
          <h3 style="margin: 0 0 10px; color: #0f172a; font-size: 18px; line-height: 1.4;">${escapeHtml(title)}</h3>
          <div style="font-size: 12px; color: #64748b; margin-bottom: 16px;">
            <i class="fa-regular fa-calendar"></i> เผยแพร่เมื่อ: ${thaiDate}
          </div>
          <div style="width: 100%; height: 220px; border-radius: 10px; overflow: hidden; margin-bottom: 16px; background: #e2e8f0;">
            <img src="${previewImg}" style="width: 100%; height: 100%; object-fit: cover;">
          </div>
          <p style="font-size: 13.5px; color: #334155; line-height: 1.7; white-space: pre-wrap; margin: 0 0 16px;">${escapeHtml(description || 'ไม่มีเนื้อหารายละเอียด')}</p>
          ${docName ? `
            <div style="display: inline-flex; align-items: center; gap: 8px; background: #ffffff; border: 1.5px solid #cbd5e1; padding: 8px 14px; border-radius: 8px; font-size: 13px; color: #0284c7; font-weight: 600;">
              <i class="fa-solid fa-file-pdf"></i> เอกสารแนบ: ${escapeHtml(docName)}
            </div>` : ''}
        </div>
      </div>
    </div>
  `;

  const modal = document.getElementById('admin-preview-modal');
  modal.classList.remove('hidden');
  modal.style.display = 'flex';
}

function closePostPreviewModal(event) {
  if (!event || event.target.id === 'admin-preview-modal' || event.target.closest('.btn-close-modal') || event.target.closest('.btn-action-modern') || event.target.closest('.btn-refresh-modern')) {
    const modal = document.getElementById('admin-preview-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
  }
}

function confirmSaveFromPreview() {
  const modal = document.getElementById('admin-preview-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
  }
  savePostData();
}

function askDelete(id) {
  openAlertModal('ยืนยันการลบข้อมูล?', 'ต้องการลบรายการนี้ออกจากระบบอย่างถาวรใช่หรือไม่?', 'warning', true, async () => {
    try {
      const res = await fetch(`${API_URL}/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        allPostsCache = allPostsCache.filter(p => p.id != id);
        filterPostsLive();
        updateKPIStats();
      } else {
        const errData = await res.json();
        openAlertModal('ผิดพลาด', errData.error || 'ลบข้อมูลไม่สำเร็จ', 'error');
      }
    } catch (err) {
      openAlertModal('ผิดพลาด', 'เชื่อมต่อล้มเหลว', 'error');
    }
  });
}

// ================= Modern File & Image Upload Management =================
let selectedPostImages = [];

function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function previewSelectedImages(event) {
  const files = event.target.files;
  if (!files || files.length === 0) return;
  handlePostImagesInput(files);
}

function handlePostImagesInput(files) {
  if (!files || files.length === 0) return;
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (!selectedPostImages.some(f => f.name === file.name && f.size === file.size)) {
      selectedPostImages.push(file);
    }
  }
  syncPostImageInput();
  renderPostImagePreviews();
}

function syncPostImageInput() {
  const input = document.getElementById('image');
  if (!input) return;
  const dt = new DataTransfer();
  selectedPostImages.forEach(file => dt.items.add(file));
  input.files = dt.files;
}

function removePostImage(index) {
  if (index >= 0 && index < selectedPostImages.length) {
    selectedPostImages.splice(index, 1);
    syncPostImageInput();
    renderPostImagePreviews();
  }
}

function clearAllPostImages() {
  selectedPostImages = [];
  const input = document.getElementById('image');
  if (input) input.value = '';
  renderPostImagePreviews();
}

function renderPostImagePreviews() {
  const list = document.getElementById('image-preview-list');
  if (!list) return;

  if (selectedPostImages.length === 0) {
    list.innerHTML = '';
    return;
  }

  let html = `
    <div class="upload-preview-toolbar" style="width: 100%;">
      <span style="font-size: 13px; font-weight: 700; color: #6c2682;">
        <i class="fa-solid fa-images"></i> เลือกไว้ทั้งหมด ${selectedPostImages.length} รูป (รูปแรกเป็นภาพหน้าปก)
      </span>
      <button type="button" class="btn-clear-files" onclick="clearAllPostImages()" title="ยกเลิกรูปทั้งหมดที่เลือก">
        <i class="fa-solid fa-trash-can"></i> ยกเลิกทั้งหมด
      </button>
    </div>
    <div class="upload-preview-grid" style="width: 100%;">
  `;

  selectedPostImages.forEach((file, idx) => {
    const objectUrl = URL.createObjectURL(file);
    const isCover = idx === 0;
    html += `
      <div class="upload-preview-card" title="${escapeHtml(file.name)}">
        <img src="${objectUrl}" class="upload-preview-thumb" onload="URL.revokeObjectURL(this.src)">
        ${isCover ? '<span class="upload-badge-cover"><i class="fa-solid fa-star"></i> หน้าปก</span>' : ''}
        <button type="button" class="upload-btn-remove" onclick="removePostImage(${idx})" title="ยกเลิก / ลบรูปนี้ออก">
          <i class="fa-solid fa-xmark"></i>
        </button>
        <div class="upload-card-footer">
          ${escapeHtml(file.name)} • ${formatFileSize(file.size)}
        </div>
      </div>
    `;
  });

  html += `</div>`;
  list.innerHTML = html;
}

function previewSelectedDocument(event) {
  const file = event.target.files && event.target.files[0];
  handlePostDocumentInput(file);
}

function handlePostDocumentInput(file) {
  const container = document.getElementById('doc-preview-container');
  if (!container) return;
  if (!file) {
    container.innerHTML = '';
    return;
  }

  const isPdf = file.name.toLowerCase().endsWith('.pdf');
  const iconClass = isPdf ? 'fa-file-pdf' : 'fa-file-word';
  const iconColor = isPdf ? '#dc2626' : '#2563eb';
  const iconBg = isPdf ? '#fee2e2' : '#dbeafe';

  container.innerHTML = `
    <div class="doc-attachment-card">
      <div class="doc-attachment-left">
        <div class="doc-attachment-icon" style="background: ${iconBg}; color: ${iconColor};">
          <i class="fa-solid ${iconClass}"></i>
        </div>
        <div class="doc-attachment-info">
          <h5>${escapeHtml(file.name)}</h5>
          <span><i class="fa-solid fa-hard-drive"></i> ขนาด ${formatFileSize(file.size)} • พร้อมอัปโหลด</span>
        </div>
      </div>
      <button type="button" class="btn-remove-attachment" onclick="clearSelectedDocument()" title="ยกเลิกไฟล์เอกสารนี้">
        <i class="fa-solid fa-xmark"></i> ยกเลิกไฟล์นี้
      </button>
    </div>
  `;
}

function clearSelectedDocument() {
  const docInput = document.getElementById('document');
  if (docInput) docInput.value = '';
  const container = document.getElementById('doc-preview-container');
  if (container) container.innerHTML = '';
}

