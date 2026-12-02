# TRIP

TRIP is a React travel planner with an Express and MongoDB API. Backend setup, environment variables, and local run instructions are in [backend/README.md](backend/README.md).

The React development server proxies `/api` requests to `http://localhost:5000`. Start the frontend and backend in separate terminals after configuring `backend/.env`.

For Vercel and Render deployment, follow [DEPLOYMENT.md](DEPLOYMENT.md).

## Google Maps city fallback

Unknown cities can use Google Maps Places and Geocoding when a browser key is configured. Enable billing and the **Maps JavaScript API**, **Places API**, and **Geocoding API** in Google Cloud. Restrict the key by website referrer to `http://localhost:3000/*` and `http://localhost:3002/*` (plus any frontend ports you use), and restrict the key to those APIs. Add `REACT_APP_GOOGLE_MAPS_API_KEY=your-restricted-browser-key` to the project-root `.env` without removing the existing variables, then restart React so CRA loads it. This is a browser key, not a server secret; never put the Atlas URI or JWT secret in a `REACT_APP_*` variable. Without a Maps key, unknown-city results offer a direct Google Maps search link.
