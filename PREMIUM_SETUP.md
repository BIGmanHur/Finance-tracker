# Premium setup — $24 for 6 months (founding offer)

## Plans
- Regular: Business + Personal ledgers, add/edit/delete, dashboard totals, up to 30 transactions total.
- Premium ($24 / 6 months, first 20 freelancers): unlimited transactions, Insights, Reports, CSV export/import.
- When Premium expires the user returns to Regular limits; no data is deleted. Entering a new code extends from the current expiry if still active.

## How activation works
1. Buyer pays on Gumroad.
2. Gumroad delivers the founding unlock code (set it as the product content / thank-you note).
3. Buyer enters the code in Settings → Activate Premium. Premium runs 6 months from activation.
The app only stores a SHA-256 hash of the code, never the code itself. This is an honour-system lock suitable for a founding beta; proper accounts/license verification come later if sales justify it.
Each code can be activated only once per device: re-entering the same code does not stack extra months or renew for free after expiry. For renewals or a new cohort, issue a new code and add its SHA-256 hash to `UNLOCK_CODE_HASHES` in `js/ui.js` before selling it.

## Before launch (Leon)
1. Create a Gumroad product: "Finance Tracker Premium — 6 months", price $24, limit quantity to 20 for the founding offer.
2. Put the unlock code in the product delivery content.
3. Send Rumi the Gumroad product link to set as PAYMENT_URL in js/ui.js, then push/merge/deploy.
Until PAYMENT_URL is set, buy buttons show "payment link coming soon" and cannot be clicked.
