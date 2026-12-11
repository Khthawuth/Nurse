/* ================= Admin Module 5: ประวัติการใช้งาน (Audit Logs) ================= */
// ================= 4. Audit Logs =================
let allAuditLogsCache = [];
let filteredAuditLogs = [];
let auditLogsCurrentPage = 1;
const AUDIT_LOGS_PER_PAGE = 20;

async function handleRefreshLogs(btn) {
  setBtnRefreshing(btn, true);
  await loadAdminLogs();
  setTimeout(() => setBtnRefreshing(btn, false), 400);
}

async function loadAdminLogs() {
  const tbody = document.getElementById('admin-logs-table-body');
  try {
    const res = await fetch(LOGS_API_URL, { headers: { 'Authorization': `Bearer ${token}` } });
    const data = await res.json();
    allAuditLogsCache = Array.isArray(data) ? data : [];
    filteredAuditLogs = [...allAuditLogsCache];
    renderAdminLogsTable(1);
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: #ef4444; padding: 20px;">โหลด Log ไม่สำเร็จ</td></tr>`;
  }
}

function filterLogsLive() {
  const q = document.getElementById('logs-search-input').value.toLowerCase().trim();
  if (!q) {
    filteredAuditLogs = [...allAuditLogsCache];
  } else {
    filteredAuditLogs = allAuditLogsCache.filter(l => (l.username && l.username.toLowerCase().includes(q)) || (l.fullname && l.fullname.toLowerCase().includes(q)) || (l.action && l.action.toLowerCase().includes(q)) || (l.details && l.details.toLowerCase().includes(q)));
  }
  renderAdminLogsTable(1);
}

function renderAdminLogsTable(page = 1) {
  const tbody = document.getElementById('admin-logs-table-body');
  const countInfo = document.getElementById('admin-logs-count-info');
  const paginationControls = document.getElementById('admin-logs-pagination-controls');
  if (!tbody) return;

  const totalItems = filteredAuditLogs.length;
  if (totalItems === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: #94a3b8; padding: 32px;">ไม่พบรายการประวัติการทำงาน</td></tr>`;
    if (countInfo) countInfo.innerText = 'ทั้งหมด 0 รายการ';
    if (paginationControls) paginationControls.innerHTML = '';
    return;
  }

  const totalPages = Math.ceil(totalItems / AUDIT_LOGS_PER_PAGE) || 1;
  const startIndex = (page - 1) * AUDIT_LOGS_PER_PAGE;
  const endIndex = Math.min(startIndex + AUDIT_LOGS_PER_PAGE, totalItems);
  const pageItems = filteredAuditLogs.slice(startIndex, endIndex);

  tbody.innerHTML = pageItems.map(l => {
    let badgeClass = 'default';
    let actionIcon = '<i class="fa-solid fa-circle-info"></i>';
    const actionText = l.action || '';
    if (actionText.includes('เพิ่ม') || actionText.includes('ลงทะเบียน')) {
      badgeClass = 'post';
      actionIcon = '<i class="fa-solid fa-plus-circle"></i>';
    } else if (actionText.includes('แก้ไข') || actionText.includes('ปรับปรุง') || actionText.includes('รีเซ็ต') || actionText.includes('MFA')) {
      badgeClass = 'edit';
      actionIcon = '<i class="fa-solid fa-pen-to-square"></i>';
    } else if (actionText.includes('ลบ')) {
      badgeClass = 'delete';
      actionIcon = '<i class="fa-solid fa-trash-can"></i>';
    }

    return `
      <tr>
        <td style="color: #64748b; font-size: 13px; white-space: nowrap;"><i class="fa-regular fa-clock" style="color: #94a3b8; margin-right: 4px;"></i> ${escapeHtml(l.created_at || '-')}</td>
        <td><strong style="color: #0f172a;">${escapeHtml(l.fullname || 'ผู้ใช้งาน')}</strong><div style="font-size: 12px; color: #64748b; font-family: monospace;">@${escapeHtml(l.username || '-')}</div></td>
        <td style="text-align: center;"><span class="log-badge ${badgeClass}">${actionIcon} ${escapeHtml(actionText)}</span></td>
        <td style="color: #334155; line-height: 1.5; font-size: 13px;">${escapeHtml(l.details || '-')}</td>
      </tr>
    `;
  }).join('');

  if (countInfo) countInfo.innerHTML = `แสดงรายการที่ <strong>${startIndex + 1} - ${endIndex}</strong> จากทั้งหมด <strong>${totalItems}</strong> รายการ`;
  if (paginationControls) {
    if (totalItems <= AUDIT_LOGS_PER_PAGE) {
      paginationControls.innerHTML = '';
    } else {
      let html = `<button type="button" class="pagination-btn-modern" ${page === 1 ? 'disabled' : ''} onclick="renderAdminLogsTable(${page - 1})"><i class="fa-solid fa-chevron-left"></i> ก่อนหน้า</button>`;
      for (let p = 1; p <= totalPages; p++) {
        if (p === 1 || p === totalPages || (p >= page - 2 && p <= page + 2)) {
          html += `<button type="button" class="pagination-btn-modern ${p === page ? 'active' : ''}" onclick="renderAdminLogsTable(${p})">${p}</button>`;
        } else if (p === page - 3 || p === page + 3) {
          html += `<span style="padding: 0 4px; color: #94a3b8;">...</span>`;
        }
      }
      html += `<button type="button" class="pagination-btn-modern" ${page === totalPages ? 'disabled' : ''} onclick="renderAdminLogsTable(${page + 1})">ถัดไป <i class="fa-solid fa-chevron-right"></i></button>`;
      paginationControls.innerHTML = html;
    }
  }
}

function updateKPIStats() {
  const newsCount = allPostsCache.filter(p => p.category === 'news').length;
  const activityCount = allPostsCache.filter(p => p.category === 'activity').length;
  const bannerActiveCount = allHeroBannersCache.filter(b => b.is_active == 1).length;
  const pendingUsersCount = allUsersCache.filter(u => u.status === 'pending').length;

  document.getElementById('stat-kpi-news').innerText = newsCount;
  document.getElementById('stat-kpi-activities').innerText = activityCount;
  document.getElementById('stat-kpi-banners').innerText = bannerActiveCount;
  document.getElementById('stat-kpi-pending-users').innerText = pendingUsersCount;

  const pendingBadge = document.getElementById('pending-users-count-badge');
  if (pendingBadge) {
    if (pendingUsersCount > 0) {
      pendingBadge.innerText = pendingUsersCount;
      pendingBadge.style.display = 'inline-block';
    } else {
      pendingBadge.style.display = 'none';
    }
  }
}

function exportLogsToCSV() {
  if (!allAuditLogsCache || allAuditLogsCache.length === 0) {
    openAlertModal('ไม่พบข้อมูล', 'ยังไม่มีรายการประวัติการทำงานในระบบสำหรับส่งออก', 'warning');
    return;
  }

  const headers = ['วัน-เวลา', 'ชื่อผู้ดำเนินการ', 'ชื่อผู้ใช้ (Username)', 'การกระทำ (Action)', 'รายละเอียดการดำเนินงาน'];
  const rows = allAuditLogsCache.map(l => [
    `"${(l.created_at || '').replace(/"/g, '""')}"`,
    `"${(l.fullname || '').replace(/"/g, '""')}"`,
    `"${(l.username || '').replace(/"/g, '""')}"`,
    `"${(l.action || '').replace(/"/g, '""')}"`,
    `"${(l.details || '').replace(/"/g, '""')}"`
  ]);

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const now = new Date();
  const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  a.href = url;
  a.download = `audit_logs_${dateStr}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

