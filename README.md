# SSD E-Commerce Vulnerable Lab

An intentionally vulnerable **local training application** for a Software Security Design laboratory examination.

## Safety and scope
- Run only on your own computer or an isolated examination lab machine.
- Use only the synthetic accounts and data included here.
- Do not expose this application to the public internet, deploy it, or test it against real services.
- The payment gateway is simulated; no real payments are processed.
- The application is deliberately insecure. Do not reuse its code in production.

## Requirements
- Node.js 18 or later
- npm

## Setup
```bash
npm install
npm start
```
Open `http://localhost:3000`.

The SQLite database is created automatically at `data/shop.db` and seeded with synthetic users, products, and orders.

## Demo accounts
| Role | Email | Password |
|---|---|---|
| Customer | alice@example.test | password123 |
| Customer | bob@example.test | password123 |
| Seller | seller@example.test | seller123 |
| Administrator | admin@example.test | admin123 |
| Delivery | rider@example.test | rider123 |

These credentials are intentionally weak and stored insecurely for the exercise.

## Student tasks
1. Map the system and its trust boundaries.
2. Review routes and client-side code for security weaknesses.
3. Demonstrate selected weaknesses using synthetic data.
4. Remediate at least two weaknesses without breaking intended functionality.
5. Add verification tests and run Semgrep if available.

## Suggested local test examples
- Search for products using ordinary terms and unusual input.
- Sign in as Alice and inspect order access controls.
- Try to access the admin dashboard as a non-admin.
- Place an order and compare submitted product/quantity/price values with server-side product data.
- Submit a product review containing markup and inspect how it is displayed.

Do not use destructive payloads. The application has no real users or payment integration.

## Files
- `server.js`: Express server and intentionally vulnerable API routes.
- `public/index.html`: storefront UI.
- `public/app.js`: browser-side UI logic.
- `public/style.css`: styles.
- `semgrep-rules.yml`: starter custom rules (not an exhaustive scanner configuration).

## Reset
Stop the server, delete `data/shop.db`, and run `npm start` again to recreate the synthetic database.
