import Chart from 'chart.js/auto';
import { db, addTransaction, getFinancialSummary, getTransactionsByContext } from './db.js';

// 1. Render Insights Overview
export async function renderInsightsView() {
  const container = document.getElementById('insights-container');
  if (!container) return;
  if (!isPremium()) { container.innerHTML = upgradeCardHtml('Insights'); return; }

  try {
    const transactions = await db.transactions.toArray();

    let totalIncome = 0;
    let totalExpense = 0;
    const categoryBreakdown = {};

    transactions.forEach(tx => {
      const amount = Number(tx.amount) || 0;
      if (tx.type === 'income') {
        totalIncome += amount;
      } else {
        totalExpense += amount;
      }

      // Spending by category should only count expenses
      if (tx.type !== 'income') {
        if (!categoryBreakdown[tx.category]) {
          categoryBreakdown[tx.category] = 0;
        }
        categoryBreakdown[tx.category] += amount;
      }
    });

    const netBalance = totalIncome - totalExpense;

    container.innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div class="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow">
          <h3 class="text-slate-400 text-sm font-medium">Total Income</h3>
          <p class="text-2xl font-bold text-emerald-400">+${totalIncome.toFixed(2)}</p>
        </div>
        <div class="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow">
          <h3 class="text-slate-400 text-sm font-medium">Total Expenses</h3>
          <p class="text-2xl font-bold text-rose-400">-${totalExpense.toFixed(2)}</p>
        </div>
        <div class="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow">
          <h3 class="text-slate-400 text-sm font-medium">Net Balance</h3>
          <p class="text-2xl font-bold ${netBalance >= 0 ? 'text-sky-400' : 'text-rose-400'}">${netBalance.toFixed(2)}</p>
        </div>
      </div>
      
      <div class="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow">
        <h3 class="text-lg font-semibold mb-4">Spending by Category</h3>
        <ul class="divide-y divide-slate-800">
          ${Object.keys(categoryBreakdown).length === 0 ? '<p class="text-slate-400">No data available.</p>' : ''}
          ${Object.entries(categoryBreakdown).map(([category, amount]) => `
            <li class="py-2 flex justify-between items-center">
              <span class="font-medium text-slate-200">${escapeHtml(category)}</span>
              <span class="font-semibold text-slate-100">${amount.toFixed(2)}</span>
            </li>
          `).join('')}
        </ul>
      </div>
    `;
  } catch (error) {
    console.error('Error rendering insights:', error);
  }
}

// 2. Render Report Overview
export async function renderReportsView() {
  const container = document.getElementById('reports-container');
  if (!container) return;
  if (!isPremium()) { container.innerHTML = upgradeCardHtml('Reports'); return; }

  try {
    const transactions = await db.transactions.orderBy('date').reverse().toArray();

    container.innerHTML = `
      <div class="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow">
        <h3 class="text-lg font-semibold mb-4">Transaction Report Summary</h3>
        <p class="text-sm text-slate-400 mb-4">Showing total records: ${transactions.length}</p>
        
        <div class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-800">
            <thead>
              <tr>
                <th class="px-4 py-2 text-left text-xs font-medium text-slate-400 uppercase">Date</th>
                <th class="px-4 py-2 text-left text-xs font-medium text-slate-400 uppercase">Title</th>
                <th class="px-4 py-2 text-left text-xs font-medium text-slate-400 uppercase">Category</th>
                <th class="px-4 py-2 text-left text-xs font-medium text-slate-400 uppercase">Type</th>
                <th class="px-4 py-2 text-right text-xs font-medium text-slate-400 uppercase">Amount</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800">
              ${transactions.length === 0 ? `<tr><td colspan="5" class="px-4 py-4 text-center text-slate-400">No transactions found.</td></tr>` : ''}
              ${transactions.map(tx => `
                <tr>
                  <td class="px-4 py-2 text-sm text-slate-300">${new Date(tx.date).toLocaleDateString()}</td>
                  <td class="px-4 py-2 text-sm font-medium text-slate-100">${escapeHtml(tx.title)}</td>
                  <td class="px-4 py-2 text-sm text-slate-300">${escapeHtml(tx.category)}</td>
                  <td class="px-4 py-2 text-sm">
                    <span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${tx.type === 'income' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}">
                      ${escapeHtml(tx.type)}
                    </span>
                  </td>
                  <td class="px-4 py-2 text-sm text-right font-semibold ${tx.type === 'income' ? 'text-emerald-400' : 'text-slate-100'}">
                    ${tx.type === 'income' ? '+' : '-'}${Number(tx.amount).toFixed(2)}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (error) {
    console.error('Error rendering reports:', error);
  }
}

// --- PREMIUM (founding offer: $24 for 6 months) ---
export const PREMIUM_PRICE = '$24';
export const PREMIUM_MONTHS = 6;
export const FREE_TRANSACTION_LIMIT = 30;
// TODO(Leon): replace with your Gumroad product link, e.g. 'https://yourname.gumroad.com/l/finance-tracker'
export const PAYMENT_URL = 'https://lyonheart172.gumroad.com/l/cjciju';
const PREMIUM_UNTIL_KEY = 'financeTrackerPremiumUntil';
const USED_CODE_HASHES_KEY = 'financeTrackerUsedUnlockCodeHashes';
// SHA-256 hashes of unlock codes delivered to buyers after payment.
// The codes themselves are never stored in the app. Add a new hash here
// when a new cohort/renewal code is issued; each code can be activated
// only once per device, so re-entering it cannot stack extra months.
const UNLOCK_CODE_HASHES = [
  'e04fd4638e61c315d594c7bed887f5e04d2b9a842826f66d56c91e7afa803f82', // founding cohort
];

export function premiumUntil() {
  const raw = localStorage.getItem(PREMIUM_UNTIL_KEY);
  const until = raw ? new Date(raw) : null;
  return until && !Number.isNaN(until.getTime()) ? until : null;
}
export function isPremium() {
  const until = premiumUntil();
  return !!until && until.getTime() > Date.now();
}
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export async function activatePremium(code) {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return { ok: false, message: 'Enter your unlock code first.' };
  const hash = await sha256Hex(clean);
  if (!UNLOCK_CODE_HASHES.includes(hash)) {
    return { ok: false, message: 'That code is not valid. Check it and try again.' };
  }
  let used = [];
  try { used = JSON.parse(localStorage.getItem(USED_CODE_HASHES_KEY) || '[]'); } catch { used = []; }
  if (!Array.isArray(used)) used = [];
  if (used.includes(hash)) {
    const until = premiumUntil();
    return {
      ok: false,
      message: isPremium()
        ? `Premium is already active until ${until.toLocaleDateString()}. This code has already been activated on this device.`
        : 'This code has already been activated on this device. A new purchase gives you a new code.',
    };
  }
  const base = isPremium() ? premiumUntil() : new Date();
  const until = new Date(base);
  until.setMonth(until.getMonth() + PREMIUM_MONTHS);
  localStorage.setItem(PREMIUM_UNTIL_KEY, until.toISOString());
  localStorage.setItem(USED_CODE_HASHES_KEY, JSON.stringify([...used, hash]));
  return { ok: true, until };
}
export function showUpgrade(reason = '') {
  const modal = document.getElementById('upgrade-modal');
  const reasonEl = document.getElementById('upgrade-reason');
  if (reasonEl) reasonEl.textContent = reason;
  if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
}
function closeUpgrade() {
  const modal = document.getElementById('upgrade-modal');
  if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
}
function upgradeCardHtml(feature) {
  return `<div class="bg-slate-900 border border-emerald-500/40 p-6 rounded-2xl space-y-3 text-center">
    <p class="text-3xl">⭐</p>
    <h3 class="text-lg font-bold text-slate-100">${feature} is a Premium feature</h3>
    <p class="text-sm text-slate-400">Founding offer for the first 20 freelancers: <strong class="text-emerald-400">$24 for 6 months</strong> — unlimited transactions, Insights, Reports, and CSV export/import. Your data stays safe either way.</p>
    <button type="button" data-upgrade class="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold rounded-lg text-sm">Upgrade to Premium</button>
  </div>`;
}
export async function renderPremiumStatus() {
  const el = document.getElementById('premium-status');
  if (!el) return;
  const count = await db.transactions.count();
  if (isPremium()) {
    el.innerHTML = `⭐ <strong class="text-emerald-400">Premium active</strong> until ${premiumUntil().toLocaleDateString()}. Unlimited transactions, Insights, Reports and CSV export/import are unlocked.`;
  } else {
    const expired = premiumUntil();
    el.innerHTML = `${expired ? `Your Premium expired on ${expired.toLocaleDateString()}. ` : ''}You are on <strong>Regular</strong>: ${count} of ${FREE_TRANSACTION_LIMIT} free transactions used. Premium is <strong class="text-emerald-400">$24 for 6 months</strong> (founding offer, first 20 freelancers).`;
  }
  const buy = document.getElementById('buy-premium-btn');
  if (buy) {
    if (PAYMENT_URL) { buy.href = PAYMENT_URL; buy.classList.remove('opacity-50','pointer-events-none'); buy.textContent = 'Buy Premium — $24 for 6 months'; }
    else { buy.removeAttribute('href'); buy.classList.add('opacity-50','pointer-events-none'); buy.textContent = 'Buy Premium — $24 (payment link coming soon)'; }
  }
}
export function setupPremiumListeners() {
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-upgrade]')) showUpgrade();
    if (e.target.closest('#close-upgrade-btn') || e.target.id === 'upgrade-modal') closeUpgrade();
    if (e.target.closest('#upgrade-have-code')) {
      closeUpgrade();
      navigateToView('settings');
      setTimeout(() => document.getElementById('unlock-code-input')?.focus(), 50);
    }
  });
  const buyModal = document.getElementById('upgrade-buy-btn');
  if (buyModal) {
    if (PAYMENT_URL) { buyModal.href = PAYMENT_URL; buyModal.textContent = 'Buy Premium — $24 for 6 months'; }
    else { buyModal.removeAttribute('href'); buyModal.classList.add('opacity-50','pointer-events-none'); buyModal.textContent = 'Payment link coming soon'; }
  }
  const activateBtn = document.getElementById('activate-premium-btn');
  if (activateBtn) activateBtn.addEventListener('click', async () => {
    const input = document.getElementById('unlock-code-input');
    const msg = document.getElementById('premium-message');
    const result = await activatePremium(input?.value);
    if (msg) msg.textContent = result.ok ? `⭐ Premium activated until ${result.until.toLocaleDateString()}. Enjoy!` : result.message;
    if (result.ok) { if (input) input.value = ''; await renderPremiumStatus(); await renderCurrentView(); }
  });
}

const CURRENCY = '$';
let currentContext = 'business';
let activeView = 'dashboard';
let editingTransactionId = null;

export function formatMoney(amount) {
  return `${CURRENCY}${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

let donutChartInstance = null;
let lineChartInstance = null;

// --- 1. PAGE NAVIGATION ROUTER ---
export function navigateToView(viewName) {
  const validViews = ['dashboard', 'transactions', 'insights', 'reports', 'settings'];
  if (!validViews.includes(viewName)) viewName = 'dashboard';
  activeView = viewName;

  // Sync window hash seamlessly
  if (window.location.hash !== `#${viewName}`) {
    history.pushState(null, '', `#${viewName}`);
  }

  // Hide all sections, show active section
  document.querySelectorAll('.page-view').forEach(el => el.classList.add('hidden'));
  const targetView = document.getElementById(`view-${viewName}`);
  if (targetView) {
    targetView.classList.remove('hidden');
  }

  // Update header text
  const pageTitle = document.getElementById('page-title');
  if (pageTitle) {
    pageTitle.textContent = viewName.charAt(0).toUpperCase() + viewName.slice(1) + ' Overview';
  }

  // Highlight active link in sidebar & bottom nav
  document.querySelectorAll('.nav-link').forEach(link => {
    const isTarget = link.getAttribute('data-nav') === viewName;
    if (isTarget) {
      link.classList.add('bg-emerald-500/10', 'text-emerald-400', 'font-semibold');
      link.classList.remove('text-slate-400');
    } else {
      link.classList.remove('bg-emerald-500/10', 'text-emerald-400', 'font-semibold');
      link.classList.add('text-slate-400');
    }
  });

  // Render content for active view
  renderCurrentView();
}

// --- 2. CONTEXT SWITCHER (BUSINESS / PERSONAL) ---
export async function switchContext(context) {
  currentContext = context;
  const btnBusiness = document.getElementById('btn-business');
  const btnPersonal = document.getElementById('btn-personal');

  if (context === 'business') {
    if (btnBusiness) btnBusiness.className = 'px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-medium';
    if (btnPersonal) btnPersonal.className = 'px-3 py-1.5 rounded-lg text-slate-400 hover:text-white';
  } else {
    if (btnBusiness) btnBusiness.className = 'px-3 py-1.5 rounded-lg text-slate-400 hover:text-white';
    if (btnPersonal) btnPersonal.className = 'px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-medium';
  }

  await renderCurrentView();
}

// --- 3. VIEW DISPATCHER ---
export async function renderCurrentView() {
  if (activeView === 'dashboard') {
    await renderDashboard();
  } else if (activeView === 'transactions') {
    await renderTransactionsPage();
  } else if (activeView === 'insights') {
    await renderInsightsView();
  } else if (activeView === 'reports') {
    await renderReportsView();
  } else if (activeView === 'settings') {
    await renderPremiumStatus();
  }
}

// --- 4. DASHBOARD & CHARTS ---
export async function renderDashboard() {
  const summary = await getFinancialSummary(currentContext);

  const elIncome = document.getElementById('stat-income');
  const elExpenses = document.getElementById('stat-expenses');
  const elNet = document.getElementById('stat-net');

  if (elIncome) elIncome.textContent = formatMoney(summary.income);
  if (elExpenses) elExpenses.textContent = formatMoney(summary.expenses);
  if (elNet) elNet.textContent = formatMoney(summary.net);

  const transactions = await getTransactionsByContext(currentContext);
  renderTransactionsList('transactions-list', transactions);
  renderCharts(transactions);
}

function renderCharts(transactions) {
  const categoryMap = {};
  transactions
    .filter(t => t.type === 'expense')
    .forEach(t => {
      const cat = t.category || 'Other';
      categoryMap[cat] = (categoryMap[cat] || 0) + Number(t.amount);
    });

  const donutLabels = Object.keys(categoryMap);
  const donutData = Object.values(categoryMap);

  const donutEl = document.getElementById('chart-donut');
  if (donutEl) {
    if (donutChartInstance) donutChartInstance.destroy();
    donutChartInstance = new Chart(donutEl, {
      type: 'doughnut',
      data: {
        labels: donutLabels.length ? donutLabels : ['No Expenses'],
        datasets: [{
          data: donutData.length ? donutData : [1],
          backgroundColor: ['#10b981', '#f43f5e', '#0ea5e9', '#8b5cf6', '#f59e0b', '#64748b'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: '#94a3b8', font: { size: 11 } } }
        }
      }
    });
  }

  const lineEl = document.getElementById('chart-line');
  if (lineEl) {
    if (lineChartInstance) lineChartInstance.destroy();

    const spendingByDate = {};
    transactions
      .filter(t => t.type === 'expense')
      .forEach(t => {
        const day = String(t.date || '').slice(0, 10) || 'Unknown';
        spendingByDate[day] = (spendingByDate[day] || 0) + Number(t.amount);
      });
    const sortedDays = Object.keys(spendingByDate).sort();
    const lineLabels = sortedDays;
    const lineData = sortedDays.map(day => spendingByDate[day]);

    lineChartInstance = new Chart(lineEl, {
      type: 'line',
      data: {
        labels: lineLabels.length ? lineLabels : ['No Data'],
        datasets: [{
          label: 'Spending ($)',
          data: lineData.length ? lineData : [0],
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          fill: true,
          tension: 0.3
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: { ticks: { color: '#64748b' }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { color: '#64748b' }, grid: { color: '#1e293b' } }
        }
      }
    });
  }
}

// --- 5. RENDER TRANSACTIONS & SUB-PAGES ---
export function renderTransactionsList(containerId, transactions) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (!transactions || transactions.length === 0) {
    container.innerHTML = '<p class="text-slate-400 text-sm">No transactions found.</p>';
    return;
  }

  container.innerHTML = transactions.map(item => `
    <div class="flex items-center justify-between gap-3 p-3 bg-slate-800/50 rounded-xl border border-slate-800">
      <div class="min-w-0">
        <p class="font-semibold text-sm text-slate-100 truncate">${escapeHtml(item.title)}</p>
        <p class="text-xs text-slate-400">${escapeHtml(item.category || 'General')} • ${escapeHtml(String(item.date || 'Today').slice(0, 10))}</p>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <span class="font-bold text-sm ${item.type === 'income' ? 'text-emerald-400' : 'text-rose-400'}">
          ${item.type === 'income' ? '+' : '-'} ${formatMoney(item.amount)}
        </span>
        <button type="button" data-action="edit" data-id="${item.id}" class="px-2 py-1 text-xs rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100">Edit</button>
        <button type="button" data-action="delete" data-id="${item.id}" class="px-2 py-1 text-xs rounded-lg bg-rose-600/20 hover:bg-rose-600/40 text-rose-300">Delete</button>
      </div>
    </div>
  `).join('');
}

export async function renderTransactionsPage() {
  const transactions = await getTransactionsByContext(currentContext);
  renderTransactionsList('tx-list', transactions);
}

export async function renderInsightsPage() {
  const summary = await getFinancialSummary(currentContext);
  const el = document.getElementById('insight-summary');
  if (el) {
    el.textContent = `For the active (${currentContext}) context, your total savings rate is ${summary.income ? Math.round((summary.net / summary.income) * 100) : 0}%.`;
  }
}

export async function renderReportsPage() {
  const summary = await getFinancialSummary(currentContext);
  const el = document.getElementById('report-summary');
  if (el) {
    el.textContent = `Total Income: ${CURRENCY} ${summary.income} | Total Expenses: ${CURRENCY} ${summary.expenses}`;
  }
}
// --- CSV EXPORT & IMPORT ---
export async function exportToCSV() {
  if (!isPremium()) { showUpgrade('CSV export is a Premium feature.'); return; }
  const transactions = await db.transactions.toArray();
  
  if (transactions.length === 0) {
    alert('No transactions to export!');
    return;
  }

  const headers = ['Title', 'Amount', 'Type', 'Category', 'Context', 'Date'];
  const csvRows = [headers.join(',')];

  transactions.forEach(tx => {
    const row = [
      `"${tx.title.replace(/"/g, '""')}"`,
      tx.amount,
      tx.type,
      tx.category,
      tx.context,
      tx.date
    ];
    csvRows.push(row.join(','));
  });

  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `finance_tracker_backup_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importFromCSV(file) {
  if (!isPremium()) { showUpgrade('CSV import is a Premium feature.'); return; }
  const reader = new FileReader();
  
  reader.onload = async (e) => {
    const text = e.target.result;
    const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    
    if (lines.length <= 1) {
      alert('CSV file appears to be empty.');
      return;
    }

    let importedCount = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map(col => col.replace(/^"|"$/g, '').trim());
      
      const amount = parseFloat(cols[1]);
      if (cols.length >= 6 && Number.isFinite(amount) && amount > 0
          && ['income', 'expense'].includes(cols[2])
          && ['business', 'personal'].includes(cols[4])) {
        await addTransaction({
          title: cols[0],
          amount,
          type: cols[2],
          category: cols[3],
          context: cols[4],
          date: cols[5]
        });
        importedCount++;
      }
    }

    alert(`Successfully imported ${importedCount} transactions!`);
    await renderCurrentView();
  };

  reader.readAsText(file);
}

// --- 6. EVENT LISTENERS SETUP ---
export function setupEventListeners() {
  // Sidebar + mobile bottom navigation
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      navigateToView(link.getAttribute('data-nav'));
    });
  });

  // Edit / delete buttons in any transaction list (event delegation)
  document.addEventListener('click', async (e) => {
    const button = e.target.closest('[data-action][data-id]');
    if (!button) return;
    const id = Number(button.getAttribute('data-id'));
    if (!id) return;

    if (button.getAttribute('data-action') === 'delete') {
      if (confirm('Delete this transaction?')) {
        await db.transactions.delete(id);
        await renderCurrentView();
      }
    } else if (button.getAttribute('data-action') === 'edit') {
      const tx = await db.transactions.get(id);
      if (tx) openTransactionModal(tx);
    }
  });

  const btnBusiness = document.getElementById('btn-business');
  const btnPersonal = document.getElementById('btn-personal');

  const modal = document.getElementById('add-modal');
  const openBtns = document.querySelectorAll('a[href="#add"]');
  const closeBtn = document.getElementById('close-modal-btn');
  const form = document.getElementById('transaction-form');
  const clearDbBtn = document.getElementById('btn-clear-db');

  // CSV Export & Import Listeners
  const exportBtn = document.getElementById('export-csv-btn');
  const importInput = document.getElementById('import-csv-input');

  if (exportBtn) {
    exportBtn.addEventListener('click', exportToCSV);
  }

  if (importInput) {
    importInput.addEventListener('change', (e) => {
      if (e.target.files.length > 0) {
        importFromCSV(e.target.files[0]);
      }
    });
  }

  if (btnBusiness && btnPersonal) {
    btnBusiness.addEventListener('click', () => switchContext('business'));
    btnPersonal.addEventListener('click', () => switchContext('personal'));
  }

  // Modal Controls
  openBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
      }
    });
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }
    });
  }

  // Form Submission
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = document.getElementById('tx-title')?.value;
      const amount = parseFloat(document.getElementById('tx-amount')?.value);
      const type = document.getElementById('tx-type')?.value;
      const category = document.getElementById('tx-category')?.value;

      if (title && !isNaN(amount)) {
        await addTransaction({
          title,
          amount,
          type,
          category,
          context: currentContext,
          date: new Date().toLocaleDateString()
        });
        form.reset();
        if (modal) {
          modal.classList.add('hidden');
          modal.classList.remove('flex');
        }
        await renderCurrentView();
      }
    });
  }

  // Clear Database Button
  if (clearDbBtn) {
    clearDbBtn.addEventListener('click', async () => {
      if (confirm('Clear all transactions and start fresh? Export a CSV first if you want a backup.')) {
        localStorage.setItem('financeTrackerSeeded', '1');
        await db.transactions.clear();
        await renderCurrentView();
        alert('All transactions cleared!');
      }
    });
  }

  // Handle URL navigation / back button
  const routeFromHash = () => {
    const hash = window.location.hash.replace('#', '') || 'dashboard';
    navigateToView(hash);
  };
  window.addEventListener('popstate', routeFromHash);
  window.addEventListener('hashchange', routeFromHash);
  if (window.location.hash) routeFromHash();
}
export function openTransactionModal(tx = null) {
  const modal = document.getElementById('transaction-modal');
  const form = document.getElementById('add-transaction-form');
  const dateInput = document.getElementById('tx-date');
  const modalTitle = document.getElementById('modal-title');
  const submitBtn = document.getElementById('tx-submit-btn');
  if (!modal || !form) return;

  form.reset();
  editingTransactionId = tx ? tx.id : null;

  document.getElementById('tx-title').value = tx ? tx.title : '';
  const preset = document.getElementById('tx-title-preset');
  if (preset) {
    const match = [...preset.options].some(o => o.value === (tx ? tx.title : ''));
    preset.value = tx && match ? tx.title : '';
  }
  document.getElementById('tx-amount').value = tx ? tx.amount : '';
  document.getElementById('tx-type').value = tx ? tx.type : 'expense';
  document.getElementById('tx-category').value = tx ? tx.category : 'Food';
  // Default to the ledger the user is currently viewing
  document.getElementById('tx-context').value = tx ? tx.context : currentContext;
  if (dateInput) {
    dateInput.value = tx
      ? String(tx.date || '').slice(0, 10)
      : new Date().toISOString().split('T')[0];
  }
  if (modalTitle) modalTitle.textContent = tx ? 'Edit Transaction' : 'Add New Transaction';
  if (submitBtn) submitBtn.textContent = tx ? 'Save Changes' : 'Save Transaction';

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeTransactionModal() {
  const modal = document.getElementById('transaction-modal');
  editingTransactionId = null;
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

export function setupModalListeners(onTransactionAdded) {
  const modal = document.getElementById('transaction-modal');
  const openBtn = document.getElementById('open-modal-btn');
  const closeBtn = document.getElementById('close-modal-btn');
  const form = document.getElementById('add-transaction-form');
  const dateInput = document.getElementById('tx-date');

  // Set default date picker to today
  if (dateInput) {
    dateInput.value = new Date().toISOString().split('T')[0];
  }

  // Choosing a common description fills the title field
  const presetSelect = document.getElementById('tx-title-preset');
  if (presetSelect) {
    presetSelect.addEventListener('change', () => {
      if (presetSelect.value) {
        document.getElementById('tx-title').value = presetSelect.value;
      }
    });
  }

  // Open modal
  if (openBtn && modal) {
    openBtn.addEventListener('click', () => openTransactionModal());
  }

  // Close with Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeTransactionModal();
  });

  // Close modal with 'X' button
  if (closeBtn && modal) {
    closeBtn.addEventListener('click', closeTransactionModal);
  }

  // Close modal when clicking background overlay
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeTransactionModal();
    });
  }

  // Handle Form Submission
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const transaction = {
        title: document.getElementById('tx-title').value.trim(),
        amount: parseFloat(document.getElementById('tx-amount').value),
        type: document.getElementById('tx-type').value,
        category: document.getElementById('tx-category').value,
        context: document.getElementById('tx-context').value,
        date: document.getElementById('tx-date').value
      };

      if (!transaction.title) {
        alert('Please add a description.');
        return;
      }
      if (!Number.isFinite(transaction.amount) || transaction.amount <= 0) {
        alert('Amount must be greater than zero.');
        return;
      }

      if (!editingTransactionId && !isPremium() && (await db.transactions.count()) >= FREE_TRANSACTION_LIMIT) {
        closeTransactionModal();
        showUpgrade(`You've reached the Regular limit of ${FREE_TRANSACTION_LIMIT} transactions. Your data is safe — Premium removes the limit.`);
        return;
      }
      // Save to Dexie IndexedDB (update when editing, otherwise add)
      if (editingTransactionId) {
        await db.transactions.update(editingTransactionId, transaction);
      } else {
        await addTransaction(transaction);
      }

      // Reset form & hide modal
      form.reset();
      if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
      closeTransactionModal();

      // Refresh dashboard live
      if (onTransactionAdded) {
        onTransactionAdded();
      }
    });
  }
}
export function setupImportExportListeners() {
  const exportBtn = document.getElementById('export-csv-btn');
  const importBtn = document.getElementById('import-csv-btn');
  const fileInput = document.getElementById('csv-file-input');

  if (exportBtn) {
    exportBtn.addEventListener('click', exportToCSV);
  }

  if (importBtn && fileInput) {
    importBtn.addEventListener('click', () => {
      fileInput.click();
    });

    fileInput.addEventListener('change', (event) => {
      const file = event.target.files[0];
      if (file) {
        importFromCSV(file);
        fileInput.value = ''; // Reset file input so the same file can be chosen again
      }
    });
  }
}