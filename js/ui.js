import Chart from 'chart.js/auto';
import { db, addTransaction, getFinancialSummary, getTransactionsByContext } from './db.js';
import { t, setLanguage, getLanguage, formatDate, categoryLabel, typeLabel } from './i18n.js';

// 1. Render Insights Overview
export async function renderInsightsView() {
  const container = document.getElementById('insights-container');
  if (!container) return;
  if (!isPremium()) { container.innerHTML = upgradeCardHtml(t('nav_insights')); return; }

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
          <h3 class="text-slate-400 text-sm font-medium">${t('total_income').replace('💚 ','')}</h3>
          <p class="text-2xl font-bold text-emerald-400">+${totalIncome.toFixed(2)}</p>
        </div>
        <div class="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow">
          <h3 class="text-slate-400 text-sm font-medium">${t('total_expenses').replace('🔻 ','')}</h3>
          <p class="text-2xl font-bold text-rose-400">-${totalExpense.toFixed(2)}</p>
        </div>
        <div class="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow">
          <h3 class="text-slate-400 text-sm font-medium">${t('net_balance')}</h3>
          <p class="text-2xl font-bold ${netBalance >= 0 ? 'text-sky-400' : 'text-rose-400'}">${netBalance.toFixed(2)}</p>
        </div>
      </div>
      
      <div class="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow">
        <h3 class="text-lg font-semibold mb-4">${t('spending_by_category')}</h3>
        <ul class="divide-y divide-slate-800">
          ${Object.keys(categoryBreakdown).length === 0 ? `<p class="text-slate-400">${t('no_data')}</p>` : ''}
          ${Object.entries(categoryBreakdown).map(([category, amount]) => `
            <li class="py-2 flex justify-between items-center">
              <span class="font-medium text-slate-200">${escapeHtml(categoryLabel(category))}</span>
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
  if (!isPremium()) { container.innerHTML = upgradeCardHtml(t('nav_reports')); return; }

  try {
    const transactions = await db.transactions.orderBy('date').reverse().toArray();

    container.innerHTML = `
      <div class="bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow">
        <h3 class="text-lg font-semibold mb-4">${t('report_summary')}</h3>
        <p class="text-sm text-slate-400 mb-4">${t('showing_records', { count: transactions.length })}</p>
        
        <div class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-800">
            <thead>
              <tr>
                <th class="px-4 py-2 text-start text-xs font-medium text-slate-400 uppercase">${t('col_date')}</th>
                <th class="px-4 py-2 text-start text-xs font-medium text-slate-400 uppercase">${t('col_title')}</th>
                <th class="px-4 py-2 text-start text-xs font-medium text-slate-400 uppercase">${t('col_category')}</th>
                <th class="px-4 py-2 text-start text-xs font-medium text-slate-400 uppercase">${t('col_type')}</th>
                <th class="px-4 py-2 text-end text-xs font-medium text-slate-400 uppercase">${t('col_amount')}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800">
              ${transactions.length === 0 ? `<tr><td colspan="5" class="px-4 py-4 text-center text-slate-400">${t('no_transactions')}</td></tr>` : ''}
              ${transactions.map(tx => `
                <tr>
                  <td class="px-4 py-2 text-sm text-slate-300">${formatDate(tx.date)}</td>
                  <td class="px-4 py-2 text-sm font-medium text-slate-100">${escapeHtml(titleLabel(tx.title))}</td>
                  <td class="px-4 py-2 text-sm text-slate-300">${escapeHtml(categoryLabel(tx.category))}</td>
                  <td class="px-4 py-2 text-sm">
                    <span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${tx.type === 'income' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}">
                      ${escapeHtml(typeLabel(tx.type))}
                    </span>
                  </td>
                  <td class="px-4 py-2 text-sm text-end font-semibold ${tx.type === 'income' ? 'text-emerald-400' : 'text-slate-100'}">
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
  if (!clean) return { ok: false, message: t('enter_code') };
  const hash = await sha256Hex(clean);
  if (!UNLOCK_CODE_HASHES.includes(hash)) {
    return { ok: false, message: t('invalid_code') };
  }
  let used = [];
  try { used = JSON.parse(localStorage.getItem(USED_CODE_HASHES_KEY) || '[]'); } catch { used = []; }
  if (!Array.isArray(used)) used = [];
  if (used.includes(hash)) {
    const until = premiumUntil();
    return {
      ok: false,
      message: isPremium()
        ? t('already_active', { date: formatDate(until) })
        : t('already_activated'),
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
    <h3 class="text-lg font-bold text-slate-100">${t('premium_feature', { feature })}</h3>
    <p class="text-sm text-slate-400">${t('upgrade_card_text')}</p>
    <button type="button" data-upgrade class="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-semibold rounded-lg text-sm">${t('upgrade_title')}</button>
  </div>`;
}
export async function renderPremiumStatus() {
  const el = document.getElementById('premium-status');
  if (!el) return;
  const count = await db.transactions.count();
  if (isPremium()) {
    el.innerHTML = t('premium_active_until', { date: formatDate(premiumUntil()) });
  } else {
    const expired = premiumUntil();
    el.innerHTML = `${expired ? t('premium_expired', { date: formatDate(expired) }) : ''}${t('regular_status', { count, limit: FREE_TRANSACTION_LIMIT })}`;
  }
  const buy = document.getElementById('buy-premium-btn');
  if (buy) {
    if (PAYMENT_URL) { buy.href = PAYMENT_URL; buy.classList.remove('opacity-50','pointer-events-none'); buy.textContent = t('buy_premium'); }
    else { buy.removeAttribute('href'); buy.classList.add('opacity-50','pointer-events-none'); buy.textContent = t('buy_coming_soon'); }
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
    if (PAYMENT_URL) { buyModal.href = PAYMENT_URL; buyModal.textContent = t('buy_premium'); }
    else { buyModal.removeAttribute('href'); buyModal.classList.add('opacity-50','pointer-events-none'); buyModal.textContent = t('payment_coming_soon'); }
  }
  const activateBtn = document.getElementById('activate-premium-btn');
  if (activateBtn) activateBtn.addEventListener('click', async () => {
    const input = document.getElementById('unlock-code-input');
    const msg = document.getElementById('premium-message');
    const result = await activatePremium(input?.value);
    if (msg) msg.textContent = result.ok ? t('premium_activated', { date: formatDate(result.until) }) : result.message;
    if (result.ok) { if (input) input.value = ''; await renderPremiumStatus(); if(window.__renderProfile) window.__renderProfile(); await renderCurrentView(); }
  });
}

export function setupLanguageListener() {
  const picker = document.getElementById('language-select');
  if (!picker) return;
  picker.value = getLanguage();
  picker.addEventListener('change', async () => {
    setLanguage(picker.value);
    // Refresh dynamic text that data-i18n alone cannot update
    const pageTitle = document.getElementById('page-title');
    if (pageTitle) pageTitle.textContent = t(`title_${activeView}`);
    const buyModal = document.getElementById('upgrade-buy-btn');
    if (buyModal) buyModal.textContent = PAYMENT_URL ? t('buy_premium') : t('payment_coming_soon');
    const modalTitle = document.getElementById('modal-title');
    if (modalTitle) modalTitle.textContent = editingTransactionId ? t('edit_transaction') : t('add_new_transaction');
    const submitBtn = document.getElementById('tx-submit-btn');
    if (submitBtn) submitBtn.textContent = editingTransactionId ? t('save_changes') : t('save_transaction');
    await renderCurrentView();
    if (activeView === 'settings') await renderPremiumStatus();
  });
}

export function setupInstallListener() {
  const card = document.getElementById('install-card');
  const btn = document.getElementById('install-btn');
  const help = document.getElementById('install-help');
  if (!card || !btn) return;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (standalone) { card.classList.add('hidden'); return; }
  let deferred = window.__installPrompt || null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; window.__installPrompt = e; });
  window.addEventListener('appinstalled', () => {
    btn.classList.add('hidden');
    if (help) { help.textContent = t('install_done'); help.classList.remove('hidden'); }
  });
  btn.addEventListener('click', async () => {
    if (deferred) {
      deferred.prompt();
      const choice = await deferred.userChoice.catch(() => null);
      if (choice && choice.outcome === 'accepted') deferred = null;
    } else if (help) {
      help.textContent = t('install_help');
      help.classList.remove('hidden');
      help.style.outline = '2px solid #10b981';
      help.style.borderRadius = '8px';
      help.style.padding = '8px';
      help.scrollIntoView({behavior:'smooth', block:'center'});
      btn.textContent = '👇 ' + t('install_btn');
      setTimeout(()=>{ btn.textContent = t('install_btn'); }, 2500);
    }
  });
}

export function setupSampleBanner() {
  const banner = document.getElementById('sample-banner');
  if (!banner) return;
  const isSample = localStorage.getItem('financeTrackerSample') === '1';
  const dismissed = sessionStorage.getItem('financeTrackerSampleDismissed') === '1';
  if (!isSample || dismissed) { banner.classList.add('hidden'); return; }
  banner.classList.remove('hidden');
  const startBtn = document.getElementById('sample-start-btn');
  const keepBtn = document.getElementById('sample-keep-btn');
  if (startBtn && !startBtn.dataset.wired) {
    startBtn.dataset.wired = '1';
    startBtn.addEventListener('click', async () => {
      localStorage.removeItem('financeTrackerSample');
      localStorage.setItem('financeTrackerSeeded', '1');
      await db.transactions.clear();
      banner.classList.add('hidden');
      await renderCurrentView();
    });
  }
  if (keepBtn && !keepBtn.dataset.wired) {
    keepBtn.dataset.wired = '1';
    keepBtn.addEventListener('click', () => {
      sessionStorage.setItem('financeTrackerSampleDismissed', '1');
      banner.classList.add('hidden');
    });
  }
}

const CURRENCIES = { USD:'$', KES:'KSh ', AED:'AED ', EUR:'€', GBP:'£', INR:'₹', NGN:'₦', ZAR:'R', PHP:'₱', IDR:'Rp ', BDT:'৳', PKR:'Rs ', CNY:'¥', JPY:'¥', RUB:'₽' };
function getCurrencySymbol(){ return CURRENCIES[localStorage.getItem('financeTrackerCurrency')||'USD'] || '$'; }
let currentContext = 'business';
let activeView = 'dashboard';
let editingTransactionId = null;

export function formatMoney(amount) {
  return `${getCurrencySymbol()}${Number(amount || 0).toLocaleString('en-US', {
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
    pageTitle.textContent = t(`title_${viewName}`);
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
    if (btnPersonal) btnPersonal.className = 'px-3 py-1.5 rounded-lg bg-violet-500 text-white font-medium';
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

  const bizSummary = await getFinancialSummary('business');
  const perSummary = await getFinancialSummary('personal');
  const pb=document.getElementById('pocket-business-balance'); if(pb) pb.textContent=formatMoney(bizSummary.net);
  const pp=document.getElementById('pocket-personal-balance'); if(pp) pp.textContent=formatMoney(perSummary.net);
  const transactions = await getTransactionsByContext(currentContext);
  renderTransactionsList('transactions-list', transactions);
  renderCharts(transactions);
  renderMoneyTips(transactions, summary);
}

function renderMoneyTips(transactions, summary){
  const el=document.getElementById('money-tips-list'); if(!el) return;
  const tips=[];
  const expenses=transactions.filter(x=>x.type==='expense');
  if(!transactions.length){ tips.push(t('tip_add_first')); }
  else {
    if(summary.net>0) tips.push(t('tip_net_positive',{amount:formatMoney(summary.net)}));
    else if(summary.net<0) tips.push(t('tip_net_negative',{amount:formatMoney(Math.abs(summary.net))}));
    if(summary.income>0 && summary.expenses>0){
      const pct=Math.round(summary.expenses/summary.income*100);
      tips.push(pct>=90 ? t('tip_spending_high',{pct}) : t('tip_spending_ok',{pct}));
    }
    if(expenses.length){
      const byCat={}; expenses.forEach(x=>{const c=x.category||'Other'; byCat[c]=(byCat[c]||0)+Number(x.amount);});
      const top=Object.entries(byCat).sort((a,b)=>b[1]-a[1])[0];
      const pct=Math.round(top[1]/(summary.expenses||1)*100);
      tips.push(t('tip_top_category',{cat:categoryLabel(top[0]),pct,amount:formatMoney(top[1])}));
      const biggest=[...expenses].sort((a,b)=>Number(b.amount)-Number(a.amount))[0];
      tips.push(t('tip_biggest',{title:titleLabel(biggest.title),amount:formatMoney(biggest.amount)}));
    }
  }
  el.innerHTML=tips.map(x=>`<li>• ${x}</li>`).join('');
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
    const donutTotal = donutData.reduce((a,b)=>a+b,0);
    const centerText = {
      id: 'centerText',
      afterDraw(chart){
        const {ctx, chartArea} = chart;
        const x = (chartArea.left + chartArea.right) / 2;
        const y = (chartArea.top + chartArea.bottom) / 2;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = document.documentElement.classList.contains('light') ? '#0f172a' : '#f1f5f9';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText(formatMoney(donutTotal), x, y);
        ctx.font = '11px sans-serif';
        ctx.fillStyle = document.documentElement.classList.contains('light') ? '#64748b' : '#94a3b8';
        ctx.fillText(t('total_expenses').replace(/^[^\p{L}]+/u,''), x, y + 18);
        ctx.restore();
      }
    };
    donutChartInstance = new Chart(donutEl, {
      type: 'doughnut',
      plugins: [centerText],
      data: {
        labels: donutLabels.length ? donutLabels.map((c,i)=>{ const total=donutData.reduce((a,b)=>a+b,0)||1; return `${categoryLabel(c)} — ${formatMoney(donutData[i])} (${Math.round(donutData[i]/total*100)}%)`; }) : [t('no_expenses')],
        datasets: [{
          data: donutData.length ? donutData : [1],
          backgroundColor: ['#10b981', '#f43f5e', '#0ea5e9', '#8b5cf6', '#f59e0b', '#64748b'],
          borderWidth: 2, borderColor: '#0f172a', hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { position: 'bottom', labels: { color: document.documentElement.classList.contains('light') ? '#334155' : '#cbd5e1', font: { size: 11 }, padding: 12, usePointStyle: true } },
          tooltip: { callbacks: { label: (ctx)=>` ${ctx.label}` } }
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
        labels: lineLabels.length ? lineLabels : [t('no_data_chart')],
        datasets: [{
          label: t('spending_label'),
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
    container.innerHTML = `<p class="text-slate-400 text-sm">${t('no_transactions')}</p>`;
    return;
  }

  container.innerHTML = transactions.map(item => `
    <div class="flex items-center justify-between gap-3 p-4 bg-slate-800/50 rounded-2xl border border-slate-800">
      <div class="min-w-0">
        <p class="font-semibold text-sm text-slate-100 truncate">${escapeHtml(titleLabel(item.title))}</p>
        <p class="text-xs text-slate-400">${escapeHtml(item.category ? categoryLabel(item.category) : t('general'))} • ${escapeHtml(item.date ? String(item.date).slice(0, 10) : t('today'))}</p>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <span class="font-bold text-sm ${item.type === 'income' ? 'text-emerald-400' : 'text-rose-400'}">
          ${item.type === 'income' ? '+' : '-'} ${formatMoney(item.amount)}
        </span>
        <button type="button" data-action="edit" data-id="${item.id}" class="px-2 py-1 text-xs rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100">${t('edit')}</button>
        <button type="button" data-action="delete" data-id="${item.id}" class="px-2 py-1 text-xs rounded-lg bg-rose-600/20 hover:bg-rose-600/40 text-rose-300">${t('delete')}</button>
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
    el.textContent = t('savings_rate', { context: t(currentContext), rate: summary.income ? Math.round((summary.net / summary.income) * 100) : 0 });
  }
}

export async function renderReportsPage() {
  const summary = await getFinancialSummary(currentContext);
  const el = document.getElementById('report-summary');
  if (el) {
    el.textContent = t('report_totals', { income: summary.income, expenses: summary.expenses });
  }
}
// --- CSV EXPORT & IMPORT ---
export async function exportToCSV() {
  if (!isPremium()) { showUpgrade(t('csv_export_premium')); return; }
  const transactions = await db.transactions.toArray();
  
  if (transactions.length === 0) {
    alert(t('no_tx_export'));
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
  if (!isPremium()) { showUpgrade(t('csv_import_premium')); return; }
  const reader = new FileReader();
  
  reader.onload = async (e) => {
    const text = e.target.result;
    const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    
    if (lines.length <= 1) {
      alert(t('csv_empty'));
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

    alert(t('imported', { count: importedCount }));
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
      if (confirm(t('delete_confirm'))) {
        const doomed = await db.transactions.get(id);
        await db.transactions.delete(id);
        try{ const { cloudDeleteTransaction } = await import('./auth.js'); await cloudDeleteTransaction(doomed); }catch(e){}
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
      if (confirm(t('clear_confirm'))) {
        localStorage.setItem('financeTrackerSeeded', '1');
        localStorage.removeItem('financeTrackerSample');
        await db.transactions.clear();
        await renderCurrentView();
        alert(t('cleared'));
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
  if (modalTitle) modalTitle.textContent = tx ? t('edit_transaction') : t('add_new_transaction');
  if (submitBtn) submitBtn.textContent = tx ? t('save_changes') : t('save_transaction');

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
        document.getElementById('tx-title').value = presetSelect.selectedOptions[0]?.textContent.trim() || presetSelect.value;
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
        alert(t('please_description'));
        return;
      }
      if (!Number.isFinite(transaction.amount) || transaction.amount <= 0) {
        alert(t('amount_positive'));
        return;
      }

      if (!editingTransactionId && !isPremium() && (await db.transactions.count()) >= FREE_TRANSACTION_LIMIT) {
        closeTransactionModal();
        showUpgrade(t('limit_reached', { limit: FREE_TRANSACTION_LIMIT }));
        return;
      }
      // Save to Dexie IndexedDB (update when editing, otherwise add)
      if (editingTransactionId) {
        await db.transactions.update(editingTransactionId, transaction);
        try{ const { cloudUpdateTransaction } = await import('./auth.js'); await cloudUpdateTransaction(transaction, editingTransactionId); }catch(e){}
      } else {
        const localId = await addTransaction(transaction);
        try{ const { cloudSaveTransaction } = await import('./auth.js'); await cloudSaveTransaction(transaction, localId); }catch(e){}
      }

      // Reset form & hide modal
      form.reset();
      if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
      closeTransactionModal();

      // Show the ledger the transaction was saved to, so totals visibly move
      if (transaction.context && transaction.context !== currentContext) {
        await switchContext(transaction.context);
      } else if (onTransactionAdded) {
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

export function setupCurrencyListener(onChange){
  const sel=document.getElementById('currency-select');
  if(!sel) return;
  sel.value=localStorage.getItem('financeTrackerCurrency')||'USD'; const txc=document.getElementById('tx-currency'); if(txc) txc.value=sel.value;
  sel.addEventListener('change',()=>{ localStorage.setItem('financeTrackerCurrency',sel.value); const txc=document.getElementById('tx-currency'); if(txc) txc.value=sel.value; if(onChange) onChange(); });
}

export function setupTxCurrencyListener(onChange){
  const txc=document.getElementById('tx-currency');
  if(!txc) return;
  txc.value=localStorage.getItem('financeTrackerCurrency')||'USD';
  txc.addEventListener('change',()=>{ localStorage.setItem('financeTrackerCurrency',txc.value); const sel=document.getElementById('currency-select'); if(sel) sel.value=txc.value; if(onChange) onChange(); });
}


export function setupShareListener(){
  const btn=document.getElementById('share-btn');
  if(!btn) return;
  btn.addEventListener('click', async ()=>{
    const data={ title:'Finance Tracker', text:t('share_text'), url:'https://finance-tracker-xi-rose.vercel.app/' };
    try{
      if(navigator.share){ await navigator.share(data); }
      else{ await navigator.clipboard.writeText(data.text+' '+data.url); btn.textContent=t('share_copied'); setTimeout(()=>{btn.textContent=t('share_btn');},2000); }
    }catch(e){ /* user cancelled */ }
  });
}


export function setupThemeListener(){
  const saved=localStorage.getItem('financeTrackerTheme');
  if(saved==='light') document.documentElement.classList.add('light');
  const btn=document.getElementById('theme-btn');
  if(btn) btn.addEventListener('click',()=>{
    const light=document.documentElement.classList.toggle('light');
    localStorage.setItem('financeTrackerTheme', light?'light':'dark'); if(window.__renderCurrentView) window.__renderCurrentView();
  });
  const pb=document.getElementById('pocket-business');
  const pp=document.getElementById('pocket-personal');
  if(pb) pb.addEventListener('click',()=>switchContext('business'));
  if(pp) pp.addEventListener('click',()=>switchContext('personal'));
}

export function setupProfileListener(){
  const avatar=document.getElementById('profile-avatar');
  const nameEl=document.getElementById('profile-display-name');
  const bizEl=document.getElementById('profile-display-business');
  const form=document.getElementById('profile-form');
  const nameInput=document.getElementById('profile-name');
  const bizInput=document.getElementById('profile-business');
  if(!avatar||!form) return;
  const render=()=>{
    let p={}; try{p=JSON.parse(localStorage.getItem('financeTrackerProfile')||'{}')}catch(e){}
    if(p.name){ const shown=transliterateName(p.name); avatar.textContent=shown.trim().charAt(0).toUpperCase(); nameEl.textContent=shown; nameEl.removeAttribute('data-i18n'); }
    else { avatar.textContent='👤'; nameEl.setAttribute('data-i18n','my_profile'); nameEl.textContent=t('my_profile'); }
    bizEl.textContent=p.business||'';
    nameInput.value=p.name||''; bizInput.value=p.business||'';
  };
  render(); window.__renderProfile=render;
  document.getElementById('profile-edit-btn')?.addEventListener('click',()=>form.classList.toggle('hidden'));
  document.getElementById('profile-save-btn')?.addEventListener('click',()=>{
    const p={name:nameInput.value.trim(),business:bizInput.value.trim()};
    localStorage.setItem('financeTrackerProfile',JSON.stringify(p));
    form.classList.add('hidden'); render();
  });
}

const KNOWN_TITLES={'Client Payment':'preset_client_payment','Client Project Payment':'preset_client_payment','Supermarket Groceries':'preset_groceries','Supermarket Grocery Shopping':'preset_groceries','Office Rent & Supplies':'preset_office_rent','Monthly Salary':'preset_salary','Electricity & Utilities':'preset_utilities','Freelance Services':'preset_freelance','Transport':'preset_transport','Phone & Internet':'preset_phone'};
function titleLabel(title){ const k=KNOWN_TITLES[title]; return k ? t(k) : title; }

const NAME_SCRIPTS={leon:{ar:'ليون',ur:'لیون',hi:'लियोन',bn:'লিয়ন',zh:'里昂',ja:'レオン',ru:'Леон'}};
function transliterateName(name){ const m=NAME_SCRIPTS[name.trim().toLowerCase()]; return (m && m[getLanguage()]) || name; }
