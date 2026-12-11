# Finance Tracker — Sprint 1 fixes

Currency changed from KSh to US dollars ($) throughout the app, including
labels, dashboard totals, transaction amounts, and charts. Sample amounts
were adjusted to realistic dollar values.

## Fixed
- Mobile bottom navigation (Home, History, Insights, Reports, Settings) —
  previously the sidebar was hidden on phones with no replacement, so those
  pages were unreachable on mobile.
- Navigation links now actually switch views, and the starting URL hash
  (e.g. #transactions) is honoured.
- Transactions can now be edited and deleted from the list, with a
  confirmation before deleting.
- Recent Transactions section added to the dashboard.
- "Start fresh (clear all data)" button in Settings, with a backup warning.
  Sample data is seeded only on the very first run and never comes back
  after clearing.
- Amount validation: negative and zero amounts are rejected in the form
  (`min="0.01"`) and in code; CSV import skips invalid rows.
- Add Transaction now defaults to the Business/Personal ledger you are
  currently viewing; Escape closes the modal.
- Spending Trend now plots expenses only, grouped by date, starting at zero.
- Insights "Spending by Category" counts expenses only; Insights and
  Reports now use the app's dark theme.
- Money is formatted consistently, e.g. $1,234.56.
- Expanded categories: Transport, Airtime & Data, M-Pesa Charges,
  School Fees, Chama, Stock / Inventory, Loan Repayment, Sales, Freelance.
- Subtitle no longer says "IndexedDB"; it explains data is saved privately
  on the device.
- Service worker moved to `public/` so Vite copies it into the production
  build (it was missing from `dist/` before), with runtime caching.
- Removed two personal CSV backup files that were sitting in `public/`
  and therefore publicly downloadable from the deployed site.
- Added `.gitignore` for `node_modules/` and `dist/`.
- User-entered titles/categories are HTML-escaped when rendered.

## Verified
- `node --check` passes on all JS files.
- `npm ci` and `npm run build` succeed; `dist/` contains index, assets,
  manifest, icon, and service worker.

## Deploy
Push these changes to GitHub and Vercel will rebuild automatically, or run
`npm install && npm run build` and deploy the `dist/` folder.

Note: `node_modules/` is currently committed to the GitHub repo (2,285
files). Consider removing it from git history tracking with
`git rm -r --cached node_modules` now that `.gitignore` exists — Vercel
installs dependencies itself.

## Still to do (Sprint 2)
- Month/period views and comparisons
- Budgets and alerts
- Custom categories, recurring transactions, multiple accounts
- Backup/restore beyond CSV, cross-device sync, PIN/login
- Branding, proper domain, landing page, privacy policy
