/* ================= Admin Module 4: สมาชิก & MFA ================= */
// ================= 4. สมาชิก & MFA =================
let allUsersCache = [];
let filteredUsers = [];

async function handleRefreshUsers(btn) {
  setBtnRefreshing(btn, true);
  await loadAdminUsers();
  setTimeout(() => setBtnRefreshing(btn, false), 400);
}

async function loadAdminUsers() {
  const tbody = document.getElementById('admin-users-table-body');
  try {
    const res = await fetch(USERS_API_URL, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await res.json();
    allUsersCache = Array.isArray(data) ? data : [];
    filteredUsers = [...allUsersCache];
    renderUsersTable();
    updateKPIStats();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: #ef4444; padding: 20px;">โหลดข้อมูลสมาชิกไม่สำเร็จ</td></tr>`;
  }
}

function filterUsersLive() {
  const q = document.getElementById('users-search-input').value.toLowerCase().trim();
  if (!q) {
    filteredUsers = [...allUsersCache];
  } else {
    filteredUsers = allUsersCache.filter(u => (u.fullname && u.fullname.toLowerCase().includes(q)) || (u.username && u.username.toLowerCase().includes(q)) || (u.email && u.email.toLowerCase().includes(q)));
  }
  renderUsersTable();
}

function renderUsersTable() {
  const tbody = document.getElementById('admin-users-table-body');
  if (filteredUsers.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: #94a3b8; padding: 24px;">ไม่พบรายการผู้ใช้งาน</td></tr>`;
    return;
  }

  tbody.innerHTML = filteredUsers.map(u => {
    let statusBadge = u.status === 'approved'
      ? `<span class="status-badge-active"><i class="fa-solid fa-circle-check"></i> อนุมัติแล้ว</span>`
      : u.status === 'pending'
        ? `<span class="status-badge-pending"><i class="fa-solid fa-clock"></i> รออนุมัติ</span>`
        : `<span class="status-badge-suspended"><i class="fa-solid fa-ban"></i> ระงับสิทธิ์</span>`;

    const isSelf = (currentUserId && currentUserId == u.id) || (currentUsername && currentUsername === u.username);

    return `
      <tr>
        <td style="text-align: center; font-weight: 700; color: #64748b;">#${u.id}</td>
        <td style="font-weight: 600; color: #1e293b;">
          <i class="fa-solid fa-circle-user" style="color: #6366f1; margin-right: 6px;"></i> ${escapeHtml(u.fullname)}
        </td>
        <td><span style="font-family: monospace; font-size: 13.5px; font-weight: 600;">@${escapeHtml(u.username)}</span></td>
        <td style="font-size: 13px; color: ${u.email ? '#6c2682' : '#ef4444'}; font-weight: 600;">
          ${u.email ? `<i class="fa-regular fa-envelope"></i> ${escapeHtml(u.email)}` : '<em>⚠️ ยังไม่มีอีเมลรับ OTP</em>'}
        </td>
        <td style="text-align: center;">${statusBadge}</td>
        <td style="text-align: center;">
          <div style="display: inline-flex; gap: 6px; align-items: center; justify-content: center; flex-wrap: nowrap;">
            <button type="button" class="btn-user-action btn-user-email" onclick="promptChangeUserEmail(${u.id}, '${escapeHtml(u.username)}', '${escapeHtml(u.email || '')}')" title="เปลี่ยนอีเมลรับ OTP">
              <i class="fa-solid fa-envelope"></i> อีเมล
            </button>
            ${u.status === 'pending'
        ? `<button type="button" class="btn-user-action btn-user-approve" onclick="changeAdminUserStatus(${u.id}, 'approved')"><i class="fa-solid fa-check"></i> อนุมัติ</button>`
        : u.status === 'approved'
          ? `<button type="button" class="btn-user-action btn-user-suspend" onclick="changeAdminUserStatus(${u.id}, 'suspended')" ${isSelf ? 'disabled style="opacity:0.4; cursor:not-allowed;"' : ''}><i class="fa-solid fa-ban"></i> ระงับ</button>`
          : `<button type="button" class="btn-user-action btn-user-activate" onclick="changeAdminUserStatus(${u.id}, 'approved')"><i class="fa-solid fa-check"></i> ปลดระงับ</button>`
      }
            <button type="button" class="btn-user-action btn-user-key" onclick="promptResetUserPassword(${u.id}, '${escapeHtml(u.username)}')" title="รีเซ็ตรหัสผ่าน"><i class="fa-solid fa-key"></i> รหัส</button>
            <button type="button" class="btn-action-modern btn-action-delete" onclick="confirmDeleteUser(${u.id}, '${escapeHtml(u.username)}')" title="ลบบัญชีผู้ใช้" ${isSelf ? 'disabled style="opacity:0.4; cursor:not-allowed;"' : ''}><i class="fa-solid fa-trash-can"></i></button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function promptChangeUserEmail(id, username, currentEmail) {
  const newEmail = prompt(`กรุณาระบุอีเมลรับรหัส OTP (MFA) ของ @${username}:`, currentEmail || '');
  if (newEmail === null) return;
  if (!newEmail.trim() || !newEmail.includes('@')) {
    openAlertModal('รูปแบบอีเมลไม่ถูกต้อง', 'กรุณาระบุรูปแบบอีเมลให้ถูกต้อง', 'warning');
    return;
  }

  fetch(`${USERS_API_URL}/${id}/email`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ email: newEmail.trim() })
  })
    .then(res => res.json())
    .then(data => {
      openAlertModal('สำเร็จ', data.message || 'บันทึกอีเมลเรียบร้อยแล้ว', 'success');
      loadAdminUsers();
    });
}

async function changeAdminUserStatus(id, newStatus) {
  try {
    const res = await fetch(`${USERS_API_URL}/${id}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ status: newStatus })
    });
    if (res.ok) {
      openAlertModal('สำเร็จ', 'อัปเดตสถานะผู้ใช้งานเรียบร้อยแล้ว', 'success');
      loadAdminUsers();
    }
  } catch (e) { }
}

function promptResetUserPassword(id, username) {
  const newPw = prompt(`กรุณากรอกรหัสผ่านใหม่สำหรับ @${username} (อย่างน้อย 4 ตัวอักษร):`);
  if (!newPw || newPw.trim().length < 4) return;

  fetch(`${USERS_API_URL}/${id}/reset-password`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ newPassword: newPw.trim() })
  }).then(() => openAlertModal('สำเร็จ', 'รีเซ็ตรหัสผ่านเรียบร้อยแล้ว', 'success'));
}

function confirmDeleteUser(id, username) {
  openAlertModal('ยืนยันการลบ?', `คุณต้องการลบบัญชี @${username} หรือไม่?`, 'warning', true, async () => {
    await fetch(`${USERS_API_URL}/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    loadAdminUsers();
  });
}

