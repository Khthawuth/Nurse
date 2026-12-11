/* ================= Admin Module 6: จัดการรายการคำขอแจ้งปัญหา & ติดต่อเรา ================= */
// ================= 6. จัดการรายการคำขอแจ้งปัญหา & พัฒนาปรับปรุงเว็บไซต์ =================
let allRequestsCache = [];
let currentAdminReqFilter = 'all';
let currentActiveTicketModalId = null;
let adminReqCurrentPage = 1;
const ADMIN_REQ_ITEMS_PER_PAGE = 10;

async function loadAdminRequests(forceAlert = false) {
  const tbody = document.getElementById('admin-requests-table-body');
  try {
    const [resReqs, resStats] = await Promise.all([
      fetch(REQUESTS_API_URL, { headers: { 'Authorization': `Bearer ${token}` } }),
      fetch(`${REQUESTS_API_URL}/stats`, { headers: { 'Authorization': `Bearer ${token}` } })
    ]);

    if (resReqs.ok) {
      const data = await resReqs.json();
      allRequestsCache = Array.isArray(data) ? data : [];
    }

    if (resStats.ok) {
      const stats = await resStats.json();
      updateAdminRequestStatsCards(stats);
    } else {
      computeAndRenderLocalRequestStats();
    }

    renderAdminRequestsTable();

    if (forceAlert) {
      openAlertModal('รีเฟรชสำเร็จ', 'อัปเดตข้อมูลรายการคำขอและตัวเลขสถิติล่าสุดแล้ว', 'success');
    }
  } catch (err) {
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 30px; color: #ef4444;">
            <i class="fa-solid fa-triangle-exclamation" style="font-size: 24px; margin-bottom: 8px;"></i>
            <div>โหลดข้อมูลคำขอล้มเหลว (${escapeHtml(err.message)})</div>
          </td>
        </tr>
      `;
    }
  }
}

function updateAdminRequestStatsCards(stats) {
  const p = stats.pending || 0;
  const i = stats.in_progress || 0;
  const c = stats.completed || 0;
  const t = stats.total || (p + i + c);

  const elP = document.getElementById('req-stat-pending');
  const elI = document.getElementById('req-stat-inprogress');
  const elC = document.getElementById('req-stat-completed');
  const elT = document.getElementById('req-stat-total');

  if (elP) elP.innerText = p.toLocaleString();
  if (elI) elI.innerText = i.toLocaleString();
  if (elC) elC.innerText = c.toLocaleString();
  if (elT) elT.innerText = t.toLocaleString();

  const chipAll = document.getElementById('chip-cnt-all');
  const chipPending = document.getElementById('chip-cnt-pending');
  const chipInprogress = document.getElementById('chip-cnt-inprogress');
  const chipCompleted = document.getElementById('chip-cnt-completed');

  if (chipAll) chipAll.innerText = t;
  if (chipPending) chipPending.innerText = p;
  if (chipInprogress) chipInprogress.innerText = i;
  if (chipCompleted) chipCompleted.innerText = c;

  const badge = document.getElementById('pending-requests-count-badge');
  if (badge) {
    if (p > 0) {
      badge.innerText = p;
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }
  }
}

function computeAndRenderLocalRequestStats() {
  const p = allRequestsCache.filter(r => r.status === 'pending').length;
  const i = allRequestsCache.filter(r => r.status === 'in_progress').length;
  const c = allRequestsCache.filter(r => r.status === 'completed').length;
  const t = allRequestsCache.length;
  updateAdminRequestStatsCards({ pending: p, in_progress: i, completed: c, total: t });
}

function setAdminReqFilter(status) {
  currentAdminReqFilter = status;
  adminReqCurrentPage = 1;
  ['all', 'pending', 'in_progress', 'completed'].forEach(s => {
    const chip = document.getElementById(`req-chip-${s}`);
    if (chip) chip.classList.toggle('active', s === status);
  });
  renderAdminRequestsTable();
}

function filterRequestsLive() {
  adminReqCurrentPage = 1;
  renderAdminRequestsTable();
}

function showAdminToast(msg, type = 'success') {
  let toast = document.getElementById('admin-quick-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'admin-quick-toast';
    toast.style.cssText = 'position: fixed; bottom: 24px; right: 24px; background: #1e293b; color: #ffffff; padding: 12px 20px; border-radius: 10px; font-size: 13.5px; font-weight: 500; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.25); display: flex; align-items: center; gap: 10px; z-index: 99999; opacity: 0; transform: translateY(15px); transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1); pointer-events: none;';
    document.body.appendChild(toast);
  }
  const icon = type === 'success' 
    ? '<i class="fa-solid fa-circle-check" style="color: #4ade80; font-size: 16px;"></i>' 
    : '<i class="fa-solid fa-circle-info" style="color: #38bdf8; font-size: 16px;"></i>';
  toast.innerHTML = icon + ' <span>' + escapeHtml(msg) + '</span>';
  toast.style.opacity = '1';
  toast.style.transform = 'translateY(0)';
  
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(15px)';
  }, 2200);
}

function renderAdminRequestsTable() {
  const tbody = document.getElementById('admin-requests-table-body');
  if (!tbody) return;

  const searchInput = document.getElementById('requests-search-input');
  const q = searchInput ? searchInput.value.trim().toLowerCase() : '';

  let list = allRequestsCache;
  if (currentAdminReqFilter !== 'all') {
    list = list.filter(r => r.status === currentAdminReqFilter);
  }

  if (q) {
    list = list.filter(r =>
      (r.fullname && r.fullname.toLowerCase().includes(q)) ||
      (r.department && r.department.toLowerCase().includes(q)) ||
      (r.phone && r.phone.toLowerCase().includes(q)) ||
      (r.details && r.details.toLowerCase().includes(q)) ||
      (r.ticket_code && r.ticket_code.toLowerCase().includes(q))
    );
  }

  const totalItems = list.length;
  const totalPages = Math.ceil(totalItems / ADMIN_REQ_ITEMS_PER_PAGE) || 1;

  if (adminReqCurrentPage > totalPages) {
    adminReqCurrentPage = totalPages;
  }
  if (adminReqCurrentPage < 1) {
    adminReqCurrentPage = 1;
  }

  if (totalItems === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; padding: 40px 20px; color: #94a3b8;">
          <i class="fa-regular fa-folder-open" style="font-size: 32px; margin-bottom: 8px; display: block; color: #cbd5e1;"></i>
          <strong style="color: #64748b; font-size: 14px;">ไม่พบรายการคำขอ</strong>
          <div style="font-size: 13px; margin-top: 4px;">ไม่มีข้อมูลที่ตรงกับเงื่อนไขการค้นหาหรือตัวกรองในขณะนี้</div>
        </td>
      </tr>
    `;
    renderAdminRequestsPagination(0, 1);
    return;
  }

  const startIndex = (adminReqCurrentPage - 1) * ADMIN_REQ_ITEMS_PER_PAGE;
  const pageList = list.slice(startIndex, startIndex + ADMIN_REQ_ITEMS_PER_PAGE);

  let html = '';
  pageList.forEach((r, idx) => {
    const rowNumber = startIndex + idx + 1;
    const isBug = r.request_type && r.request_type.includes('ปัญหา');
    const typeBg = isBug ? '#fff1f2' : '#faf5ff';
    const typeBorder = isBug ? '#fecdd3' : '#f3e8ff';
    const typeColor = isBug ? '#e11d48' : '#7e22ce';
    const typeIcon = isBug ? 'fa-triangle-exclamation' : 'fa-lightbulb';

    let scheduleText = '<span style="color: #94a3b8; font-size: 11px;">-</span>';
    if (r.expected_start_date || r.expected_end_date) {
      scheduleText = `
        <div style="font-size: 11px; color: #475569; line-height: 1.35;">
          <div><strong style="color: #64748b;">เริ่ม:</strong> ${escapeHtml(r.expected_start_date || '-')}</div>
          <div><strong style="color: #64748b;">เสร็จ:</strong> ${escapeHtml(r.expected_end_date || '-')}</div>
        </div>
      `;
    }

    const isPending = r.status === 'pending';
    const isInProgress = r.status === 'in_progress';
    const isCompleted = r.status === 'completed';

    // แยกวันที่และเวลาให้กะทัดรัด ไม่ดันคอลัมน์กว้างเกินไป
    const rawDate = String(r.created_at || '').trim();
    const dateParts = rawDate.split(' ');
    const dateStr = dateParts[0] || rawDate;
    const timeStr = dateParts[1] ? dateParts[1].substring(0, 5) + ' น.' : '';

    html += `
      <tr id="req-row-${r.id}">
        <td style="text-align: center; vertical-align: middle;">
          <span style="font-weight: 700; font-size: 12px; color: #64748b; background: #f1f5f9; padding: 3px 8px; border-radius: 6px; display: inline-block; min-width: 22px;">${rowNumber}</span>
        </td>
        <td style="white-space: nowrap; font-size: 12px; line-height: 1.35; vertical-align: middle;">
          <div style="font-weight: 600; color: #334155;"><i class="fa-regular fa-calendar-days" style="color: #94a3b8; margin-right: 4px;"></i>${escapeHtml(dateStr)}</div>
          ${timeStr ? `<div style="font-size: 11px; color: #94a3b8; margin-top: 2px;"><i class="fa-regular fa-clock" style="font-size: 10px;"></i> ${escapeHtml(timeStr)}</div>` : ''}
        </td>
        <td style="vertical-align: middle;">
          <span style="display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 6px; font-size: 11.5px; font-weight: 600; background: ${typeBg}; border: 1px solid ${typeBorder}; color: ${typeColor}; white-space: nowrap;">
            <i class="fa-solid ${typeIcon}"></i> ${escapeHtml(r.request_type || 'ทั่วไป')}
          </span>
        </td>
        <td style="vertical-align: middle;">
          <div style="font-weight: 700; color: #0f172a; font-size: 13px; line-height: 1.3; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHtml(r.fullname)}">${escapeHtml(r.fullname)}</div>
          <div style="font-size: 12px; color: #64748b; display: flex; align-items: center; gap: 4px; margin-top: 2px;">
            <i class="fa-solid fa-phone" style="font-size: 10.5px; color: #84339c;"></i>
            <a href="tel:${escapeHtml(r.phone)}" style="color: #0284c7; text-decoration: none; font-weight: 600;">${escapeHtml(r.phone)}</a>
          </div>
        </td>
        <td style="font-size: 12.5px; color: #334155; font-weight: 500; vertical-align: middle;">
          <div style="max-width: 135px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHtml(r.department)}">
            <i class="fa-regular fa-building" style="color: #94a3b8; margin-right: 4px;"></i>${escapeHtml(r.department)}
          </div>
        </td>
        <td style="vertical-align: middle;">
          <div style="font-size: 12.5px; color: #1e293b; line-height: 1.45; max-height: 58px; overflow-y: auto; white-space: pre-wrap; word-break: break-word; max-width: 250px;">
            ${escapeHtml(r.details)}
          </div>
        </td>
        <td style="vertical-align: middle; white-space: nowrap;">
          ${scheduleText}
        </td>
        <td style="text-align: center; vertical-align: middle;">
          <!-- 3 Interactive Status Buttons / Stepper Control -->
          <div class="req-stepper-control" role="group" aria-label="สถานะขั้นตอน">
            <button type="button" class="req-step-btn pending ${isPending ? 'active' : ''}" onclick="changeTicketStatus(${r.id}, 'pending')" title="คลิกเพื่อเปลี่ยนเป็น: รอรับเรื่อง">
              <span class="step-indicator"></span> รอรับเรื่อง
            </button>
            <button type="button" class="req-step-btn in_progress ${isInProgress ? 'active' : ''}" onclick="changeTicketStatus(${r.id}, 'in_progress')" title="คลิกเพื่อเปลี่ยนเป็น: กำลังดำเนินการ">
              <span class="step-indicator"></span> กำลังดำเนินการ
            </button>
            <button type="button" class="req-step-btn completed ${isCompleted ? 'active' : ''}" onclick="changeTicketStatus(${r.id}, 'completed')" title="คลิกเพื่อเปลี่ยนเป็น: เสร็จสิ้น">
              <span class="step-indicator"></span> เสร็จสิ้น
            </button>
          </div>
        </td>
        <td style="text-align: center; vertical-align: middle;">
          <div style="display: flex; gap: 6px; justify-content: center; align-items: center;">
            <button type="button" class="btn-action-modern btn-req-action reply" onclick="openAdminTicketModal(${r.id})" title="ดูรายละเอียดและเขียนข้อความตอบกลับ">
              <i class="fa-solid fa-comment-dots"></i>
            </button>
            <button type="button" class="btn-action-modern btn-action-delete btn-req-action delete" onclick="deleteAdminTicket(${r.id})" title="ลบรายการคำขอ">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
  renderAdminRequestsPagination(totalItems, totalPages);
}

function renderAdminRequestsPagination(totalItems, totalPages) {
  const container = document.getElementById('admin-requests-pagination-container');
  const infoText = document.getElementById('admin-pagination-info-text');
  const buttonsWrap = document.getElementById('admin-pagination-buttons-wrap');
  if (!container || !infoText || !buttonsWrap) return;

  if (totalItems === 0) {
    container.style.display = 'none';
    return;
  }

  container.style.display = 'flex';

  const startNum = (adminReqCurrentPage - 1) * ADMIN_REQ_ITEMS_PER_PAGE + 1;
  const endNum = Math.min(adminReqCurrentPage * ADMIN_REQ_ITEMS_PER_PAGE, totalItems);
  infoText.innerText = `แสดง ${startNum} - ${endNum} จากทั้งหมด ${totalItems} รายการ`;

  if (totalPages <= 1) {
    buttonsWrap.innerHTML = `
      <button type="button" class="btn-admin-page-nav active" disabled>1</button>
    `;
    return;
  }

  let btnHtml = '';

  // ปุ่มก่อนหน้า
  const prevDisabled = adminReqCurrentPage === 1 ? 'disabled' : '';
  btnHtml += `
    <button type="button" class="btn-admin-page-nav" ${prevDisabled} onclick="goToAdminRequestsPage(${adminReqCurrentPage - 1})" aria-label="หน้าก่อนหน้า" title="หน้าก่อนหน้า">
      <i class="fa-solid fa-angle-left"></i> ก่อนหน้า
    </button>
  `;

  if (totalPages <= 7) {
    for (let p = 1; p <= totalPages; p++) {
      const isActive = p === adminReqCurrentPage ? 'active' : '';
      btnHtml += `<button type="button" class="btn-admin-page-nav ${isActive}" onclick="goToAdminRequestsPage(${p})">${p}</button>`;
    }
  } else {
    btnHtml += `<button type="button" class="btn-admin-page-nav ${adminReqCurrentPage === 1 ? 'active' : ''}" onclick="goToAdminRequestsPage(1)">1</button>`;

    if (adminReqCurrentPage > 3) {
      btnHtml += `<span class="admin-pagination-dots">...</span>`;
    }

    const startP = Math.max(2, adminReqCurrentPage - 1);
    const endP = Math.min(totalPages - 1, adminReqCurrentPage + 1);

    for (let p = startP; p <= endP; p++) {
      const isActive = p === adminReqCurrentPage ? 'active' : '';
      btnHtml += `<button type="button" class="btn-admin-page-nav ${isActive}" onclick="goToAdminRequestsPage(${p})">${p}</button>`;
    }

    if (adminReqCurrentPage < totalPages - 2) {
      btnHtml += `<span class="admin-pagination-dots">...</span>`;
    }

    btnHtml += `<button type="button" class="btn-admin-page-nav ${adminReqCurrentPage === totalPages ? 'active' : ''}" onclick="goToAdminRequestsPage(${totalPages})">${totalPages}</button>`;
  }

  // ปุ่มถัดไป
  const nextDisabled = adminReqCurrentPage === totalPages ? 'disabled' : '';
  btnHtml += `
    <button type="button" class="btn-admin-page-nav" ${nextDisabled} onclick="goToAdminRequestsPage(${adminReqCurrentPage + 1})" aria-label="หน้าถัดไป" title="หน้าถัดไป">
      ถัดไป <i class="fa-solid fa-angle-right"></i>
    </button>
  `;

  buttonsWrap.innerHTML = btnHtml;
}

function goToAdminRequestsPage(page) {
  const searchInput = document.getElementById('requests-search-input');
  const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
  let list = allRequestsCache;
  if (currentAdminReqFilter !== 'all') {
    list = list.filter(r => r.status === currentAdminReqFilter);
  }
  if (q) {
    list = list.filter(r =>
      (r.fullname && r.fullname.toLowerCase().includes(q)) ||
      (r.department && r.department.toLowerCase().includes(q)) ||
      (r.phone && r.phone.toLowerCase().includes(q)) ||
      (r.details && r.details.toLowerCase().includes(q)) ||
      (r.ticket_code && r.ticket_code.toLowerCase().includes(q))
    );
  }

  const totalPages = Math.ceil(list.length / ADMIN_REQ_ITEMS_PER_PAGE) || 1;
  if (page < 1 || page > totalPages || page === adminReqCurrentPage) return;
  adminReqCurrentPage = page;
  renderAdminRequestsTable();

  const container = document.getElementById('admin-requests-table-container');
  if (container && typeof container.scrollIntoView === 'function') {
    container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

window.goToAdminRequestsPage = goToAdminRequestsPage;

async function changeTicketStatus(id, newStatus, optionalNote = null) {
  try {
    const payload = { status: newStatus };
    if (optionalNote !== null) {
      payload.admin_note = optionalNote;
    }

    const res = await fetch(`${REQUESTS_API_URL}/${id}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'เปลี่ยนสถานะล้มเหลว');

    // Instant Update UI
    const idx = allRequestsCache.findIndex(r => r.id === id);
    if (idx !== -1) {
      allRequestsCache[idx].status = newStatus;
      if (optionalNote !== null) {
        allRequestsCache[idx].admin_note = optionalNote;
      }
    }

    computeAndRenderLocalRequestStats();
    renderAdminRequestsTable();

    const statusLabelMap = {
      pending: '🟡 รอรับเรื่อง',
      in_progress: '🔵 กำลังดำเนินการ',
      completed: '🟢 เสร็จสิ้น'
    };

    // Broadcast to other tabs & network clients
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('nurse_system_requests');
        bc.postMessage({
          type: 'STATUS_UPDATED',
          id: Number(id),
          status: newStatus,
          admin_note: optionalNote,
          timestamp: Date.now()
        });
        bc.close();
      }
      safeStorage.setItem('nurse_requests_last_update', JSON.stringify({
        type: 'STATUS_UPDATED',
        id: Number(id),
        status: newStatus,
        admin_note: optionalNote,
        timestamp: Date.now()
      }));
    } catch (e) {}

    if (optionalNote !== null) {
      openAlertModal('บันทึกเรียบร้อย', `บันทึกข้อมูลและปรับสถานะเป็น "${statusLabelMap[newStatus]}" เรียบร้อยแล้ว`, 'success');
    } else {
      showAdminToast(`ปรับสถานะเป็น "${statusLabelMap[newStatus]}" เรียบร้อย`, 'success');
    }
  } catch (err) {
    openAlertModal('เกิดข้อผิดพลาด', err.message, 'error');
  }
}

function deleteAdminTicket(id) {
  const ticket = allRequestsCache.find(r => r.id === id);
  const code = ticket ? (ticket.fullname ? `คำขอของคุณ ${ticket.fullname}` : `ID #${id}`) : `ID #${id}`;

  openAlertModal('ยืนยันการลบคำขอ?', `ต้องการลบรายการ ${code} หรือไม่? รายการนี้จะถูกลบออกจากฐานข้อมูลอย่างถาวร`, 'warning', true, async () => {
    try {
      const res = await fetch(`${REQUESTS_API_URL}/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ลบล้มเหลว');

      allRequestsCache = allRequestsCache.filter(r => r.id !== id);
      computeAndRenderLocalRequestStats();
      renderAdminRequestsTable();

      try {
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel('nurse_system_requests');
          bc.postMessage({ type: 'REQUEST_DELETED', id: Number(id), timestamp: Date.now() });
          bc.close();
        }
        safeStorage.setItem('nurse_requests_last_update', JSON.stringify({
          type: 'REQUEST_DELETED',
          id: Number(id),
          timestamp: Date.now()
        }));
      } catch (e) {}

      showAdminToast('ลบรายการคำขอเรียบร้อยแล้ว', 'success');
    } catch (err) {
      openAlertModal('ลบล้มเหลว', err.message, 'error');
    }
  });
}

function openAdminTicketModal(id) {
  const t = allRequestsCache.find(r => r.id === id);
  if (!t) return;
  currentActiveTicketModalId = id;

  const statusNames = {
    pending: '🟡 รอรับเรื่อง',
    in_progress: '🔵 กำลังดำเนินการ',
    completed: '🟢 เสร็จสิ้น'
  };

  const badge = document.getElementById('admin-modal-ticket-badge');
  if (badge) badge.innerText = statusNames[t.status] || t.status;
  
  const typeEl = document.getElementById('admin-modal-req-type');
  if (typeEl) typeEl.innerText = t.request_type || 'ทั่วไป';

  const fnEl = document.getElementById('admin-modal-fullname');
  if (fnEl) fnEl.innerText = t.fullname || '-';

  const depEl = document.getElementById('admin-modal-department');
  if (depEl) depEl.innerText = t.department || '-';

  const phEl = document.getElementById('admin-modal-phone');
  if (phEl) phEl.innerHTML = `<a href="tel:${escapeHtml(t.phone)}" style="color: #0284c7; font-weight: 600;">${escapeHtml(t.phone || '-')}</a>`;

  const crEl = document.getElementById('admin-modal-created');
  if (crEl) crEl.innerText = t.created_at || '-';

  let scheduleText = 'ไม่ได้ระบุ';
  if (t.expected_start_date || t.expected_end_date) {
    scheduleText = `${t.expected_start_date || 'เริ่มทันที'} ถึง ${t.expected_end_date || 'ไม่มีกำหนด'}`;
  }
  const schEl = document.getElementById('admin-modal-schedule');
  if (schEl) schEl.innerText = scheduleText;

  const dtEl = document.getElementById('admin-modal-details');
  if (dtEl) dtEl.innerText = t.details || '';

  const noteInput = document.getElementById('admin-modal-note-input');
  if (noteInput) noteInput.value = t.admin_note || '';

  // Update active state of modal step buttons
  ['pending', 'in_progress', 'completed'].forEach(s => {
    const btn = document.getElementById(`modal-step-${s}`);
    if (btn) btn.classList.toggle('active', t.status === s);
  });

  const modal = document.getElementById('admin-request-modal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  }
}

function closeAdminRequestModal(e) {
  if (!e || e.target.id === 'admin-request-modal' || e.target.closest('.btn-action-modern') || e.target.tagName === 'BUTTON') {
    const modal = document.getElementById('admin-request-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
    currentActiveTicketModalId = null;
  }
}

async function saveAdminTicketNote() {
  if (!currentActiveTicketModalId) return;
  const note = document.getElementById('admin-modal-note-input').value.trim();
  const ticket = allRequestsCache.find(r => r.id === currentActiveTicketModalId);
  if (!ticket) return;

  await changeTicketStatus(currentActiveTicketModalId, ticket.status, note);
  closeAdminRequestModal();
}

async function changeTicketStatusFromModal(newStatus) {
  if (!currentActiveTicketModalId) return;
  const note = document.getElementById('admin-modal-note-input').value.trim();
  await changeTicketStatus(currentActiveTicketModalId, newStatus, note);
  
  // Update modal active button state
  ['pending', 'in_progress', 'completed'].forEach(s => {
    const btn = document.getElementById(`modal-step-${s}`);
    if (btn) btn.classList.toggle('active', newStatus === s);
  });

  const statusNames = {
    pending: '🟡 รอรับเรื่อง',
    in_progress: '🔵 กำลังดำเนินการ',
    completed: '🟢 เสร็จสิ้น'
  };
  const badge = document.getElementById('admin-modal-ticket-badge');
  if (badge) badge.innerText = statusNames[newStatus] || newStatus;
}

