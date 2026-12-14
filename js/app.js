import '../src/styles.css';
import { db, addTransaction } from './db.js';
import { renderCurrentView, setupEventListeners, navigateToView, setupModalListeners, setupImportExportListeners, setupPremiumListeners, setupLanguageListener, setupInstallListener, setupSampleBanner, setupCurrencyListener, setupTxCurrencyListener, setupShareListener, setupThemeListener, setupProfileListener } from './ui.js';
import { initLanguage } from './i18n.js';
import { setupAuthListener } from './auth.js';

async function initApp() {
  console.log('🌱 Finance Tracker initializing...');

  initLanguage();

  // Setup UI Listeners & Modal
  setupEventListeners();
  setupLanguageListener();
  setupInstallListener();
  setupCurrencyListener(() => renderCurrentView());
  setupTxCurrencyListener(() => renderCurrentView());
  setupShareListener();
  setupThemeListener();
  setupProfileListener();
  setupAuthListener(async () => { await renderCurrentView(); if(window.__renderProfile) window.__renderProfile(); });
  window.__renderCurrentView = renderCurrentView;
  setupSampleBanner();
  setupModalListeners(() => {
    renderCurrentView(); // Re-renders the active view whenever a transaction is saved
  });

  setupImportExportListeners();
  setupPremiumListeners();

  try {
    // Seed sample data only on the very first run. Once the user clears
    // their data ("Start fresh"), never bring the sample data back.
    const count = await db.transactions.count();
    const alreadySeeded = localStorage.getItem('financeTrackerSeeded') === '1';
    if (count === 0 && !alreadySeeded) {
      console.log('Seeding initial data...');

      await addTransaction({
        title: 'Client Project Payment',
        amount: 1342,
        type: 'income',
        category: 'Services',
        context: 'business'
      });

      const day = (offset) => { const d = new Date(); d.setDate(d.getDate() - offset); return d.toISOString().slice(0,10); };
      await addTransaction({ title: 'Transport', amount: 45, type: 'expense', category: 'Transport', context: 'business', date: day(6) });
      await addTransaction({ title: 'Phone & Internet', amount: 60, type: 'expense', category: 'Utilities', context: 'business', date: day(4) });
      await addTransaction({
        title: 'Office Rent & Supplies',
        amount: 823,
        type: 'expense',
        category: 'Rent',
        context: 'business',
        date: day(2)
      });
      await addTransaction({ title: 'Electricity & Utilities', amount: 120, type: 'expense', category: 'Utilities', context: 'business', date: day(0) });

      await addTransaction({
        title: 'Monthly Salary',
        amount: 1500,
        type: 'income',
        category: 'Salary',
        context: 'personal'
      });

      await addTransaction({
        title: 'Supermarket Grocery Shopping',
        amount: 125,
        type: 'expense',
        category: 'Food',
        context: 'personal'
      });
      localStorage.setItem('financeTrackerSeeded', '1');
      localStorage.setItem('financeTrackerSample', '1');
      setupSampleBanner();
    } else {
      localStorage.setItem('financeTrackerSeeded', '1');
    }

    // Render active view
    await renderCurrentView();

  } catch (error) {
    console.error('Error initializing app:', error);
  }
}

// Safely boot app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/service-worker.js')
      .then((reg) => console.log('✅ Service Worker registered:', reg.scope))
      .catch((err) => console.error('❌ Service Worker failed:', err));
  });
}