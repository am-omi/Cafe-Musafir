# Café Musafir

Production-oriented QR restaurant ordering and three-owner management system.

## Stack

- React 19 + Vite + Tailwind CSS
- Node.js + Express
- MongoDB + Mongoose
- Socket.IO
- QRCode + Sharp

## Local setup

1. Choose a database, then copy `backend/.env.example` to `backend/.env`. For isolated development, use a local MongoDB instance. For the shared local/live workflow, use the same MongoDB Atlas URI configured in Render.
2. Install dependencies:

   ```powershell
   npm install
   npm install --prefix backend
   npm install --prefix frontend
   ```

3. Seed the database:

   ```powershell
   npm run seed
   ```

4. Start API and web app:

   ```powershell
   npm run dev
   ```

- Customer: `http://localhost:5173/order/<table-qr-id>`
- Admin: `http://localhost:5173/admin/login`

## Environment

Set `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, `PUBLIC_CLIENT_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optionally `REVIEW_URL`.
`PUBLIC_CLIENT_URL` is encoded into downloaded table QR codes. Use a URL the scanning phone can reach; `localhost` only works on the computer running the app.

## Customer reviews

The admin **Reviews & QR** page keeps the external review destination and QR, and also provides an in-app feedback QR. Anyone with the in-app QR can submit a 1–5 star rating with an optional name and comment. Submissions are rate-limited and remain private until an admin approves them; only approved reviews appear at `/review`. Order confirmations also link to the public feedback page.

## Owner logins

Owner accounts have read-only access to their own menu items' orders, statuses, sales, collected payments, and unpaid balances. Set `OWNER_MEHADI_PASSWORD`, `OWNER_SHUVO_PASSWORD`, and `OWNER_SHAKIL_PASSWORD` in the ignored `backend/.env`, then run `npm run seed:owner-logins` once after the role-aware application is deployed. The script stores only password hashes. Do not run it against the shared live database while an older application version is still deployed.

## Shared local and live data

For the Zumiri-style workflow, set `MONGODB_URI` in the ignored local `backend/.env` to the same Cafe Musafir Atlas database used by Render. Local and live app data then share that database immediately; local orders and menu changes affect the live app without a GitHub push. Use a separate database when you need isolated testing.

Render is configured to deploy commits from the `master` branch automatically. A push updates the deployed code, but GitHub does not copy a local MongoDB database. Run `npm run seed` only when intentionally applying the configured owners and menu to the selected database.

## Render deployment

Use MongoDB Atlas M0, create a Render Web Service, set the environment variables above, and deploy from this repository. `render.yaml` defines build, start, and health-check settings.
