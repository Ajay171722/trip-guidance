# Deploy TRIP with Vercel, Render, and MongoDB Atlas

This project remains a Create React App frontend at the repository root and an Express API in `backend/`. Deploy them as separate services. Deployment is not performed by this document; you will create the GitHub repository and hosting services yourself.

## Before you begin

- Create accounts for GitHub, Render, Vercel, MongoDB Atlas, and (if using the chatbot) OpenAI.
- The OpenAI key previously pasted into chat should be revoked and replaced. Enter the replacement only in Render's environment settings; do not commit it or paste it into GitHub.
- The root `.gitignore` excludes `.env` files and generated `build/` output but allows `.env.example`.
- The existing destination images are stored as URLs/data in MongoDB. Runtime image lookup uses Wikimedia Commons and does not require an image-provider API key.

## 1. Upload the project to GitHub

The Git repository should contain both the root React app and `backend/`.

1. Create a new GitHub repository. Do not upload `.env` files.
2. Open PowerShell in the project root:

   ```powershell
   Set-Location 'E:\trip\TRIP-trip-v2'
   ```

3. If this folder is not already a Git repository, initialize it:

   ```powershell
   git init
   git branch -M main
   ```

4. Verify environment files are ignored, then stage and inspect the files:

   ```powershell
   git check-ignore -v .env backend/.env
   git add .
   git status --short
   ```

   Confirm `.env` and `backend/.env` are not staged. The `.env.example` files are safe to commit because they contain variable names with blank values.

5. Commit and push. Replace the remote URL with the one GitHub shows for your repository:

   ```powershell
   git commit -m "Prepare TRIP for deployment"
   git remote add origin https://github.com/<your-account>/<your-repository>.git
   git push -u origin main
   ```

If a remote is already configured, inspect it with `git remote -v` and do not add a duplicate.

## 2. Configure MongoDB Atlas

1. Keep the existing Atlas database and create or use a dedicated database user for this app. Grant only the database permissions the app needs.
2. Copy the Atlas driver connection string and use the `tripguidance` database name. URL-encode special characters in the database user's password.
3. In Atlas **Network Access**, allow the Render service's outbound IP ranges when available for your plan. If Render's outbound addresses are not fixed, Atlas may require `0.0.0.0/0`; this allows connections from any IP, so use a strong unique database password and a least-privilege database user.
4. Do not place the connection string in frontend variables or source files.

## 3. Deploy the backend on Render

1. In Render, choose **New → Web Service** and connect the GitHub repository.
2. Use these settings:

   | Setting | Value |
   | --- | --- |
   | Root Directory | `backend` |
   | Runtime | Node |
   | Build Command | `npm ci` |
   | Start Command | `npm start` |
   | Health Check Path | `/api/health` |

   Render supplies `PORT` at runtime. The backend also has a local fallback of port `5000`; do not set a fixed port in Render.

3. Add the following under the Render service's **Environment** settings:

   | Variable | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `MONGODB_URI` | Your Atlas connection string for `tripguidance` |
   | `JWT_SECRET` | A new random secret of at least 32 bytes |
   | `CLIENT_ORIGIN` | The exact deployed Vercel origin, for example `https://your-project.vercel.app` |
   | `COOKIE_SAME_SITE` | `none` |
   | `OPENAI_API_KEY` | A newly created OpenAI key, if the chatbot should be enabled |
   | `OPENAI_CHAT_MODEL` | Optional; defaults to `gpt-4o-mini` |

   Do not set `PORT` manually. Do not use a trailing slash in `CLIENT_ORIGIN`. `CLIENT_URL` is also supported by the backend, but use `CLIENT_ORIGIN` for this deployment.

4. Save the variables and deploy. The API should report `databaseConnected: true` at `https://<your-render-service>.onrender.com/api/health`.
5. If you have not created the Vercel deployment yet, temporarily set `CLIENT_ORIGIN` to the final Vercel origin you plan to use, then update it in Render after Vercel gives you the actual domain.

The app's authentication uses an HttpOnly cookie. For separate Vercel and Render domains, `COOKIE_SAME_SITE=none` and `NODE_ENV=production` are required; production mode makes the cookie Secure. CORS allows the exact origin in `CLIENT_ORIGIN` and credentials.

## 4. Deploy the frontend on Vercel

1. In Vercel, choose **Add New → Project** and import the same GitHub repository.
2. Use the repository root as the **Root Directory**. Vercel should detect Create React App.
3. Use these build settings:

   | Setting | Value |
   | --- | --- |
   | Framework Preset | Create React App |
   | Build Command | `npm run build` |
   | Output Directory | `build` |
   | Install Command | `npm ci` |

4. Add this Vercel **Production** environment variable, replacing the host with your Render service:

   ```text
   REACT_APP_API_URL=https://<your-render-service>.onrender.com/api
   ```

   This value is embedded into the frontend build and is public. It must not contain credentials.

5. If you use Google Maps Places/Geocoding fallback for unknown cities, also set `REACT_APP_GOOGLE_MAPS_API_KEY` to a browser key restricted by HTTP referrer to your Vercel domain and by API to only the required Google Maps APIs. This is optional; the application can work without it.
6. Deploy. Copy the production origin Vercel assigns (no trailing slash) into Render's `CLIENT_ORIGIN`, save, and redeploy/restart the Render service. Redeploy Vercel after changing any `REACT_APP_*` variable.

`src/setupProxy.js` is only for local React development. Production requests use `REACT_APP_API_URL`. `vercel.json` rewrites browser routes to `index.html` so routes such as `/destinations/<slug>` can be refreshed directly.

The direct Vercel-to-Render API URL uses cross-site cookies (`SameSite=None; Secure`). Some browsers or privacy settings block third-party cookies. If login does not persist in a particular browser, use custom frontend/API domains under the same registrable domain or proxy `/api` through Vercel. For the Vercel proxy option, add this rule **before** the SPA fallback in `vercel.json`, replacing the host with your Render service:

```json
{
  "source": "/api/:path*",
  "destination": "https://<your-render-service>.onrender.com/api/:path*"
}
```

Then set Vercel's `REACT_APP_API_URL` to `/api` and redeploy. Keep the Render `CLIENT_ORIGIN` set to the Vercel origin.

## 5. Environment variable reference

### Render backend

- Required: `NODE_ENV`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, `COOKIE_SAME_SITE`.
- Required for live AI chat: `OPENAI_API_KEY`.
- Optional: `OPENAI_CHAT_MODEL`.
- `PORT` is assigned by Render; it is listed in `backend/.env.example` for local use only.
- Do not set `FRONTEND_URL`; the backend reads `CLIENT_ORIGIN` or `CLIENT_URL`.
- No image-provider API key is required.

### Vercel frontend

- Required: `REACT_APP_API_URL` pointing to the Render API base and ending in `/api`.
- Optional: `REACT_APP_GOOGLE_MAPS_API_KEY` for Google Maps city fallback.
- Never put `MONGODB_URI`, `JWT_SECRET`, or `OPENAI_API_KEY` in Vercel or any `REACT_APP_*` variable.

The root `.env.example` and `backend/.env.example` list variable names only. Add actual values through the hosting dashboards or local ignored `.env` files.

## 6. Verify the live deployment

1. Open `https://<your-render-service>.onrender.com/api/health`. Confirm `status` is `ok`, `databaseConnected` is `true`, and `openAiKeyConfigured` is `true` if chat is enabled. The health endpoint reports booleans only; it never returns secret values.
2. Open the Vercel website and use browser DevTools **Network** to confirm requests go to the Render `/api` host and succeed.
3. Test signup/login, refresh the page, then test logout. If cookies are not retained, recheck `NODE_ENV=production`, `COOKIE_SAME_SITE=none`, `CLIENT_ORIGIN`, and the frontend API URL.
4. Load the destinations list and a destination details URL directly, then refresh it. Confirm destination images load and inspect failed requests.
5. Create, view, update, and delete a trip; test bookings if enabled.
6. Sign in and send a chatbot question. A real answer requires a valid OpenAI key and available provider quota. If the health flag is true but chat fails, use the backend response/log to distinguish rejected credentials, quota, and network errors without logging the key.

## Official setup references

- [Render: Deploy a Node Express App](https://render.com/docs/deploy-node-express-app)
- [Render: Environment Variables and Secrets](https://render.com/docs/configure-environment-variables)
- [Vercel: Create React App](https://vercel.com/docs/frameworks/frontend/create-react-app)
- [Vercel: Rewrites](https://vercel.com/docs/routing/rewrites)
- [MongoDB Atlas: Network Access](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
