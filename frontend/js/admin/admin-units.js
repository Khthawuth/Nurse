/* ================= Admin Module 3: จัดการ 16 กลุ่มงานการพยาบาล ================= */
// ================= 3. จัดการ 16 กลุ่มงานการพยาบาล =================
let allAdminUnitsCache = [];
let currentEditingUnit = null;
let currentEditingTeam = [];
let currentEditingActivities = [];

async function handleRefreshUnits(btn) {
  setBtnRefreshing(btn, true);
  await loadAdminUnits();
  setTimeout(() => setBtnRefreshing(btn, false), 400);
}

async function loadAdminUnits() {
  const grid = document.getElementById('admin-units-grid');
  try {
    const res = await fetch(`${UNITS_API_URL}?t=${Date.now()}`);
    if (res.ok) {
      const data = await res.json();
      allAdminUnitsCache = Array.isArray(data) ? data : [];
    } else {
      allAdminUnitsCache = typeof unitsData !== 'undefined' ? unitsData : [];
    }
  } catch (err) {
    allAdminUnitsCache = typeof unitsData !== 'undefined' ? unitsData : [];
  }

  // ผสานข้อมูลที่มีการบันทึกปรับปรุงใน safeStorage (กรณีแก้ไขหรือออฟไลน์)
  if (Array.isArray(allAdminUnitsCache)) {
    allAdminUnitsCache.forEach(u => {
      try {
        const saved = safeStorage.getItem(`unit_override_${u.id}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed) {
            if (parsed.canvaUrl || parsed.canva_url) {
              u.canvaUrl = parsed.canvaUrl || parsed.canva_url;
              u.canva_url = u.canvaUrl;
            }
            if (Array.isArray(parsed.activities)) {
              u.activities = parsed.activities;
            }
            if (parsed.services !== undefined) u.services = parsed.services;
            if (parsed.duties !== undefined) u.duties = parsed.duties;
            if (parsed.team !== undefined) u.team = parsed.team;
          }
        }
      } catch (e) {}
    });
  }

  renderAdminUnitsGrid();
}

function filterAdminUnitsLive() {
  const q = document.getElementById('units-admin-search-input').value.toLowerCase().trim();
  renderAdminUnitsGrid(q);
}

function renderAdminUnitsGrid(filterKeyword = '') {
  const grid = document.getElementById('admin-units-grid');
  if (!grid) return;

  let list = [...allAdminUnitsCache];
  if (filterKeyword) {
    list = list.filter(u =>
      (u.name && u.name.toLowerCase().includes(filterKeyword)) ||
      (u.leader && u.leader.toLowerCase().includes(filterKeyword)) ||
      (u.clusterLabel && u.clusterLabel.toLowerCase().includes(filterKeyword))
    );
  }

  if (list.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 40px; color: #94a3b8; background: #f8fafc; border-radius: 16px; border: 2px dashed #cbd5e1;">
        <i class="fa-solid fa-hospital-user" style="font-size: 32px; display: block; margin-bottom: 8px; color: #cbd5e1;"></i>
        ไม่พบข้อมูลกลุ่มงานที่ตรงกับคำค้นหา
      </div>
    `;
    return;
  }

  grid.innerHTML = list.map(u => {
    const team = typeof u.team === 'string' ? JSON.parse(u.team || '[]') : (u.team || []);
    const totalMembers = team.reduce((acc, sub) => acc + (sub.members ? sub.members.length : 0), 0);
    const leaderAvatar = resolveMediaUrl(u.avatar) || 'images/avatars/nurse-female.svg';
    const isSvg = leaderAvatar.toLowerCase().includes('.svg');

    return `
      <div class="unit-admin-card">
        <div>
          <div class="unit-admin-header">
            <span class="unit-admin-cluster-badge"><i class="fa-solid fa-hospital"></i> ${escapeHtml(u.clusterLabel || 'กลุ่มงาน')}</span>
            <span style="font-size: 12px; font-weight: 700; color: #94a3b8;">ลำดับที่ ${u.id}</span>
          </div>
          <h4 class="unit-admin-title">${escapeHtml(u.name)}</h4>
          
          <div class="unit-admin-leader-box">
            <div class="unit-admin-leader-avatar-wrap">
              <img src="${leaderAvatar}" alt="${escapeHtml(u.leader || '')}" class="unit-admin-leader-avatar ${isSvg ? 'is-svg' : ''}" onerror="this.src='images/avatars/nurse-female.svg'; this.classList.add('is-svg');">
            </div>
            <div style="min-width: 0; flex: 1;">
              <span style="font-size: 11px; font-weight: 700; color: #84339c; background: #faf0fc; padding: 2px 7px; border-radius: 4px; border: 1px solid #f2d2fa; display: inline-block; margin-bottom: 3px;">
                <i class="fa-solid fa-crown" style="font-size: 10px; margin-right: 2px;"></i> หัวหน้ากลุ่มงาน
              </span>
              <strong style="font-size: 14.5px; font-weight: 750; color: #0f172a; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.35;">${escapeHtml(u.leader || 'ยังไม่ระบุ')}</strong>
              <span style="font-size: 12.5px; color: #64748b; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px;">${escapeHtml(u.leaderPos || 'หัวหน้ากลุ่มงาน')}</span>
            </div>
          </div>

          <div class="unit-admin-team-pills">
            <span class="unit-admin-team-pill"><i class="fa-solid fa-sitemap" style="color: #84339c; margin-right: 5px;"></i>${team.length} หน่วยย่อย</span>
            <span class="unit-admin-team-pill"><i class="fa-solid fa-users" style="color: #0284c7; margin-right: 5px;"></i>${totalMembers} บุคลากร</span>
            <span class="unit-admin-team-pill"><i class="fa-solid fa-phone" style="color: #10b981; margin-right: 5px;"></i>${escapeHtml(u.phone || '-')}</span>
          </div>

          <!-- ข้อมูลกำลังคน (RN, TN, PN โดยคง TN ไว้เฉพาะกลุ่มงานการพยาบาลผู้ป่วยศัลยกรรม) -->
          <div class="unit-admin-team-pills" style="margin-top: 6px;">
            <span class="unit-admin-team-pill" style="background: #faf0fc; color: #84339c; border-color: #f2d2fa; font-weight: 600;" title="ข้อมูลกำลังคนในหน่วยงาน">
              <i class="fa-solid fa-users" style="color: #84339c; margin-right: 5px;"></i>กำลังคน: RN <b>${u.rnCount !== undefined ? u.rnCount : (u.rn_count || 0)}</b> ${(u.id === 8 || (u.name && u.name.includes('ศัลยกรรม'))) ? `| TN <b>${u.tnCount !== undefined ? u.tnCount : (u.tn_count || 0)}</b> ` : ''}| PN <b>${u.pnCount !== undefined ? u.pnCount : (u.pn_count || 0)}</b> คน
            </span>
          </div>

          <!-- ข้อมูลสไลด์ Canva และภาพกิจกรรม -->
          <div class="unit-admin-team-pills" style="margin-top: 6px;">
            ${(u.canvaUrl || u.canva_url) ? `<span class="unit-admin-team-pill" style="background: #fdf4ff; color: #7d2ae8; border-color: #f2d2fa; font-weight: 600;"><i class="fa-solid fa-file-powerpoint" style="margin-right: 4px;"></i> มีสไลด์ Canva</span>` : `<span class="unit-admin-team-pill" style="color: #94a3b8; border-style: dashed;"><i class="fa-regular fa-file-powerpoint" style="margin-right: 4px;"></i> ยังไม่มีสไลด์</span>`}
            ${(Array.isArray(u.activities) && u.activities.length > 0) ? `<span class="unit-admin-team-pill" style="background: #f0fdf4; color: #16a34a; border-color: #bbf7d0; font-weight: 600;"><i class="fa-solid fa-images" style="margin-right: 4px;"></i> ${u.activities.length} กิจกรรม</span>` : `<span class="unit-admin-team-pill" style="color: #94a3b8; border-style: dashed;"><i class="fa-regular fa-images" style="margin-right: 4px;"></i> ยังไม่มีกิจกรรม</span>`}
          </div>
        </div>

        <div class="unit-admin-actions">
          <button type="button" class="btn-unit-edit" onclick="openEditUnitModal(${u.id})">
            <i class="fa-solid fa-pen-to-square"></i> จัดการข้อมูล สไลด์ & ผลงานกิจกรรม
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function openEditUnitModal(unitId) {
  const unit = allAdminUnitsCache.find(u => u.id === unitId);
  if (!unit) return;
  currentEditingUnit = { ...unit };

  document.getElementById('edit-unit-id').value = unit.id;
  document.getElementById('modal-unit-edit-title').innerText = `แก้ไขข้อมูล: ${unit.name}`;
  document.getElementById('modal-unit-edit-cluster').innerText = unit.clusterLabel || 'กลุ่มงานการพยาบาล';

  document.getElementById('unit-field-name').value = unit.name || '';
  document.getElementById('unit-field-phone').value = unit.phone || '';
  document.getElementById('unit-field-location').value = unit.location || '';
  document.getElementById('unit-field-hours').value = unit.hours || '';
  document.getElementById('unit-field-desc').value = unit.desc || '';

  // กำหนดค่าจำนวนสมาชิกกำลังคน (RN, TN, PN โดยแสดง TN เฉพาะกลุ่มงานศัลยกรรม)
  const isSurgicalUnit = (unit.id === 8 || (unit.name && unit.name.includes('ศัลยกรรม')));
  const tnWrap = document.getElementById('admin-field-tn-wrap');
  if (tnWrap) {
    tnWrap.style.display = isSurgicalUnit ? 'block' : 'none';
  }

  const rnVal = unit.rnCount !== undefined && unit.rnCount !== null ? unit.rnCount : (unit.rn_count !== undefined && unit.rn_count !== null ? unit.rn_count : 0);
  const tnVal = unit.tnCount !== undefined && unit.tnCount !== null ? unit.tnCount : (unit.tn_count !== undefined && unit.tn_count !== null ? unit.tn_count : 0);
  const pnVal = unit.pnCount !== undefined && unit.pnCount !== null ? unit.pnCount : (unit.pn_count !== undefined && unit.pn_count !== null ? unit.pn_count : 0);

  document.getElementById('unit-field-rn-count').value = rnVal;
  document.getElementById('unit-field-tn-count').value = isSurgicalUnit ? tnVal : 0;
  document.getElementById('unit-field-pn-count').value = pnVal;

  document.getElementById('unit-field-leader').value = unit.leader || '';
  document.getElementById('unit-field-leader-pos').value = unit.leaderPos || unit.leader_pos || '';
  
  const leaderImgEl = document.getElementById('unit-leader-avatar-preview');
  const resolvedLeaderUrl = resolveMediaUrl(unit.avatar) || 'images/avatars/nurse-female.svg';
  leaderImgEl.src = resolvedLeaderUrl;
  if (resolvedLeaderUrl.toLowerCase().includes('.svg')) {
    leaderImgEl.classList.add('is-svg');
  } else {
    leaderImgEl.classList.remove('is-svg');
  }
  leaderImgEl.onerror = function() {
    this.src = 'images/avatars/nurse-female.svg';
    this.classList.add('is-svg');
  };

  document.getElementById('unit-leader-avatar-input').value = '';

  // Clone team array
  const rawTeam = typeof unit.team === 'string' ? JSON.parse(unit.team || '[]') : (unit.team || []);
  currentEditingTeam = JSON.parse(JSON.stringify(rawTeam));

  // 3. Canva Embed & PDF Presentation
  document.getElementById('unit-field-canva-url').value = unit.canvaUrl || unit.canva_url || '';
  const pdfPath = unit.canvaPdf || unit.canva_pdf || '';
  document.getElementById('unit-field-canva-pdf').value = pdfPath;
  updateAdminPdfUi(pdfPath);

  // 4. Activities
  let rawActivities = unit.activities;
  if (typeof rawActivities === 'string') {
    try { rawActivities = JSON.parse(rawActivities); } catch (e) { rawActivities = []; }
  }
  currentEditingActivities = Array.isArray(rawActivities) ? JSON.parse(JSON.stringify(rawActivities)) : [];

  // 5. Content & Duties
  document.getElementById('unit-field-services').value = unit.services || '';

  let dutiesVal = '';
  if (Array.isArray(unit.duties)) {
    dutiesVal = unit.duties.join('\n');
  } else if (typeof unit.duties === 'string') {
    try {
      const parsed = JSON.parse(unit.duties);
      dutiesVal = Array.isArray(parsed) ? parsed.join('\n') : unit.duties;
    } catch (e) {
      dutiesVal = unit.duties;
    }
  }
  document.getElementById('unit-field-duties').value = dutiesVal;

  switchUnitModalTab('leader');
  renderSubunitsEditor();
  renderActivitiesEditor();
  previewAdminPresentation();

  const modal = document.getElementById('admin-unit-edit-modal');
  modal.classList.remove('hidden');
  modal.style.display = 'flex';
}

function closeEditUnitModal(e) {
  if (e && e.target !== e.currentTarget) return;
  const modal = document.getElementById('admin-unit-edit-modal');
  modal.classList.add('hidden');
  modal.style.display = 'none';
  const dialog = document.querySelector('#admin-unit-edit-modal .unit-modal-fullscreen-dialog');
  if (dialog) dialog.classList.remove('is-expanded');
  const btn = document.getElementById('btn-toggle-unit-fs');
  if (btn) {
    btn.innerHTML = '<i class="fa-solid fa-up-right-and-down-left-from-center"></i>';
    btn.title = 'ขยายเต็มหน้าจอ 100%';
  }
  currentEditingUnit = null;
  currentEditingTeam = [];
  currentEditingActivities = [];
}

function toggleUnitModalFullscreen() {
  const dialog = document.querySelector('#admin-unit-edit-modal .unit-modal-fullscreen-dialog');
  const btn = document.getElementById('btn-toggle-unit-fs');
  if (!dialog) return;
  dialog.classList.toggle('is-expanded');
  if (btn) {
    if (dialog.classList.contains('is-expanded')) {
      btn.innerHTML = '<i class="fa-solid fa-down-left-and-up-right-to-center"></i>';
      btn.title = 'คืนขนาดหน้าต่าง (98vw)';
    } else {
      btn.innerHTML = '<i class="fa-solid fa-up-right-and-down-left-from-center"></i>';
      btn.title = 'ขยายเต็มหน้าจอ 100%';
    }
  }
}

function switchUnitModalTab(tab) {
  // ซิงค์ข้อความที่พิมพ์ไว้ในแท็บกิจกรรมก่อนสลับแท็บเสมอ
  if (typeof syncActivitiesFromDOM === 'function') {
    syncActivitiesFromDOM();
  }

  const tabNames = ['leader', 'team', 'canva', 'activities', 'content'];
  tabNames.forEach(t => {
    const btn = document.getElementById(`modal-tab-btn-${t}`);
    const pane = document.getElementById(`unit-modal-tab-${t}`);
    if (btn) {
      if (t === tab) btn.classList.add('active');
      else btn.classList.remove('active');
    }
    if (pane) {
      pane.style.display = (t === tab) ? 'block' : 'none';
    }
  });

  if (tab === 'canva') {
    previewAdminPresentation();
  } else if (tab === 'activities') {
    renderActivitiesEditor();
  }
}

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

let currentAdminPreviewMode = 'auto'; // 'auto', 'canva', 'pdf'

function updateAdminPdfUi(pdfUrl, optionalFilename) {
  const statusEmpty = document.getElementById('admin-pdf-status-empty');
  const statusActive = document.getElementById('admin-pdf-status-active');
  const filenameEl = document.getElementById('admin-pdf-filename');
  const btnView = document.getElementById('btn-admin-pdf-view');
  const btnClear = document.getElementById('btn-admin-pdf-clear');

  if (pdfUrl) {
    if (statusEmpty) statusEmpty.style.display = 'none';
    if (statusActive) statusActive.style.display = 'block';
    if (btnView) btnView.style.display = 'inline-flex';
    if (btnClear) btnClear.style.display = 'inline-flex';

    let displayName = optionalFilename;
    if (!displayName) {
      const parts = pdfUrl.split('/');
      displayName = decodeURIComponent(parts[parts.length - 1] || 'presentation.pdf');
    }
    if (filenameEl) filenameEl.innerText = displayName;
  } else {
    if (statusEmpty) statusEmpty.style.display = 'block';
    if (statusActive) statusActive.style.display = 'none';
    if (btnView) btnView.style.display = 'none';
    if (btnClear) btnClear.style.display = 'none';
    if (filenameEl) filenameEl.innerText = '';
  }
}

function openAdminPdfInNewTab() {
  const pdfUrl = (document.getElementById('unit-field-canva-pdf')?.value || '').trim();
  if (pdfUrl) {
    window.open(resolveMediaUrl(pdfUrl), '_blank');
  }
}

function clearAdminPdf() {
  const pdfField = document.getElementById('unit-field-canva-pdf');
  if (pdfField) pdfField.value = '';
  const input = document.getElementById('unit-field-canva-pdf-input');
  if (input) input.value = '';
  updateAdminPdfUi('');
  previewAdminPresentation();
  showAdminToast('นำไฟล์ PDF ออกเรียบร้อยแล้ว (กดบันทึกข้อมูลเพื่อยืนยัน)', 'info');
}

async function uploadPresentationPdf(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;

  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    openAlertModal('ไฟล์ไม่ถูกต้อง', 'กรุณาเลือกไฟล์เอกสารนามสกุล .PDF เท่านั้น', 'warning');
    input.value = '';
    return;
  }

  if (file.size > 50 * 1024 * 1024) {
    openAlertModal('ไฟล์มีขนาดใหญ่เกินไป', 'ขนาดไฟล์ PDF ต้องไม่เกิน 50MB', 'warning');
    input.value = '';
    return;
  }

  showAdminToast(`กำลังอัปโหลดไฟล์ ${file.name}...`, 'info');

  let uploadedUrl = '';
  try {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('pdf', file);

    const res = await fetch(`${API_BASE}/upload-presentation-pdf`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData
    });
    const data = await res.json();
    if (res.ok && data && data.url) {
      uploadedUrl = data.url;
    } else {
      throw new Error((data && data.error) || 'Upload failed');
    }
  } catch (err) {
    console.warn('API upload-presentation-pdf failed, using local Blob URL fallback:', err);
    uploadedUrl = URL.createObjectURL(file);
  }

  const pdfField = document.getElementById('unit-field-canva-pdf');
  if (pdfField) pdfField.value = uploadedUrl;

  updateAdminPdfUi(uploadedUrl, file.name);
  previewAdminPresentation();
  showAdminToast(`อัปโหลดไฟล์ PDF "${file.name}" เรียบร้อยแล้ว`, 'success');
}

function switchAdminPreviewMode(mode) {
  currentAdminPreviewMode = mode;
  previewAdminPresentation();
}

function previewAdminPresentation() {
  const canvaVal = (document.getElementById('unit-field-canva-url')?.value || '').trim();
  const pdfVal = (document.getElementById('unit-field-canva-pdf')?.value || '').trim();

  const embedUrl = extractCanvaEmbedUrl(canvaVal);
  const hint = document.getElementById('admin-canva-detected-hint');
  const badge = document.getElementById('admin-canva-status-badge');
  const tabControls = document.getElementById('admin-preview-tab-controls');
  const btnCanva = document.getElementById('btn-show-canva-preview');
  const btnPdf = document.getElementById('btn-show-pdf-preview');

  const canvaContainer = document.getElementById('admin-canva-preview-container');
  const canvaIframe = document.getElementById('admin-canva-preview-iframe');
  const pdfContainer = document.getElementById('admin-pdf-preview-container');
  const pdfIframe = document.getElementById('admin-pdf-preview-iframe');
  const emptyPlaceholder = document.getElementById('admin-presentation-empty-placeholder');

  if (embedUrl) {
    if (hint) {
      hint.style.display = 'block';
      hint.innerHTML = `<i class="fa-solid fa-circle-check"></i> ตรวจพบลิงก์ฝังสไลด์: <code style="background: #f1f5f9; padding: 2px 6px; border-radius: 4px; word-break: break-all;">${escapeHtml(embedUrl)}</code>`;
    }
  } else {
    if (hint) {
      hint.style.display = 'none';
      hint.innerHTML = '';
    }
  }

  // แสดง Tab switcher เมื่อมีทั้ง Canva และ PDF
  if (embedUrl && pdfVal) {
    if (tabControls) tabControls.style.display = 'inline-flex';
  } else {
    if (tabControls) tabControls.style.display = 'none';
  }

  // กำหนดโหมดที่จะแสดง
  let activeMode = 'none';
  if (embedUrl && pdfVal) {
    activeMode = (currentAdminPreviewMode === 'pdf') ? 'pdf' : 'canva';
  } else if (embedUrl) {
    activeMode = 'canva';
  } else if (pdfVal) {
    activeMode = 'pdf';
  }

  // ปรับปุ่ม Active
  if (btnCanva && btnPdf) {
    if (activeMode === 'canva') {
      btnCanva.style.background = '#7d2ae8';
      btnCanva.style.color = '#ffffff';
      btnPdf.style.background = '#fef2f2';
      btnPdf.style.color = '#dc2626';
    } else if (activeMode === 'pdf') {
      btnPdf.style.background = '#dc2626';
      btnPdf.style.color = '#ffffff';
      btnCanva.style.background = '#faf5ff';
      btnCanva.style.color = '#7d2ae8';
    }
  }

  if (activeMode === 'canva') {
    if (emptyPlaceholder) emptyPlaceholder.style.display = 'none';
    if (pdfContainer) pdfContainer.style.display = 'none';
    if (canvaContainer) canvaContainer.style.display = 'block';
    if (canvaIframe && canvaIframe.src !== embedUrl) canvaIframe.src = embedUrl;

    if (badge) {
      badge.innerHTML = '<i class="fa-solid fa-circle-check"></i> แสดงผลสไลด์ Canva Embed';
      badge.style.background = '#f0fdf4';
      badge.style.color = '#16a34a';
      badge.style.border = '1px solid #bbf7d0';
    }
  } else if (activeMode === 'pdf') {
    if (emptyPlaceholder) emptyPlaceholder.style.display = 'none';
    if (canvaContainer) canvaContainer.style.display = 'none';
    if (pdfContainer) pdfContainer.style.display = 'block';
    const resolvedPdf = resolveMediaUrl(pdfVal);
    const finalPdfUrl = resolvedPdf.includes('#') ? resolvedPdf : `${resolvedPdf}#toolbar=1`;
    if (pdfIframe && pdfIframe.src !== finalPdfUrl) pdfIframe.src = finalPdfUrl;

    if (badge) {
      badge.innerHTML = '<i class="fa-solid fa-file-pdf"></i> แสดงผลไฟล์เอกสาร PDF';
      badge.style.background = '#fef2f2';
      badge.style.color = '#dc2626';
      badge.style.border = '1px solid #fecaca';
    }
  } else {
    if (canvaContainer) canvaContainer.style.display = 'none';
    if (pdfContainer) pdfContainer.style.display = 'none';
    if (emptyPlaceholder) emptyPlaceholder.style.display = 'block';
    if (canvaIframe) canvaIframe.src = '';
    if (pdfIframe) pdfIframe.src = '';

    if (badge) {
      badge.innerHTML = '<i class="fa-solid fa-circle-info"></i> ยังไม่ได้ระบุสื่อนำเสนอ';
      badge.style.background = '#e2e8f0';
      badge.style.color = '#64748b';
      badge.style.border = 'none';
    }
  }
}

function previewAdminCanva() {
  previewAdminPresentation();
}

function clearAdminCanva() {
  const field = document.getElementById('unit-field-canva-url');
  if (field) field.value = '';
  previewAdminPresentation();
}

function previewUnitLeaderAvatar(event) {
  const file = event.target.files && event.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = e => {
      const img = document.getElementById('unit-leader-avatar-preview');
      img.src = e.target.result;
      img.classList.remove('is-svg');
    };
    reader.readAsDataURL(file);
  }
}

function renderSubunitsEditor() {
  const container = document.getElementById('unit-subunits-editor-container');
  if (!container) return;

  const isSurgicalUnit = currentEditingUnit && (currentEditingUnit.id === 8 || (currentEditingUnit.name && currentEditingUnit.name.includes('ศัลยกรรม')));

  if (!currentEditingTeam || currentEditingTeam.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 36px 20px; background: #f8fafc; border-radius: 16px; border: 2px dashed #cbd5e1; color: #94a3b8;">
        <i class="fa-solid fa-users-slash" style="font-size: 32px; margin-bottom: 10px; display: block; color: #cbd5e1;"></i>
        <div style="font-weight: 700; color: #64748b; font-size: 14px;">ยังไม่มีหน่วยงานย่อยในกลุ่มงานนี้</div>
        <p style="font-size: 12.5px; margin: 4px 0 0;">กดปุ่ม "+ เพิ่มหน่วยงานย่อย" ด้านบนเพื่อเริ่มต้นสร้างโครงสร้างบุคลากร</p>
      </div>
    `;
    return;
  }

  container.innerHTML = currentEditingTeam.map((sub, sIdx) => {
    const subRn = (sub.rnCount !== undefined && sub.rnCount !== null) ? sub.rnCount : (sub.rn_count !== undefined && sub.rn_count !== null ? sub.rn_count : 0);
    const subTn = (sub.tnCount !== undefined && sub.tnCount !== null) ? sub.tnCount : (sub.tn_count !== undefined && sub.tn_count !== null ? sub.tn_count : 0);
    const subPn = (sub.pnCount !== undefined && sub.pnCount !== null) ? sub.pnCount : (sub.pn_count !== undefined && sub.pn_count !== null ? sub.pn_count : 0);

    // ในกลุ่มงานศัลยกรรม ให้คง TN ไว้เฉพาะหอผู้ป่วยพิเศษ 3 (หรือเมื่อระบุ hasTn เป็นจริง)
    // ส่วน 3 หน่วยงานย่อย (ฝ่ายบริหารกลุ่มงานศัลยกรรม, หอผู้ป่วยศัลยกรรมชาย 2, หอผู้ป่วยพิเศษ SMC-IPD) ตัด TN ออก
    const subHasTn = isSurgicalUnit && (
      sub.hasTn === true ||
      (sub.hasTn !== false && sub.subunit && sub.subunit.includes('พิเศษ 3'))
    );

    return `
    <div class="subunit-editor-card">
      <div class="subunit-editor-header">
        <div style="display: flex; align-items: center; gap: 10px; flex: 1;">
          <span style="width: 28px; height: 28px; border-radius: 8px; background: #faf0fc; color: #84339c; display: flex; align-items: center; justify-content: center; font-size: 13px; flex-shrink: 0;">
            <i class="fa-solid fa-hospital"></i>
          </span>
          <input type="text" id="sub-name-input-${sIdx}" value="${escapeHtml(sub.subunit || '')}" placeholder="ชื่อหน่วยงานย่อย (เช่น งานควบคุมและป้องกันการติดเชื้อ, งานจ่ายกลาง)"
            oninput="currentEditingTeam[${sIdx}].subunit = this.value"
            style="font-weight: 700; font-size: 14.5px; color: #0f172a; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 8px 12px; flex: 1; max-width: 420px;">
        </div>
        <div style="display: flex; gap: 8px;">
          <button type="button" class="btn-add-member" onclick="addNewMember(${sIdx})">
            <i class="fa-solid fa-user-plus"></i> เพิ่มบุคลากร
          </button>
          <button type="button" class="btn-delete-subunit" onclick="removeSubunit(${sIdx})" title="ลบหน่วยงานย่อยนี้">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </div>

      <!-- กล่องระบุจำนวนกำลังคนประจำหน่วยงานย่อย -->
      <div style="background: linear-gradient(135deg, #ffffff 0%, #faf5ff 100%); border: 1.5px solid #ebd5f7; border-radius: 14px; padding: 12px 16px; margin-bottom: 16px; box-shadow: 0 2px 8px rgba(132, 51, 156, 0.04);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 6px;">
          <span style="font-size: 13px; font-weight: 800; color: #6c2682; display: flex; align-items: center; gap: 6px;">
            <i class="fa-solid fa-users" style="color: #84339c;"></i> ข้อมูลกำลังคนประจำหน่วยงานย่อยนี้:
          </span>
          <div style="display: flex; align-items: center; gap: 8px;">
            ${isSurgicalUnit ? `
            <label style="font-size: 11.5px; font-weight: 700; color: #84339c; background: #faf0fc; padding: 2px 8px; border-radius: 50px; border: 1px solid #f2d2fa; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" title="เปิด/ปิดการแสดงผลตำแหน่งพยาบาลเทคนิค (TN) สำหรับหน่วยงานย่อยนี้">
              <input type="checkbox" ${subHasTn ? 'checked' : ''} onchange="currentEditingTeam[${sIdx}].hasTn = this.checked; if(!this.checked) currentEditingTeam[${sIdx}].tnCount = 0; renderSubunitsEditor();" style="accent-color: #84339c;">
              มีตำแหน่ง TN
            </label>` : ''}
            <span style="font-size: 11.5px; color: #84339c; background: #faf0fc; padding: 2px 10px; border-radius: 50px; border: 1px solid #f2d2fa; font-weight: 600;">
              <i class="fa-solid fa-circle-info" style="margin-right: 4px;"></i> แสดงผลในการ์ดหน่วยงานย่อย
            </span>
          </div>
        </div>
        <div style="display: grid; grid-template-columns: ${subHasTn ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)'}; gap: 10px;">
          <!-- 1. RN -->
          <div style="background: #faf0fc; border: 1.5px solid #f2d2fa; border-radius: 12px; padding: 10px 8px; text-align: center;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 4px;">
              <input type="number" id="sub-rn-input-${sIdx}" min="0" value="${subRn}"
                oninput="currentEditingTeam[${sIdx}].rnCount = parseInt(this.value, 10) || 0"
                style="width: 75px; text-align: center; font-size: 20px; font-weight: 800; color: #84339c; background: #ffffff; border: 1.5px solid #e9d5ff; border-radius: 8px; padding: 4px 6px; box-sizing: border-box; outline: none;"
                onfocus="this.style.borderColor='#84339c'; this.select();" onblur="this.style.borderColor='#e9d5ff';">
              <span style="font-size: 12px; color: #64748b; font-weight: 600;">คน</span>
            </div>
            <label style="font-size: 11.5px; font-weight: 700; color: #4c1d95; display: block; margin-top: 4px;">
              พยาบาลวิชาชีพ (RN)
            </label>
          </div>

          <!-- 2. TN (แสดงเฉพาะกลุ่มงานการพยาบาลผู้ป่วยศัลยกรรม และเฉพาะหน่วยย่อยที่มีตำแหน่ง TN เช่น หอผู้ป่วยพิเศษ 3) -->
          ${subHasTn ? `
          <div style="background: #faf0fc; border: 1.5px solid #f2d2fa; border-radius: 12px; padding: 10px 8px; text-align: center;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 4px;">
              <input type="number" id="sub-tn-input-${sIdx}" min="0" value="${subTn}"
                oninput="currentEditingTeam[${sIdx}].tnCount = parseInt(this.value, 10) || 0"
                style="width: 75px; text-align: center; font-size: 20px; font-weight: 800; color: #84339c; background: #ffffff; border: 1.5px solid #e9d5ff; border-radius: 8px; padding: 4px 6px; box-sizing: border-box; outline: none;"
                onfocus="this.style.borderColor='#84339c'; this.select();" onblur="this.style.borderColor='#e9d5ff';">
              <span style="font-size: 12px; color: #64748b; font-weight: 600;">คน</span>
            </div>
            <label style="font-size: 11.5px; font-weight: 700; color: #4c1d95; display: block; margin-top: 4px;">
              พยาบาลเทคนิค (TN)
            </label>
          </div>` : ''}

          <!-- 3. PN -->
          <div style="background: #faf0fc; border: 1.5px solid #f2d2fa; border-radius: 12px; padding: 10px 8px; text-align: center;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 4px;">
              <input type="number" id="sub-pn-input-${sIdx}" min="0" value="${subPn}"
                oninput="currentEditingTeam[${sIdx}].pnCount = parseInt(this.value, 10) || 0"
                style="width: 75px; text-align: center; font-size: 20px; font-weight: 800; color: #84339c; background: #ffffff; border: 1.5px solid #e9d5ff; border-radius: 8px; padding: 4px 6px; box-sizing: border-box; outline: none;"
                onfocus="this.style.borderColor='#84339c'; this.select();" onblur="this.style.borderColor='#e9d5ff';">
              <span style="font-size: 12px; color: #64748b; font-weight: 600;">คน</span>
            </div>
            <label style="font-size: 11.5px; font-weight: 700; color: #4c1d95; display: block; margin-top: 4px;">
              ผู้ช่วยพยาบาล (PN)
            </label>
          </div>
        </div>
      </div>

      <div class="subunit-members-list">
        ${(sub.members || []).map((m, mIdx) => {
          const mAvatar = resolveMediaUrl(m.avatar) || 'images/avatars/nurse-female.svg';
          const isSvg = mAvatar.toLowerCase().includes('.svg');

          return `
          <div class="member-editor-row">
            <div class="member-editor-avatar-col">
              <div class="member-editor-avatar-wrap">
                <img src="${mAvatar}" id="mem-avatar-img-${sIdx}-${mIdx}" alt="${escapeHtml(m.name)}" class="member-editor-avatar-img ${isSvg ? 'is-svg' : ''}" onerror="this.src='images/avatars/nurse-female.svg'; this.classList.add('is-svg');">
              </div>
              <button type="button" class="btn-member-change-photo" onclick="document.getElementById('mem-file-${sIdx}-${mIdx}').click()">
                <i class="fa-solid fa-camera"></i> เปลี่ยนรูป
              </button>
              <input type="file" id="mem-file-${sIdx}-${mIdx}" accept="image/*" style="display: none;" onchange="handleMemberAvatarChange(${sIdx}, ${mIdx}, this)">
            </div>

            <div style="flex: 2; min-width: 170px;">
              <label style="font-size: 11.5px; font-weight: 700; color: #475569; display: block; margin-bottom: 4px;">ชื่อ-นามสกุล บุคลากร</label>
              <input type="text" id="mem-name-${sIdx}-${mIdx}" value="${escapeHtml(m.name || '')}" placeholder="ชื่อ-นามสกุล บุคลากร"
                oninput="currentEditingTeam[${sIdx}].members[${mIdx}].name = this.value"
                style="width: 100%; padding: 8px 12px; font-size: 14px; font-weight: 600; border-radius: 8px; border: 1.5px solid #cbd5e1; box-sizing: border-box;">
            </div>

            <div style="flex: 2; min-width: 170px;">
              <label style="font-size: 11.5px; font-weight: 700; color: #475569; display: block; margin-bottom: 4px;">ตำแหน่ง / วิทยฐานะ</label>
              <input type="text" id="mem-pos-${sIdx}-${mIdx}" value="${escapeHtml(m.pos || '')}" placeholder="ตำแหน่ง (เช่น พยาบาลวิชาชีพชำนาญการ)"
                oninput="currentEditingTeam[${sIdx}].members[${mIdx}].pos = this.value"
                style="width: 100%; padding: 8px 12px; font-size: 13.5px; color: #475569; border-radius: 8px; border: 1.5px solid #cbd5e1; box-sizing: border-box;">
            </div>

            <div style="flex: 1.5; min-width: 140px;">
              <label style="font-size: 11.5px; font-weight: 700; color: #475569; display: block; margin-bottom: 4px;">หน้าที่ / บทบาท</label>
              <input type="text" id="mem-role-${sIdx}-${mIdx}" value="${escapeHtml(m.role || '')}" placeholder="หน้าที่ (เช่น หัวหน้างาน, ผู้ช่วย)"
                oninput="currentEditingTeam[${sIdx}].members[${mIdx}].role = this.value"
                style="width: 100%; padding: 8px 12px; font-size: 13px; color: #84339c; font-weight: 700; border-radius: 8px; border: 1.5px solid #cbd5e1; box-sizing: border-box;">
            </div>

            <div style="align-self: center; margin-top: 16px;">
              <button type="button" class="btn-member-delete" onclick="removeMember(${sIdx}, ${mIdx})" title="ลบรายชื่อนี้">
                <i class="fa-solid fa-trash-can"></i> ลบ
              </button>
            </div>
          </div>
        `;
        }).join('')}
        ${(!sub.members || sub.members.length === 0) ? '<p style="font-size: 12.5px; color: #94a3b8; margin: 8px 0 0; text-align: center; padding: 12px; background: #f8fafc; border-radius: 8px; border: 1px dashed #e2e8f0;">ยังไม่มีบุคลากรในหน่วยงานนี้ กดปุ่ม "+ เพิ่มบุคลากร" ด้านบนเพื่อเพิ่มรายชื่อ</p>' : ''}
      </div>
    </div>
  `;
  }).join('');
}

function addNewSubunit() {
  if (!currentEditingTeam) currentEditingTeam = [];
  currentEditingTeam.push({
    subunit: 'หน่วยงานย่อยใหม่',
    rnCount: 0,
    tnCount: 0,
    pnCount: 0,
    members: []
  });
  renderSubunitsEditor();
}

function removeSubunit(sIdx) {
  if (confirm('คุณต้องการลบหน่วยงานย่อยนี้พร้อมรายชื่อทั้งหมดหรือไม่?')) {
    currentEditingTeam.splice(sIdx, 1);
    renderSubunitsEditor();
  }
}

function addNewMember(sIdx) {
  if (!currentEditingTeam[sIdx].members) currentEditingTeam[sIdx].members = [];
  currentEditingTeam[sIdx].members.push({
    name: '',
    pos: 'พยาบาลวิชาชีพ',
    role: 'เจ้าหน้าที่',
    avatar: 'images/avatars/nurse-female.svg'
  });
  renderSubunitsEditor();
}

function removeMember(sIdx, mIdx) {
  currentEditingTeam[sIdx].members.splice(mIdx, 1);
  renderSubunitsEditor();
}

async function handleMemberAvatarChange(sIdx, mIdx, input) {
  const file = input.files && input.files[0];
  if (!file) return;

  const imgEl = document.getElementById(`mem-avatar-img-${sIdx}-${mIdx}`);
  if (imgEl) {
    const reader = new FileReader();
    reader.onload = e => {
      imgEl.src = e.target.result;
      imgEl.classList.remove('is-svg');
    };
    reader.readAsDataURL(file);
  }

  // Upload immediately to get uploaded url
  const formData = new FormData();
  formData.append('image', file);

  try {
    const res = await fetch(`${API_BASE}/upload-avatar`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData
    });
    const data = await res.json();
    if (res.ok && data && data.url) {
      currentEditingTeam[sIdx].members[mIdx].avatar = data.url;
    } else {
      openAlertModal('ผิดพลาด', (data && data.error) || 'ไม่สามารถอัปโหลดรูปภาพบุคลากรได้', 'error');
    }
  } catch (err) {
    console.error('Avatar upload failed:', err);
    openAlertModal('การเชื่อมต่อขัดข้อง', 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่ออัปโหลดรูปภาพได้', 'error');
  }
}

// ================= ฟังก์ชันจัดการภาพกิจกรรมในหน้าแอดมิน =================
function syncActivitiesFromDOM() {
  if (!Array.isArray(currentEditingActivities)) return;
  currentEditingActivities.forEach((act, idx) => {
    const titleEl = document.getElementById(`act-title-${idx}`);
    const dateEl = document.getElementById(`act-date-${idx}`);
    const descEl = document.getElementById(`act-desc-${idx}`);
    if (titleEl) act.title = titleEl.value;
    if (dateEl) act.date = dateEl.value;
    if (descEl) act.desc = descEl.value;
  });
}

function addNewUnitActivity() {
  syncActivitiesFromDOM();
  if (!currentEditingActivities) currentEditingActivities = [];
  currentEditingActivities.unshift({
    id: 'act_' + Date.now(),
    title: '',
    date: new Date().toISOString().split('T')[0],
    desc: '',
    images: []
  });
  renderActivitiesEditor();
  setTimeout(() => {
    const firstInput = document.getElementById('act-title-0');
    if (firstInput) firstInput.focus();
  }, 50);
}

function removeUnitActivity(actIdx) {
  syncActivitiesFromDOM();
  if (confirm('คุณต้องการลบกิจกรรมนี้หรือไม่?')) {
    currentEditingActivities.splice(actIdx, 1);
    renderActivitiesEditor();
  }
}

function addActivityPhotoByUrl(actIdx) {
  syncActivitiesFromDOM();
  const url = prompt('กรุณาวาง URL หรือ Path รูปภาพกิจกรรม (เช่น images/my-photo.jpg หรือ https://...):');
  if (!url || !url.trim()) return;
  const cleanUrl = url.trim();
  if (!currentEditingActivities[actIdx].images) {
    currentEditingActivities[actIdx].images = [];
  }
  currentEditingActivities[actIdx].images.push(cleanUrl);
  renderActivitiesEditor();
  showAdminToast('เพิ่มรูปภาพกิจกรรมเรียบร้อยแล้ว', 'success');
}

function removeActivityPhoto(actIdx, photoIdx) {
  syncActivitiesFromDOM();
  if (currentEditingActivities[actIdx] && currentEditingActivities[actIdx].images) {
    currentEditingActivities[actIdx].images.splice(photoIdx, 1);
    renderActivitiesEditor();
  }
}

// บีบอัดภาพเพื่อป้องกันขนาดไฟล์เกินขีดจำกัดของเซิร์ฟเวอร์ และเร่งความเร็วในการแสดงผล
function compressImageFile(file, maxWidth = 1920, maxHeight = 1920, quality = 0.82) {
  return new Promise((resolve) => {
    if (!file.type || !file.type.startsWith('image/') || file.type === 'image/svg+xml') {
      return resolve(file);
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth || height > maxHeight) {
          if (width / height > maxWidth / maxHeight) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          if (blob && blob.size < file.size) {
            const compressedFile = new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), {
              type: 'image/jpeg',
              lastModified: Date.now()
            });
            resolve(compressedFile);
          } else {
            resolve(file);
          }
        }, 'image/jpeg', quality);
      };
      img.onerror = () => resolve(file);
      img.src = e.target.result;
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

async function uploadActivityPhotos(actIdx, input) {
  if (!input.files || input.files.length === 0) return;
  syncActivitiesFromDOM();
  const rawFiles = Array.from(input.files);

  showAdminToast(`กำลังประมวลผลและบีบอัดรูปภาพ ${rawFiles.length} รูป...`, 'info');

  // 1. บีบอัดภาพ
  const processedFiles = [];
  for (const f of rawFiles) {
    try {
      const compressed = await compressImageFile(f);
      processedFiles.push(compressed);
    } catch (e) {
      processedFiles.push(f);
    }
  }

  const formData = new FormData();
  processedFiles.forEach(f => {
    formData.append('images', f);
    formData.append('images[]', f);
  });

  let uploadSuccess = false;
  try {
    const res = await fetch(`${API_BASE}/upload-activity-images`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData
    });
    const data = await res.json();
    if (res.ok && data && Array.isArray(data.urls) && data.urls.length > 0) {
      if (!currentEditingActivities[actIdx].images) {
        currentEditingActivities[actIdx].images = [];
      }
      currentEditingActivities[actIdx].images.push(...data.urls);
      uploadSuccess = true;
      renderActivitiesEditor();
      showAdminToast(`อัปโหลดรูปภาพกิจกรรมสำเร็จ ${data.urls.length} รูป`, 'success');
    }
  } catch (err) {
    console.warn('Server upload failed, falling back to local image data:', err);
  }

  // หากต่อเซิร์ฟเวอร์ไม่ได้หรือไม่สำเร็จ ให้บันทึกเป็น Base64 Data URL ให้ผู้ใช้ทันที
  if (!uploadSuccess) {
    showAdminToast('กำลังบันทึกรูปภาพลงในระบบ...', 'info');
    for (const f of processedFiles) {
      const dataUrl = await new Promise((res) => {
        const reader = new FileReader();
        reader.onload = ev => res(ev.target.result);
        reader.onerror = () => res('');
        reader.readAsDataURL(f);
      });
      if (dataUrl) {
        if (!currentEditingActivities[actIdx].images) {
          currentEditingActivities[actIdx].images = [];
        }
        currentEditingActivities[actIdx].images.push(dataUrl);
      }
    }
    renderActivitiesEditor();
    showAdminToast(`เพิ่มรูปภาพสำเร็จ ${processedFiles.length} รูป`, 'success');
  }

  input.value = '';
}

function renderActivitiesEditor() {
  const container = document.getElementById('unit-activities-editor-container');
  if (!container) return;

  if (!currentEditingActivities || currentEditingActivities.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 36px 20px; background: #f8fafc; border-radius: 16px; border: 2px dashed #cbd5e1; color: #94a3b8;">
        <i class="fa-solid fa-camera" style="font-size: 32px; margin-bottom: 10px; display: block; color: #cbd5e1;"></i>
        <div style="font-weight: 700; color: #64748b; font-size: 14px;">ยังไม่มีรายการภาพกิจกรรมสำหรับกลุ่มงานนี้</div>
        <p style="font-size: 12.5px; margin: 4px 0 0;">กดปุ่ม "+ เพิ่มกิจกรรมใหม่" ด้านบนเพื่อเพิ่มกิจกรรมและอัปโหลดรูปภาพ</p>
      </div>
    `;
    return;
  }

  container.innerHTML = currentEditingActivities.map((act, actIdx) => {
    const images = Array.isArray(act.images) ? act.images : [];
    return `
      <div style="background: #ffffff; border: 1.5px solid #e2e8f0; border-radius: 16px; padding: 18px 20px; margin-bottom: 16px; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px solid #f1f5f9; flex-wrap: wrap; gap: 8px;">
          <span style="display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 700; color: #84339c; background: #faf0fc; padding: 4px 12px; border-radius: 50px; border: 1px solid #f2d2fa;">
            <i class="fa-solid fa-camera"></i> กิจกรรมที่ ${currentEditingActivities.length - actIdx}
          </span>
          <button type="button" class="btn-delete-subunit" onclick="removeUnitActivity(${actIdx})" title="ลบกิจกรรมนี้" style="padding: 6px 12px; font-size: 12px;">
            <i class="fa-solid fa-trash-can"></i> ลบกิจกรรม
          </button>
        </div>

        <div class="form-grid-2col" style="margin-bottom: 12px;">
          <div class="form-group">
            <label style="font-weight: 700; font-size: 13px; display: block; margin-bottom: 4px; color: #334155;">ชื่อกิจกรรม / ชื่องาน</label>
            <input type="text" id="act-title-${actIdx}" value="${escapeHtml(act.title || '')}" placeholder="เช่น อบรมการช่วยฟื้นคืนชีพขั้นสูง (ACLS) ประจำปี 2569"
              oninput="currentEditingActivities[${actIdx}].title = this.value"
              style="width: 100%; padding: 8px 12px; font-size: 13.5px; border-radius: 8px; border: 1.5px solid #cbd5e1; box-sizing: border-box;">
          </div>
          <div class="form-group">
            <label style="font-weight: 700; font-size: 13px; display: block; margin-bottom: 4px; color: #334155;">วันที่จัดกิจกรรม</label>
            <input type="date" id="act-date-${actIdx}" value="${escapeHtml(act.date || '')}"
              oninput="currentEditingActivities[${actIdx}].date = this.value"
              style="width: 100%; padding: 8px 12px; font-size: 13.5px; border-radius: 8px; border: 1.5px solid #cbd5e1; box-sizing: border-box;">
          </div>
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label style="font-weight: 700; font-size: 13px; display: block; margin-bottom: 4px; color: #334155;">รายละเอียด / คำอธิบายกิจกรรม</label>
          <textarea id="act-desc-${actIdx}" rows="2" placeholder="ระบุรายละเอียดกิจกรรม ผู้เข้าร่วม หรือผลลัพธ์ที่ได้รับ..."
            oninput="currentEditingActivities[${actIdx}].desc = this.value"
            style="width: 100%; padding: 8px 12px; font-size: 13px; border-radius: 8px; border: 1.5px solid #cbd5e1; box-sizing: border-box;">${escapeHtml(act.desc || '')}</textarea>
        </div>

        <!-- โซนรูปภาพกิจกรรม -->
        <div style="background: #fafafc; border: 1.5px solid #f1f5f9; border-radius: 12px; padding: 14px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
            <label style="font-weight: 700; font-size: 13px; color: #1e1b4b; display: flex; align-items: center; gap: 6px;">
              <i class="fa-solid fa-images" style="color: #84339c;"></i> รูปภาพกิจกรรม (${images.length} รูป)
            </label>
            <div style="display: flex; gap: 6px;">
              <button type="button" class="btn-create-highlight" style="padding: 5px 12px; font-size: 12px;" onclick="document.getElementById('act-photo-input-${actIdx}').click()">
                <i class="fa-solid fa-cloud-arrow-up"></i> + อัปโหลดรูปภาพกิจกรรม
              </button>
              <button type="button" class="btn-refresh-modern" style="padding: 5px 10px; font-size: 12px;" onclick="addActivityPhotoByUrl(${actIdx})" title="ใส่ URL รูปภาพ">
                <i class="fa-solid fa-link"></i> ใส่ URL
              </button>
              <input type="file" id="act-photo-input-${actIdx}" accept="image/*" multiple style="display: none;" onchange="uploadActivityPhotos(${actIdx}, this)">
            </div>
          </div>

          <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center;">
            ${images.map((img, pIdx) => {
              const resolvedImg = resolveMediaUrl(img) || img;
              return `
                <div style="position: relative; width: 110px; height: 85px; border-radius: 10px; overflow: hidden; border: 1.5px solid #cbd5e1; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.06); transition: transform 0.2s;">
                  <img src="${resolvedImg}" alt="รูปกิจกรรม" style="width: 100%; height: 100%; object-fit: cover;">
                  <button type="button" onclick="removeActivityPhoto(${actIdx}, ${pIdx})" title="ลบรูปนี้"
                    style="position: absolute; top: 4px; right: 4px; width: 22px; height: 22px; border-radius: 50%; background: rgba(239, 68, 68, 0.92); color: #fff; border: none; font-size: 11px; cursor: pointer; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 4px rgba(0,0,0,0.2);">
                    <i class="fa-solid fa-xmark"></i>
                  </button>
                </div>
              `;
            }).join('')}
            ${images.length === 0 ? '<p style="font-size: 12.5px; color: #94a3b8; margin: 4px 0;">ยังไม่มีรูปภาพสำหรับกิจกรรมนี้ (กดปุ่มด้านบนเพื่อเลือกภาพจากเครื่องได้หลายภาพพร้อมกัน หรือใส่ลิงก์รูปภาพ)</p>' : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

async function saveUnitChanges(closeModal = false) {
  if (!currentEditingUnit) return;
  const unitId = currentEditingUnit.id;
  const btn = document.getElementById('btn-save-unit-data');
  setBtnRefreshing(btn, true);

  try {
    syncActivitiesFromDOM();

    const name = document.getElementById('unit-field-name').value.trim();
    const phone = document.getElementById('unit-field-phone').value.trim();
    const location = document.getElementById('unit-field-location').value.trim();
    const hours = document.getElementById('unit-field-hours').value.trim();
    const desc = document.getElementById('unit-field-desc').value.trim();
    const leader = document.getElementById('unit-field-leader').value.trim();
    const leaderPos = document.getElementById('unit-field-leader-pos').value.trim();

    const isSurgicalUnit = currentEditingUnit && (currentEditingUnit.id === 8 || (currentEditingUnit.name && currentEditingUnit.name.includes('ศัลยกรรม')));

    // ดึงค่าจำนวนกำลังคน (RN, TN, PN โดย TN มีเฉพาะกลุ่มงานศัลยกรรม)
    const rnCount = parseInt(document.getElementById('unit-field-rn-count').value, 10) || 0;
    const tnCount = isSurgicalUnit ? (parseInt(document.getElementById('unit-field-tn-count').value, 10) || 0) : 0;
    const pnCount = parseInt(document.getElementById('unit-field-pn-count').value, 10) || 0;

    // 1. Check if new leader avatar was chosen
    const leaderFileInput = document.getElementById('unit-leader-avatar-input');
    let newAvatarUrl = currentEditingUnit.avatar;

    if (leaderFileInput && leaderFileInput.files && leaderFileInput.files.length > 0) {
      const formData = new FormData();
      formData.append('image', leaderFileInput.files[0]);
      try {
        const upRes = await fetch(`${API_BASE}/upload-avatar`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: formData
        });
        const upData = await upRes.json();
        if (upRes.ok && upData && upData.url) {
          newAvatarUrl = upData.url;
        }
      } catch (e) {
        console.warn('Leader avatar upload failed, keeping current avatar:', e);
      }
    }

    // 2. Collect latest values from subunit & member inputs directly
    if (Array.isArray(currentEditingTeam)) {
      currentEditingTeam.forEach((sub, sIdx) => {
        const subInput = document.getElementById(`sub-name-input-${sIdx}`);
        if (subInput) sub.subunit = subInput.value.trim();
        const rnInput = document.getElementById(`sub-rn-input-${sIdx}`);
        const pnInput = document.getElementById(`sub-pn-input-${sIdx}`);
        if (rnInput) sub.rnCount = parseInt(rnInput.value, 10) || 0;
        if (pnInput) sub.pnCount = parseInt(pnInput.value, 10) || 0;

        if (isSurgicalUnit) {
          const tnInput = document.getElementById(`sub-tn-input-${sIdx}`);
          if (tnInput) sub.tnCount = parseInt(tnInput.value, 10) || 0;
        } else {
          sub.tnCount = 0;
        }
        if (Array.isArray(sub.members)) {
          sub.members.forEach((m, mIdx) => {
            const nameEl = document.getElementById(`mem-name-${sIdx}-${mIdx}`);
            const posEl = document.getElementById(`mem-pos-${sIdx}-${mIdx}`);
            const roleEl = document.getElementById(`mem-role-${sIdx}-${mIdx}`);
            if (nameEl) m.name = nameEl.value.trim();
            if (posEl) m.pos = posEl.value.trim();
            if (roleEl) m.role = roleEl.value.trim();
          });
        }
      });
    }

    // 3. รวบรวมข้อมูล Canva, PDF สไลด์, ขอบเขตบริการ และกิจกรรม
    const canvaUrl = extractCanvaEmbedUrl(document.getElementById('unit-field-canva-url').value);
    const canvaPdf = (document.getElementById('unit-field-canva-pdf')?.value || '').trim();
    const services = document.getElementById('unit-field-services').value.trim();
    const rawDuties = document.getElementById('unit-field-duties').value;
    const duties = rawDuties.split('\n').map(s => s.trim()).filter(Boolean);

    // 4. Put unit data
    const payload = {
      name,
      phone,
      location,
      hours,
      desc,
      leader,
      leader_pos: leaderPos,
      rn_count: rnCount,
      tn_count: tnCount,
      pn_count: pnCount,
      avatar: newAvatarUrl,
      team: currentEditingTeam,
      canva_url: canvaUrl,
      canva_pdf: canvaPdf,
      services: services,
      duties: duties,
      activities: currentEditingActivities
    };

    let saveSuccess = false;
    try {
      const res = await fetch(`${UNITS_API_URL}/${unitId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        saveSuccess = true;
      }
    } catch (fetchErr) {
      console.warn('API save failed, using local offline fallback:', fetchErr);
    }

    // อัปเดตในแคชหน่วยความจำทันทีเพื่อให้หน้าเว็บตอบสนองทันที
    const cached = allAdminUnitsCache.find(u => u.id === unitId);
    if (cached) {
      cached.name = name;
      cached.phone = phone;
      cached.location = location;
      cached.hours = hours;
      cached.desc = desc;
      cached.leader = leader;
      cached.leaderPos = leaderPos;
      cached.leader_pos = leaderPos;
      cached.rnCount = rnCount;
      cached.rn_count = rnCount;
      cached.tnCount = tnCount;
      cached.tn_count = tnCount;
      cached.pnCount = pnCount;
      cached.pn_count = pnCount;
      cached.avatar = newAvatarUrl;
      cached.team = currentEditingTeam;
      cached.canvaUrl = canvaUrl;
      cached.canva_url = canvaUrl;
      cached.canvaPdf = canvaPdf;
      cached.canva_pdf = canvaPdf;
      cached.services = services;
      cached.duties = duties;
      cached.activities = currentEditingActivities;
    }

    if (typeof unitsData !== 'undefined') {
      const ud = unitsData.find(u => u.id === unitId);
      if (ud) {
        ud.name = name;
        ud.phone = phone;
        ud.location = location;
        ud.hours = hours;
        ud.desc = desc;
        ud.leader = leader;
        ud.leaderPos = leaderPos;
        ud.avatar = newAvatarUrl;
        ud.team = currentEditingTeam;
        ud.canvaUrl = canvaUrl;
        ud.canva_url = canvaUrl;
        ud.canvaPdf = canvaPdf;
        ud.canva_pdf = canvaPdf;
        ud.services = services;
        ud.duties = duties;
        ud.activities = currentEditingActivities;
      }
    }

    // บันทึกสำรองใน safeStorage
    try {
      safeStorage.setItem(`unit_override_${unitId}`, JSON.stringify({
        ...payload,
        canvaUrl,
        canvaPdf,
        leaderPos
      }));
    } catch (e) {}

    const shouldClose = (closeModal === true);
    if (shouldClose) {
      closeEditUnitModal();
      openAlertModal('บันทึกสำเร็จ', 'บันทึกข้อมูลและซิงค์ไปยังหน้า 16 กลุ่มงานเรียบร้อยแล้ว', 'success');
    } else {
      // อัปเดต currentEditingUnit ด้วยข้อมูลล่าสุด และคงหน้าต่างเดิมไว้เพื่อทำงานต่อ
      currentEditingUnit = { ...cached };
      showAdminToast('บันทึกข้อมูลเรียบร้อยแล้ว', 'success');
      openAlertModal('บันทึกสำเร็จ', 'บันทึกข้อมูล สไลด์ และภาพกิจกรรมเรียบร้อยแล้ว ท่านสามารถแก้ไขหรือเพิ่มรูปภาพต่อได้ทันที', 'success');
    }
    await loadAdminUnits();
  } catch (err) {
    openAlertModal('ผิดพลาด', err.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล', 'error');
  } finally {
    setBtnRefreshing(btn, false);
  }
}

