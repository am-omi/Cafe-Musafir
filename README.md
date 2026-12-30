# Café Musafir

Production-oriented QR restaurant ordering and three-owner management system.

## Stack

- React 19 + Vite + Tailwind CSS
- Node.js + Express
- MongoDB + Mongoose
- Socket.IO
- QRCode + Sharp

## Local setup

1. Start MongoDB locally or MongoDB Atlas, then copy `backend/.env.example` to `backend/.env`.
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

## Render deployment

Use MongoDB Atlas M0, create a Render Web Service, set the environment variables above, and deploy from this repository. `render.yaml` defines build, start, and health-check settings.
