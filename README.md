# AURA Smart Home — 3D Showcase & 2D CAD Studio

AURA Smart Home combines:
- **2D CAD Studio (`/cad/`, in `cad-app/`)** — Draw multi-floor architectural plans, split-level floor zones, staircases, stacked multi-tier roofs, poles, custom slabs, and smart devices, with live 3D preview and customer project management.
- **3D Smart Home Customer App (`/`, in `src/`)** — Interactive 3D architectural home visualization with procedural PBR materials, day/night lighting, realistic room-occluded lighting, offline PWA support (`public/sw.js`), and automatic local Wi-Fi / remote hub failover.
- **Cloudflare Pages Functions + D1 (`functions/api/`)** & **AURA Hub Bridge Server (`server/index.js`)** targeting **Home Assistant OS** on **Intel N100 Mini PC + mini UPS** or **Raspberry Pi 5 + case + official PSU + SSD + mini UPS**.
- **Home Assistant Add-on Packaging (`ha-addon/`)** (`amd64` + `aarch64`) & **1-Click BOM / Quotation Generator** inside `/cad/`.

> See [docs/LAPTOP_TO_INTEL_HUB.md](docs/LAPTOP_TO_INTEL_HUB.md) to run identically on your **Windows laptop today** and swap to a customer **Intel Mini PC** with zero code changes, and [docs/DEPLOYMENT_N100_PI5.md](docs/DEPLOYMENT_N100_PI5.md) for the full commercial commissioning checklist.

## Laptop Quick Start (Zero Hardware Needed)
```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-hub.ps1 -MockHA
```

## Automated Tests
```powershell
npm run test:server
```

---

## Continuing on Another Laptop

### 1. Prerequisites
- **Git** (`winget install --id Git.Git -e --source winget` on Windows)
- **Node.js** (v18+ / LTS recommended)

### 2. Clone & Install Dependencies
```powershell
git clone https://github.com/Kanishka-danthanarayana/SMART_HOME.git
cd SMART_HOME
npm install
npm install --prefix cad-app
npm install --prefix server
```

### 3. Build & Start Locally
```powershell
npm run build:pages
npm run server
```
This builds the unified bundle into `dist/` and starts `node server/index.js` on port `3000`:
- **2D CAD Studio + 3D Generator:** `http://localhost:3000/cad/`
- **3D Smart Home Customer App:** `http://localhost:3000/`

### 4. Development Mode (Optional Hot Reload)
- Root 3D App (`vite`): `npm run dev`
- 2D CAD Studio (`vite --port 5174`): `npm --prefix cad-app run dev`

---

## Syncing Work Between Laptops

### Pushing Your Latest Changes (Before Switching Laptops)
CAD edits in `/cad/` auto-save to browser `localStorage` and sync to `shared/sync/` (`live-cad-project.json` and `live-home-config.json`) while the server is running. Before moving to another machine:

```powershell
git add -A
git commit -m "Update blueprint and changes"
git push
```

*(Note: In Windows PowerShell right after installing Git, if `git` is not yet in your terminal `PATH`, reopen PowerShell or call `& "C:\Program Files\Git\cmd\git.exe"`.)*

### Pulling on the New Laptop
```powershell
git pull
npm run build:pages
npm run server
```
On a fresh browser without cached `localStorage`, opening `http://localhost:3000/cad/` automatically loads `shared/sync/live-cad-project.json` from `/api/sync/cad`.

### Customer Projects (`Customers` Modal) & Backups
- `.gitignore` excludes `node_modules/`, `dist/`, `.wrangler/`, `*.tsbuildinfo`, `.env*`, and local runtime DB files (`projects-db.json`, `server/projects-db.json`).
- When deployed to **Cloudflare Pages + D1**, customer projects persist centrally in Cloudflare D1 (`schema.sql`).
- Locally, use the **Backup / Export** JSON feature in the `Customers` modal to move local `projects-db.json` customer records across machines (or remove `projects-db.json` from `.gitignore` if you want local customer records tracked in Git).

---

## Cloudflare Pages + D1 Deployment Reference
1. Create a D1 database: `npx wrangler d1 create aura-smart-home-db`
2. Put the resulting `database_id` into `wrangler.toml`
3. Apply the schema: `npx wrangler d1 execute aura-smart-home-db --file=./schema.sql`
4. Set `ADMIN_TOKEN` in Cloudflare Pages Environment Variables
5. Build command: `npm run build:pages` · Output directory: `dist`
