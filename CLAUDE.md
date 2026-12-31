# Cafe Musafir - Agent Instructions

Read this file completely before starting any work.

## Project Overview

Cafe Musafir is a full-stack cafe ordering system with:
- **Backend**: Node.js/Express API with MongoDB (port 5000)
- **Frontend**: React + Vite (port 5173)
- **Deployment**: Render (auto-deploys from `master` branch)

## Project Structure

```
Cafe-Musafir/
├── backend/
│   ├── src/
│   │   ├── controllers/    # Route handlers
│   │   ├── models/         # Mongoose schemas
│   │   ├── routes/         # Express routes
│   │   ├── services/       # Business logic
│   │   ├── scripts/        # seed.js, seedOwnerAccounts.js
│   │   └── config/         # Database config
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/            # API client functions
│   │   ├── features/       # Feature-based components (customer, admin, owner, products)
│   │   ├── components/     # Shared components
│   │   ├── styles/         # CSS files
│   │   └── utils/          # Helpers (socket, idempotencyKey)
│   └── package.json
├── render.yaml             # Render deployment config
└── package.json            # Root scripts
```

## Key Commands

```bash
# Start development (from root)
npm run dev                 # Starts both frontend and backend

# Or separately
cd backend && npm run dev   # Backend on port 5000
cd frontend && npm run dev  # Frontend on port 5173

# Seed database (required for empty database)
cd backend && node src/scripts/seed.js

# Run tests
cd backend && npm test
```

## Git Workflow

- **master** branch: Production (Render auto-deploys)
- **refactor/project-structure**: Development branch
- Always test locally before pushing to master
- Commits should include `Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>`

## Important Notes

1. **Database**: Uses MongoDB. If menu is empty, run seed script.
2. **Environment**: Backend needs `.env` with `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`
3. **Proxy**: Frontend proxies `/api` and `/socket.io` to backend (see `vite.config.js`)
4. **Owners**: Three owners (Mehadi, Shuvo, Shakil) each own different menu items
5. **Orders**: Support both QR-based table orders and public menu orders

## Before Making Changes

1. Check if backend is running: `curl http://localhost:5000/api/health`
2. Check if products exist: `curl http://localhost:5000/api/products`
3. If empty, seed the database first
4. Test changes locally before pushing

## Code Style

- Use ES modules (`import`/`export`)
- React functional components with hooks
- Async/await for API calls
- Error handling with try/catch

## Common Issues

- **Blank menu**: Database needs seeding - run `node src/scripts/seed.js`
- **Order fails**: Check browser console, clear localStorage if stale session
- **Build fails on Render**: Check `render.yaml` and ensure all dependencies are in package.json
