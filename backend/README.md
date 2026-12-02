# TRIP Backend

The backend is an Express API backed by MongoDB and Mongoose. Passwords are hashed with bcryptjs. Authentication uses a signed JWT in an `HttpOnly` cookie; the browser does not store the token in local storage.

## Configure MongoDB Atlas

1. Create a MongoDB Atlas project and a free/shared cluster.
2. In **Database Access**, create a database user and password. These are separate from your Atlas website login.
3. In **Network Access**, allow your current development IP address. For production, allow only the application's required network range.
4. Choose **Connect** → **Drivers** and copy the connection string.
5. Copy `.env.example` to `.env` inside this `backend` folder.
6. Put the copied string in `MONGODB_URI` in `backend/.env`. Replace `<username>`, `<password>`, `<cluster>`, and `<database>` with your Atlas values. URL-encode special characters in the database password.
7. Generate a private JWT secret and put the result in `JWT_SECRET`:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

Never commit `backend/.env` or put MongoDB credentials or the JWT secret in a `REACT_APP_*` variable. `.env.example` contains placeholders only.

## Travel assistant

The authenticated chat endpoint retrieves matching destination records from MongoDB and sends those records as grounding context to OpenAI Chat Completions. Set `OPENAI_API_KEY` in `backend/.env` and optionally choose `OPENAI_CHAT_MODEL` (defaults to `gpt-4o-mini`), then restart the backend. The key stays on the server. Chat requests require both a connected MongoDB database and an authenticated session; the API returns an explicit setup error if the AI key is missing.

Destination details are stored in the existing `Destination` collection. On backend startup, the seed updates the catalog’s descriptive fields by slug and upserts new slugs, without replacing existing hotel, restaurant, or place recommendations. Time-sensitive details such as current entry fees and hours are marked unverified unless a destination source verifies them.

The destination detail view is available at `/destinations/:slug` after sign-in. Its map uses a location search and does not require a Google Maps key.

## Run Locally

Use two VS Code terminals.

Backend terminal:

```powershell
cd backend
npm install
npm run dev
```

Frontend terminal, from the project root:

```powershell
npm start
```

The React dev server proxies `/api` to port 5000. In development, the API allows localhost and 127.0.0.1 origins on any port, including CRA's fallback port 3011. In production, set the exact frontend origin in `CLIENT_URL` (or `CLIENT_ORIGIN`) and restart the backend. The backend prints a MongoDB-connected message only after Atlas accepts the connection. You can also check `http://localhost:5000/api/health`; `databaseConnected` must be `true` before database operations are available.

For a separate frontend/API deployment, set `REACT_APP_API_URL` to the public API base URL ending in `/api`. Serve both applications over HTTPS in production and set `COOKIE_SAME_SITE=none` when they are on different sites; the cookie is marked `Secure` in production.

## API Overview

- `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `POST /api/trips`, `GET /api/trips/my-trips`, `GET /api/trips/:id`, `PUT /api/trips/:id`, `DELETE /api/trips/:id`
- `GET /api/destinations`, `GET /api/destinations/search?q=...`, `GET /api/destinations/:id`
- `POST /api/bookings`, `GET /api/bookings/my-bookings`

Trip and booking endpoints require the authenticated cookie. Trip ownership is checked on every read, edit, and delete. The catalog is seeded with the destinations already supported by the frontend when the backend first connects; existing destination detail data in the planner remains in the frontend catalog. Destination schemas also support places, hotels, restaurants, and experiences. A user-owned `SavedPlace` schema is prepared, but there is no saved-place control in the current UI.

## Tests

```powershell
npm test
```

The automated tests cover password hash verification, request validation, the unauthenticated trip guard, and reporting an unconnected database. Full signup/login and trip persistence tests require a configured MongoDB Atlas URI and an allowed network IP.