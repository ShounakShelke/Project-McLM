# Deploying Project McLM (`web/`) to Vercel

`web/` is a 100% static React + TypeScript + Vite SPA with IndexedDB + `sql.js` WebAssembly persistence—no backend server, database host, or environment secrets are required.

---

## Option A: Deploy via Vercel CLI (Fastest)

1. Ensure Node.js (`>=20`) is on your `PATH` and verify the local production build first:
   ```bash
   cd web
   npm install
   npm run typecheck && npm run build
   ```
2. Install or invoke the Vercel CLI and log in once:
   ```bash
   npx vercel login
   ```
3. Link and create a preview deployment from `web/`:
   ```bash
   npx vercel
   ```
   When prompted:
   - **Set up and deploy?** `Y`
   - **In which directory is your code located?** `./` (since you are already inside `web/`)
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Promote/deploy to production:
   ```bash
   npx vercel --prod
   ```

---

## Option B: Deploy via Vercel Git Integration (Recommended for Continuous Deploys)

1. Push this repository root (`web/`, `track1-colab/`, `README.md`, etc.) to GitHub.
2. Open [vercel.com/new](https://vercel.com/new) and import your repository.
3. Under **Configure Project**:
   - **Root Directory**: click **Edit** and set it to `web`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Environment Variables**: none needed
4. Click **Deploy**.
   - Every push to `main` deploys to production automatically.
   - Pull requests / branches receive preview URLs.

---

## Post-Deploy Verification Checklist

After Vercel finishes building:
1. Open your live `https://<project>.vercel.app` URL.
2. Verify `web/vercel.json` SPA rewrites work cleanly on refresh.
3. Open **Backup → Export .sqlite** to confirm `/sql-wasm.wasm` and `/sql-wasm-browser.wasm` from `web/public/` load with `200 OK` and download a valid `.sqlite` file.
4. Copy your Colab notebook URL and Google Drive folder URL into **Track 1 → Paper-1** (`Edit Redirect URLs`), then click **Save Changes**.

---

## Alternative: GitHub Pages Static Deploy

If you ever deploy `web/` to `https://<user>.github.io/<repo>/`:
```bash
cd web
VITE_BASE_PATH="/<repo>/" npm run build
```
Then publish `web/dist/` to your `gh-pages` branch.
