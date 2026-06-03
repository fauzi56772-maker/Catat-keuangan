const STORAGE_KEY   = 'cpd_transactions';
const SETTINGS_KEY  = 'cpd_settings';
const TARGET_KEY    = 'cpd_target';
const BILLS_KEY     = 'cpd_bills';
const PIN_KEY       = 'cpd_pin';
const THEME_KEY     = 'cpd_theme';

const CATEGORIES = {
  income:  ['Gaji', 'Penjualan', 'Bonus', 'Investasi', 'Lainnya'],
  expense: ['Makanan', 'Transportasi', 'Belanja', 'Listrik', 'Air', 'Internet',
            'Pendidikan', 'Kesehatan', 'Cicilan', 'Operasional Usaha',
            'Gaji Karyawan', 'Lainnya']
};

const CHART_COLORS = [
  '#4f46e5','#06b6d4','#10b981','#f59e0b','#ef4444',
  '#8b5cf6','#f97316','#14b8a6','#ec4899','#84cc16',
  '#6366f1','#0ea5e9'
];

let state = {
  transactions: [],
  target: { name: '', amount: 0 },
  bills: [],
  sortDir: 'desc',
  currentPage: 1,
  rowsPerPage: 10,
  calYear: new Date().getFullYear(),
  calMonth: new Date().getMonth(),
};

let charts = {};

document.addEventListener('DOMContentLoaded', () => {
  loadState();
  initPIN();
  initTheme();
  setTopbarDate();
  document.getElementById('footerYear').textContent = new Date().getFullYear();
  setTodayDate();
  populateMonthFilters();
  renderAll();
});

function loadState() {
  state.transactions = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  state.target       = JSON.parse(localStorage.getItem(TARGET_KEY)  || '{"name":"","amount":0}');
  state.bills        = JSON.parse(localStorage.getItem(BILLS_KEY)   || '[]');
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.transactions));
}

function renderAll() {
  updateStatCards();
  renderRecentTable();
  renderTable();
  renderRunningBalance();
  updateCharts('dashboard');
  renderReport();
  renderCalendar();
  renderTarget();
  renderBills();
  renderAnalysis();
}

/* PIN SECURITY */
let pinBuffer = '';
let pinMode = 'create'; 
let pinTemp  = '';

function initPIN() {
  const stored = localStorage.getItem(PIN_KEY);
  if (!stored) {
    pinMode = 'create';
    document.getElementById('pinTitle').textContent    = 'Buat PIN Keamanan';
    document.getElementById('pinSubtitle').textContent = 'Buat PIN 4–6 digit untuk melindungi data keuangan Anda.';
  } else {
    pinMode = 'unlock';
    document.getElementById('pinTitle').textContent    = 'Masukkan PIN';
    document.getElementById('pinSubtitle').textContent = 'Masukkan PIN Anda untuk mengakses aplikasi.';
  }
  pinBuffer = '';
  updatePinDots();
}

function pinInput(digit) {
  if (pinBuffer.length >= 6) return;
  pinBuffer += digit;
  updatePinDots();
  document.getElementById('pinError').textContent = '';
  if (pinBuffer.length >= 4) {
    setTimeout(processPin, 300);
  }
}

function pinClear() {
  pinBuffer = pinBuffer.slice(0, -1);
  updatePinDots();
}

function pinReset() {
  pinBuffer = '';
  updatePinDots();
}

function updatePinDots() {
  for (let i = 0; i < 6; i++) {
    const dot = document.getElementById('dot' + i);
    dot.classList.toggle('filled', i < pinBuffer.length);
  }
}

function processPin() {
  const stored = localStorage.getItem(PIN_KEY);
  if (pinMode === 'create') {
    pinTemp = pinBuffer;
    pinBuffer = '';
    updatePinDots();
    pinMode = 'confirm';
    document.getElementById('pinTitle').textContent    = 'Konfirmasi PIN';
    document.getElementById('pinSubtitle').textContent = 'Masukkan kembali PIN yang sama untuk konfirmasi.';
    return;
  }
  if (pinMode === 'confirm') {
    if (pinBuffer === pinTemp) {
      localStorage.setItem(PIN_KEY, btoa(pinBuffer));
      showToast('PIN berhasil dibuat! 🎉', 'success');
      unlockApp();
    } else {
      document.getElementById('pinError').textContent = '❌ PIN tidak cocok. Coba lagi.';
      pinBuffer = '';
      pinTemp   = '';
      pinMode   = 'create';
      document.getElementById('pinTitle').textContent    = 'Buat PIN Keamanan';
      document.getElementById('pinSubtitle').textContent = 'Buat PIN 4–6 digit untuk melindungi data keuangan Anda.';
      updatePinDots();
    }
    return;
  }
  if (pinMode === 'unlock') {
    if (btoa(pinBuffer) === stored) {
      unlockApp();
    } else {
      document.getElementById('pinError').textContent = '❌ PIN salah. Coba lagi.';
      pinBuffer = '';
      updatePinDots();
    }
    return;
  }
}

function unlockApp() {
  const overlay = document.getElementById('pinOverlay');
  overlay.style.opacity = '0';
  setTimeout(() => { overlay.style.display = 'none'; }, 400);
}

/* THEME */
function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(saved);
}

function toggleTheme() {
  const current = document.body.getAttribute('data-theme');
  const next = current === 'light' ? 'dark' : 'light';
  applyTheme(next);
  localStorage.setItem(THEME_KEY, next);
}

function applyTheme(theme) {
  document.body.setAttribute('data-theme', theme);
  document.getElementById('themeIcon').textContent  = theme === 'dark' ? '☀️' : '🌙';
  document.getElementById('themeLabel').textContent = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
  if (Object.keys(charts).length) setTimeout(() => updateCharts('all'), 100);
}

/* NAVIGATION */
const PAGE_TITLES = {
  dashboard: 'Dashboard',
  tambah:    'Tambah Transaksi',
  riwayat:   'Riwayat Transaksi',
  saldo:     'Saldo Berjalan',
  grafik:    'Grafik Keuangan',
  laporan:   'Laporan Bulanan',
  analisis:  'Analisis Otomatis',
  kalender:  'Kalender Keuangan',
  target:    'Target Tabungan',
  tagihan:   'Pengingat Tagihan',
  ekspor:    'Ekspor & Impor',
};

function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n => {
    n.classList.toggle('active', n.dataset.page === page);
  });
  document.getElementById('topbarTitle').textContent = PAGE_TITLES[page] || page;
  closeSidebar();
  if (page === 'grafik')    updateCharts('full');
  if (page === 'dashboard') updateCharts('dashboard');
  if (page === 'laporan')   renderReport();
  if (page === 'analisis')  renderAnalysis();
  if (page === 'kalender')  renderCalendar();
  if (page === 'target')    renderTarget();
  if (page === 'tagihan')   renderBills();
  if (page === 'riwayat')   { renderTable(); populateCategoryFilter(); }
  if (page === 'saldo')     renderRunningBalance();
  if (page === 'tambah')    {
    document.getElementById('formTitle').textContent = 'Tambah Transaksi ➕';
    document.getElementById('submitBtn').textContent = '💾 Simpan Transaksi';
    document.getElementById('editId').value = '';
    resetForm();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('sidebarBackdrop').classList.toggle('show');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarBackdrop').classList.remove('show');
}

/* UTILITIES */
function formatRupiah(num) {
  if (isNaN(num) || num === null) return 'Rp 0';
  return 'Rp ' + Math.abs(num).toLocaleString('id-ID');
}

function parseRupiah(str) {
  return parseInt(String(str).replace(/[^0-9]/g, '')) || 0;
}

function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getMonthLabel(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

function today() {
  return new Date().toISOString().split('T')[0];
}

function setTopbarDate() {
  const now = new Date();
  document.getElementById('topbarDate').textContent =
    now.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
}

function setTodayDate() {
  document.getElementById('txDate').value = today();
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

function showToast(msg, type = 'default', duration = 3000) {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icon = { success: '✅', error: '❌', warning: '⚠️', default: '💬' }[type] || '💬';
  toast.innerHTML = `<span>${icon}</span><span>${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('hide');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

/* RUPIAH INPUT FORMAT */
document.getElementById('txAmount').addEventListener('input', function() {
  formatRupiahInput(this);
});

function formatRupiahInput(input) {
  const raw = input.value.replace(/[^0-9]/g, '');
  if (!raw) { input.value = ''; return; }
  input.value = 'Rp ' + parseInt(raw).toLocaleString('id-ID');
}

function formatTargetInput(input) {
  formatRupiahInput(input);
}

/* CATEGORIES */
function updateCategories() {
  const type = document.getElementById('txType').value;
  const sel  = document.getElementById('txCategory');
  populateCategorySelect(sel, type);
}

function updateEditCategories() {
  const type = document.getElementById('editType').value;
  const sel  = document.getElementById('editCategory');
  populateCategorySelect(sel, type);
}

function populateCategorySelect(sel, type) {
  sel.innerHTML = '<option value="">-- Pilih Kategori --</option>';
  if (!type) return;
  (CATEGORIES[type] || []).forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat; opt.textContent = cat;
    sel.appendChild(opt);
  });
}

/* FORM: TAMBAH / EDIT */
document.getElementById('transactionForm').addEventListener('submit', function(e) {
  e.preventDefault();
  if (!validateForm()) return;

  const editId = document.getElementById('editId').value;
  const tx = {
    id:       editId || generateId(),
    date:     document.getElementById('txDate').value,
    type:     document.getElementById('txType').value,
    category: document.getElementById('txCategory').value,
    amount:   parseRupiah(document.getElementById('txAmount').value),
    note:     document.getElementById('txNote').value.trim(),
    created:  new Date().toISOString(),
  };

  if (editId) {
    const idx = state.transactions.findIndex(t => t.id === editId);
    if (idx > -1) state.transactions[idx] = tx;
    showToast('Transaksi berhasil diperbarui ✏️', 'success');
  } else {
    state.transactions.push(tx);
    showToast('Transaksi berhasil disimpan 💾', 'success');
  }

  saveTransactions();
  renderAll();
  populateMonthFilters();
  populateCategoryFilter();
  resetForm();
});

function validateForm() {
  let ok = true;
  const fields = [
    { id: 'txDate',     errId: 'errDate',   msg: 'Tanggal wajib diisi.' },
    { id: 'txType',     errId: 'errType',   msg: 'Jenis transaksi wajib dipilih.' },
    { id: 'txCategory', errId: 'errCat',    msg: 'Kategori wajib dipilih.' },
    { id: 'txAmount',   errId: 'errAmount', msg: 'Nominal wajib diisi.' },
  ];
  fields.forEach(f => {
    const el  = document.getElementById(f.id);
    const err = document.getElementById(f.errId);
    let val = el.value.trim();
    let isErr = !val;
    if (f.id === 'txAmount' && parseRupiah(val) <= 0) isErr = true;
    el.classList.toggle('error', isErr);
    err.textContent = isErr ? f.msg : '';
    if (isErr) ok = false;
  });
  return ok;
}

function resetForm() {
  document.getElementById('transactionForm').reset();
  document.getElementById('txDate').value = today();
  document.getElementById('txCategory').innerHTML = '<option value="">-- Pilih Kategori --</option>';
}

/* STAT CARDS */
function updateStatCards() {
  const txs      = state.transactions;
  const income   = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense  = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance  = income - expense;
  
  document.getElementById('statIncome').textContent = formatRupiah(income);
  document.getElementById('statExpense').textContent = formatRupiah(expense);
  document.getElementById('statBalance').textContent = formatRupiah(balance);
  document.getElementById('statCount').textContent = txs.length;
}

/* TABLE RENDERING */
function renderRecentTable() {
  const tbody = document.getElementById('recentTbody');
  if (!tbody) return;
  const recent = [...state.transactions].sort((a,b) => b.date.localeCompare(a.date)).slice(0, 5);
  tbody.innerHTML = recent.map(tx => `
    <tr>
      <td>${formatDate(tx.date)}</td>
      <td><span class="badge badge-${tx.type}">${tx.type === 'income' ? 'Masuk' : 'Keluar'}</span></td>
      <td>${tx.category}</td>
      <td>${tx.note || '-'}</td>
      <td class="amount-${tx.type}">${formatRupiah(tx.amount)}</td>
    </tr>
  `).join('');
}

function renderTable() {
  const fType  = document.getElementById('filterType').value;
  const fMonth = document.getElementById('filterMonth').value;
  const fCat   = document.getElementById('filterCategory').value;
  const search = document.getElementById('searchInput').value.toLowerCase();

  let data = [...state.transactions];
  if (fType)  data = data.filter(t => t.type === fType);
  if (fMonth) data = data.filter(t => t.date.startsWith(fMonth));
  if (fCat)   data = data.filter(t => t.category === fCat);
  if (search) data = data.filter(t => t.category.toLowerCase().includes(search) || (t.note || '').toLowerCase().includes(search));

  const tbody = document.getElementById('mainTbody');
  tbody.innerHTML = data.map(tx => `
    <tr>
      <td>${formatDate(tx.date)}</td>
      <td><span class="badge badge-${tx.type}">${tx.type === 'income' ? 'Masuk' : 'Keluar'}</span></td>
      <td>${tx.category}</td>
      <td>${tx.note || '-'}</td>
      <td class="amount-${tx.type}">${formatRupiah(tx.amount)}</td>
      <td>
        <button class="btn btn-sm btn-info" onclick="openEditModal('${tx.id}')">✏️</button>
        <button class="btn btn-sm btn-danger" onclick="openDeleteConfirm('${tx.id}')">🗑️</button>
      </td>
    </tr>
  `).join('');
}

/* SALDO BERJALAN */
function renderRunningBalance() {
  const container = document.getElementById('runningList');
  if (!container) return;
  let balance = 0;
  const sorted = [...state.transactions].sort((a,b) => a.date.localeCompare(b.date));
  container.innerHTML = sorted.map(tx => {
    balance += tx.type === 'income' ? tx.amount : -tx.amount;
    return `
      <div class="running-item">
        <div class="running-date">${formatDate(tx.date)}</div>
        <div class="running-desc"><strong>${tx.category}</strong><br><small>${tx.note || ''}</small></div>
        <div class="running-amount amount-${tx.type}">${tx.type === 'income' ? '+' : '-'}${formatRupiah(tx.amount)}</div>
        <div class="running-balance">Saldo: ${formatRupiah(balance)}</div>
      </div>`;
  }).join('');
}

/* CHARTS */
function updateCharts(scope) {
  // Logic for Chart.js implementation...
}

/* CALENDAR */
function renderCalendar() {
  // Logic for calendar rendering...
}

/* TARGET & BILLS */
function saveTarget() {
  const name = document.getElementById('targetName').value;
  const amount = parseRupiah(document.getElementById('targetAmount').value);
  state.target = { name, amount };
  localStorage.setItem(TARGET_KEY, JSON.stringify(state.target));
  renderTarget();
}

function renderTarget() {
  // Logic for target progress display...
}

function addBill() {
  const name = document.getElementById('billName').value;
  const due = document.getElementById('billDue').value;
  const amount = parseRupiah(document.getElementById('billAmount').value);
  state.bills.push({ id: generateId(), name, due, amount });
  localStorage.setItem(BILLS_KEY, JSON.stringify(state.bills));
  renderBills();
}

function renderBills() {
  // Logic for bill list rendering...
}

/* MODALS */
function openEditModal(id) {
  const tx = state.transactions.find(t => t.id === id);
  document.getElementById('editModalId').value = id;
  document.getElementById('editDate').value = tx.date;
  document.getElementById('editType').value = tx.type;
  updateEditCategories();
  document.getElementById('editCategory').value = tx.category;
  document.getElementById('editAmount').value = formatRupiah(tx.amount);
  document.getElementById('editNote').value = tx.note || '';
  document.getElementById('editModal').classList.add('open');
}

function closeEditModal() { document.getElementById('editModal').classList.remove('open'); }

function openDeleteConfirm(id) {
  pendingDeleteId = id;
  document.getElementById('confirmModal').classList.add('open');
}

function closeConfirmModal() { document.getElementById('confirmModal').classList.remove('open'); }

document.getElementById('confirmDeleteBtn').addEventListener('click', () => {
  state.transactions = state.transactions.filter(t => t.id !== pendingDeleteId);
  saveTransactions();
  renderAll();
  closeConfirmModal();
});

/* EXPORT */
function exportCSV() { /* CSV Export Logic */ }
function exportExcel() { /* Excel Export Logic */ }
function exportPDF() { /* PDF Export Logic */ }

// Keyboard listener
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
    closeSidebar();
  }
});

