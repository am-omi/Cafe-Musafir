# Cafe Musafir

Production-oriented QR restaurant ordering and three-owner management system.

## Stack

- React 19 + Vite + Tailwind CSS
- Node.js + Express
- MongoDB + Mongoose
- Socket.IO
- QRCode + Sharp

## Project structure

```text
backend/
  src/
    server.js      Starts the database, HTTP server and sockets
    app.js         Express setup
    config/        Environment settings and database connection
    constants/     Order statuses, payment methods and roles
    routes/        URLs and access rules
    controllers/   Read the request, send the response
    services/      Business logic
    models/        One Mongoose model per file
    middleware/    Authentication, rate limits and error handling
    validators/    Input checks
    sockets/       Live updates
    scripts/       Database seeds
  test/            API and unit tests

frontend/src/
  App.jsx          Page routes
  api/             Server requests, grouped by resource
  components/      Shared UI
  features/        Pages, grouped by feature
  layouts/         Admin and owner portal frames
  hooks/  utils/  constants/  styles/
```

A request flows through `routes`, `controllers`, `services` and then `models`. Services throw `HttpError` for expected failures; the error handler turns it into a response.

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

## Checks

```powershell
npm test
npm run lint
npm run build
```

The API tests use a temporary in-memory MongoDB and never touch the configured database. The first run downloads a MongoDB binary.

## Environment

Set `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, `PUBLIC_CLIENT_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optionally `REVIEW_URL`.
`PUBLIC_CLIENT_URL` is encoded into downloaded table QR codes. Use a URL the scanning phone can reach; `localhost` only works on the computer running the app. In production the API refuses to start without `JWT_SECRET`. Reports group sales by Bangladesh days.
The admin dashboard keeps a persistent business date open across midnight. Use **Close business day** after reconciliation; new orders then belong to the next date, and reports use that business date while retaining each order's actual timestamp.
Each table or service point keeps its QR identifier in the database. Updating the app, menu, or location details does not rotate printed QR codes. Keep `PUBLIC_CLIENT_URL` on the same public domain after printing codes.

## Customer reviews

The admin **Reviews & QR** page keeps the external review destination and QR, and also provides an in-app feedback QR. Anyone with the in-app QR can submit a 1–5 star rating with an optional name and comment. Submissions are rate-limited and remain private until an admin approves them; only approved reviews appear at `/review`. Order confirmations also link to the public feedback page.

## Owner logins

Owner accounts see only orders containing their own menu items, along with their sales, collected payments, and unpaid balances. Each owner can mark their own food items served in one action or cancel an unpaid item. The super admin can cancel any unpaid item, manage payment, and send customer notifications. The order status rolls up automatically when all remaining items are served; the customer and super admin see each item's status update in real time. Item cancellation is disabled after payment starts so the bill and payment records stay consistent. Set `OWNER_MEHADI_PASSWORD`, `OWNER_SHUVO_PASSWORD`, and `OWNER_SHAKIL_PASSWORD` in the ignored `backend/.env`, then run `npm run seed:owner-logins`. Owner credentials are stored separately from administrator accounts, and the script stores only password hashes.

Owners can search their orders by token number and show or hide their own products from the customer menu. Order items keep their fulfillment status per owner, so serving one owner's items does not mark another owner's items served. Customers can add an optional note while placing an order, and customers, admins, and assigned owners can continue the shared order-note thread while the order is open. Admins can add requested active menu products to an open order and edit the sequence used to display products to customers from Menu management.

## Shared local and live data

For the Zumiri-style workflow, set `MONGODB_URI` in the ignored local `backend/.env` to the same Cafe Musafir Atlas database used by Render. Local and live app data then share that database immediately; local orders and menu changes affect the live app without a GitHub push. Use a separate database when you need isolated testing.

Render is configured to deploy commits from the `master` branch automatically. A push updates the deployed code, but GitHub does not copy a local MongoDB database. Run `npm run seed` only when intentionally applying the configured owners and menu to the selected database.

## Render deployment

Use MongoDB Atlas M0, create a Render Web Service, set the environment variables above, and deploy from this repository. `render.yaml` defines build, start, and health-check settings.
