const API = 'http://localhost:5001/api';
let token = localStorage.getItem('ems_token');
let currentAdmin = JSON.parse(localStorage.getItem('ems_admin') || 'null');
let currentPage = 1;
let totalPages = 1;
let deleteTargetId = null;
let editingId = null;
let currentView = 'dashboard';

// ─── API Helper ───────────────────────────────────────────────────────────────
async function api(method, path, body) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(API + path, opts);
  const data = await res.json();
  if (!res.ok) throw data;
  return data;
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function toast(msg, type = 'success') {
  const icons = { success: '✓', error: '✕', warning: '⚠' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type]}</span><span>${msg}</span>`;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
let authMode = 'login';

function switchAuthTab(mode) {
  authMode = mode;
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === mode));
  document.getElementById('auth-login-form').style.display = mode === 'login' ? 'block' : 'none';
  document.getElementById('auth-register-form').style.display = mode === 'register' ? 'block' : 'none';
}

async function handleLogin(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]');
  const orig = btn.innerHTML;
  btn.innerHTML = '<div class="spinner"></div>';
  btn.disabled = true;
  try {
    const data = await api('POST', '/auth/login', {
      email: document.getElementById('login-email').value,
      password: document.getElementById('login-password').value,
    });
    token = data.token;
    currentAdmin = data.admin;
    localStorage.setItem('ems_token', token);
    localStorage.setItem('ems_admin', JSON.stringify(currentAdmin));
    initDashboard();
  } catch (err) {
    toast(err.error || 'Login failed', 'error');
  }
  btn.innerHTML = orig;
  btn.disabled = false;
}

async function handleRegister(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type=submit]');
  const orig = btn.innerHTML;
  btn.innerHTML = '<div class="spinner"></div>';
  btn.disabled = true;
  try {
    const data = await api('POST', '/auth/register', {
      name: document.getElementById('reg-name').value,
      email: document.getElementById('reg-email').value,
      password: document.getElementById('reg-password').value,
    });
    token = data.token;
    currentAdmin = data.admin;
    localStorage.setItem('ems_token', token);
    localStorage.setItem('ems_admin', JSON.stringify(currentAdmin));
    toast('Account created! Welcome.');
    initDashboard();
  } catch (err) {
    const msg = err.errors ? err.errors[0].msg : err.error || 'Registration failed';
    toast(msg, 'error');
  }
  btn.innerHTML = orig;
  btn.disabled = false;
}

function logout() {
  token = null; currentAdmin = null;
  localStorage.removeItem('ems_token');
  localStorage.removeItem('ems_admin');
  showAuth();
}

// ─── Navigation ───────────────────────────────────────────────────────────────
function showAuth() {
  document.getElementById('auth-page').classList.add('active');
  document.getElementById('dashboard-page').classList.remove('active');
}

function initDashboard() {
  document.getElementById('auth-page').classList.remove('active');
  document.getElementById('dashboard-page').classList.add('active');
  document.getElementById('admin-name-display').textContent = currentAdmin?.name || 'Admin';
  document.getElementById('admin-avatar-display').textContent = (currentAdmin?.name || 'A')[0].toUpperCase();
  navigateTo('dashboard');
}

function navigateTo(view) {
  currentView = view;
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === view));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${view}`));
  if (view === 'dashboard') loadDashboard();
  else if (view === 'employees') { currentPage = 1; loadEmployees(); }
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
async function loadDashboard() {
  try {
    const stats = await api('GET', '/employees/stats');
    document.getElementById('stat-total').textContent = stats.total;
    document.getElementById('stat-active').textContent = stats.active;
    document.getElementById('stat-inactive').textContent = stats.inactive;
    document.getElementById('stat-salary').textContent = stats.avgSalary
      ? '₹' + Math.round(stats.avgSalary).toLocaleString('en-IN')
      : '—';

    // Department chart
    const maxCount = Math.max(...stats.deptBreakdown.map(d => d.count), 1);
    const barsHtml = stats.deptBreakdown.map(d => `
      <div class="dept-bar-row">
        <span class="dept-bar-label">${d._id}</span>
        <div class="dept-bar-track">
          <div class="dept-bar-fill" style="width: ${(d.count / maxCount) * 100}%"></div>
        </div>
        <span class="dept-bar-count">${d.count}</span>
      </div>
    `).join('');
    document.getElementById('dept-bars').innerHTML = barsHtml || '<p style="color:var(--text3);font-size:13px;padding:0 24px">No data yet</p>';

    // Recent hires
    const hiresHtml = stats.recentHires.map(e => `
      <tr>
        <td><div class="emp-name">${e.firstName} ${e.lastName}</div></td>
        <td><span class="badge-dept badge">${e.department}</span></td>
        <td style="color:var(--text2)">${e.position}</td>
        <td style="color:var(--text3);font-size:12px">${new Date(e.createdAt).toLocaleDateString()}</td>
      </tr>
    `).join('');
    document.getElementById('recent-hires').innerHTML = hiresHtml || '<tr><td colspan="4" style="text-align:center;color:var(--text3);padding:24px">No employees yet</td></tr>';
  } catch (err) {
    if (err.error === 'Invalid or expired token') { logout(); return; }
  }
}

// ─── Employees ────────────────────────────────────────────────────────────────
let searchTimeout;
function onSearch() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => { currentPage = 1; loadEmployees(); }, 350);
}

async function loadEmployees() {
  const search = document.getElementById('search-input').value;
  const department = document.getElementById('filter-dept').value;
  const status = document.getElementById('filter-status').value;

  const tbody = document.getElementById('emp-tbody');
  tbody.innerHTML = `<tr>${[...Array(7)].map(() => `<td><div class="skeleton" style="height:18px;border-radius:4px"></div></td>`).join('')}</tr>`.repeat(5);

  try {
    const data = await api('GET', `/employees?search=${encodeURIComponent(search)}&department=${department}&status=${status}&page=${currentPage}&limit=10`);
    totalPages = data.pages;
    renderEmployees(data.employees, data.total);
    renderPagination(data.total);
  } catch (err) {
    if (err.error === 'Invalid or expired token') logout();
  }
}

function renderEmployees(employees, total) {
  const tbody = document.getElementById('emp-tbody');
  document.getElementById('emp-count').textContent = `${total} employee${total !== 1 ? 's' : ''}`;

  if (!employees.length) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">👤</div><div class="empty-title">No employees found</div><p>Try adjusting your search or filters</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = employees.map(e => `
    <tr>
      <td>
        <div style="display:flex;align-items:center;gap:10px">
          <div style="width:34px;height:34px;border-radius:50%;background:var(--accent-light);color:var(--accent);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex-shrink:0">
            ${e.firstName[0]}${e.lastName[0]}
          </div>
          <div>
            <div class="emp-name">${e.firstName} ${e.lastName}</div>
            <div class="emp-id">${e.employeeId}</div>
          </div>
        </div>
      </td>
      <td class="emp-email">${e.email}</td>
      <td><span class="badge badge-dept">${e.department}</span></td>
      <td style="color:var(--text2)">${e.position}</td>
      <td style="font-weight:600">₹${Number(e.salary).toLocaleString('en-IN')}</td>
      <td><span class="badge badge-${e.status.toLowerCase().replace(' ', '-')}">${e.status}</span></td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn btn-outline btn-sm btn-icon" onclick="openViewModal('${e._id}')" title="View">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <button class="btn btn-outline btn-sm btn-icon" onclick="openEditModal('${e._id}')" title="Edit">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="btn btn-danger btn-sm btn-icon" onclick="confirmDelete('${e._id}', '${e.firstName} ${e.lastName}')" title="Delete">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function renderPagination(total) {
  const pg = document.getElementById('pagination');
  if (totalPages <= 1) { pg.innerHTML = ''; return; }
  let html = `<span class="page-info">Showing ${Math.min((currentPage-1)*10+1, total)}–${Math.min(currentPage*10, total)} of ${total}</span>`;
  html += `<button class="page-btn" onclick="changePage(${currentPage-1})" ${currentPage===1?'disabled':''}>‹</button>`;
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - currentPage) <= 1)
      html += `<button class="page-btn ${i===currentPage?'active':''}" onclick="changePage(${i})">${i}</button>`;
    else if (Math.abs(i - currentPage) === 2)
      html += `<span style="color:var(--text3);padding:0 4px">…</span>`;
  }
  html += `<button class="page-btn" onclick="changePage(${currentPage+1})" ${currentPage===totalPages?'disabled':''}>›</button>`;
  pg.innerHTML = html;
}

function changePage(p) {
  if (p < 1 || p > totalPages) return;
  currentPage = p;
  loadEmployees();
}

// ─── Modal ────────────────────────────────────────────────────────────────────
function openAddModal() {
  editingId = null;
  document.getElementById('modal-title').textContent = 'Add New Employee';
  document.getElementById('emp-form').reset();
  document.getElementById('modal-overlay').classList.add('open');
}

async function openEditModal(id) {
  editingId = id;
  document.getElementById('modal-title').textContent = 'Edit Employee';
  document.getElementById('modal-overlay').classList.add('open');
  try {
    const emp = await api('GET', `/employees/${id}`);
    const fields = ['firstName','lastName','email','phone','department','position','salary','status','address'];
    fields.forEach(f => {
      const el = document.getElementById(`emp-${f}`);
      if (el) el.value = emp[f] || '';
    });
    if (emp.joinDate) document.getElementById('emp-joinDate').value = emp.joinDate.split('T')[0];
  } catch { toast('Failed to load employee', 'error'); closeModal(); }
}

async function openViewModal(id) {
  try {
    const e = await api('GET', `/employees/${id}`);
    const statusClass = { Active: 'success', Inactive: 'inactive', 'On Leave': 'leave' }[e.status] || 'active';
    document.getElementById('view-content').innerHTML = `
      <div style="display:flex;align-items:center;gap:20px;margin-bottom:28px;padding-bottom:24px;border-bottom:1px solid var(--border)">
        <div style="width:68px;height:68px;border-radius:50%;background:var(--accent-light);color:var(--accent);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:24px;font-family:'Bricolage Grotesque',sans-serif;flex-shrink:0">
          ${e.firstName[0]}${e.lastName[0]}
        </div>
        <div>
          <h2 style="font-size:20px;font-weight:700;margin-bottom:4px">${e.firstName} ${e.lastName}</h2>
          <div style="color:var(--text2);font-size:13px">${e.position} · ${e.department}</div>
          <div style="margin-top:8px"><span class="badge badge-${e.status === 'Active' ? 'active' : e.status === 'Inactive' ? 'inactive' : 'leave'}">${e.status}</span></div>
        </div>
        <div style="margin-left:auto;text-align:right">
          <div style="font-size:11px;color:var(--text3);margin-bottom:4px">Employee ID</div>
          <div style="font-weight:700;color:var(--accent);font-family:'Bricolage Grotesque',sans-serif">${e.employeeId}</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
        ${viewField('Email', e.email)}
        ${viewField('Phone', e.phone)}
        ${viewField('Salary', '₹' + Number(e.salary).toLocaleString('en-IN'))}
        ${viewField('Join Date', new Date(e.joinDate).toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' }))}
        ${e.address ? viewField('Address', e.address, true) : ''}
      </div>
    `;
    document.getElementById('view-overlay').classList.add('open');
  } catch { toast('Failed to load details', 'error'); }
}

function viewField(label, value, full = false) {
  return `<div ${full ? 'style="grid-column:span 2"' : ''}>
    <div style="font-size:11px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:0.3px;margin-bottom:4px">${label}</div>
    <div style="font-size:14px;color:var(--text);font-weight:500">${value || '—'}</div>
  </div>`;
}

function closeModal() { document.getElementById('modal-overlay').classList.remove('open'); }
function closeViewModal() { document.getElementById('view-overlay').classList.remove('open'); }

async function handleSaveEmployee(e) {
  e.preventDefault();
  // Clear errors
  document.querySelectorAll('.form-error').forEach(el => el.textContent = '');
  document.querySelectorAll('.form-input, .form-select').forEach(el => el.classList.remove('error'));

  const data = {
    firstName: document.getElementById('emp-firstName').value.trim(),
    lastName: document.getElementById('emp-lastName').value.trim(),
    email: document.getElementById('emp-email').value.trim(),
    phone: document.getElementById('emp-phone').value.trim(),
    department: document.getElementById('emp-department').value,
    position: document.getElementById('emp-position').value.trim(),
    salary: Number(document.getElementById('emp-salary').value),
    joinDate: document.getElementById('emp-joinDate').value,
    status: document.getElementById('emp-status').value,
    address: document.getElementById('emp-address').value.trim(),
  };

  const btn = e.target.querySelector('button[type=submit]');
  const orig = btn.innerHTML;
  btn.innerHTML = '<div class="spinner"></div> Saving...';
  btn.disabled = true;

  try {
    if (editingId) {
      await api('PUT', `/employees/${editingId}`, data);
      toast('Employee updated successfully!');
    } else {
      await api('POST', '/employees', data);
      toast('Employee added successfully!');
    }
    closeModal();
    loadEmployees();
    if (currentView === 'dashboard') loadDashboard();
  } catch (err) {
    if (err.errors) {
      err.errors.forEach(e => {
        const fieldMap = { firstName: 'emp-firstName', lastName: 'emp-lastName', email: 'emp-email', phone: 'emp-phone', department: 'emp-department', position: 'emp-position', salary: 'emp-salary', joinDate: 'emp-joinDate' };
        const errEl = document.getElementById(`err-${e.path}`);
        if (errEl) errEl.textContent = e.msg;
        const inputEl = document.getElementById(fieldMap[e.path]);
        if (inputEl) inputEl.classList.add('error');
      });
    } else {
      toast(err.error || 'Failed to save employee', 'error');
    }
  }
  btn.innerHTML = orig;
  btn.disabled = false;
}

// ─── Delete ───────────────────────────────────────────────────────────────────
function confirmDelete(id, name) {
  deleteTargetId = id;
  document.getElementById('confirm-name').textContent = name;
  document.getElementById('confirm-overlay').classList.add('open');
}

function closeConfirm() {
  document.getElementById('confirm-overlay').classList.remove('open');
  deleteTargetId = null;
}

async function executeDelete() {
  if (!deleteTargetId) return;
  try {
    await api('DELETE', `/employees/${deleteTargetId}`);
    toast('Employee deleted', 'warning');
    closeConfirm();
    loadEmployees();
    if (currentView === 'dashboard') loadDashboard();
  } catch (err) {
    toast(err.error || 'Failed to delete', 'error');
  }
}

// ─── Init ─────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  if (token && currentAdmin) {
    initDashboard();
  } else {
    showAuth();
  }
});
