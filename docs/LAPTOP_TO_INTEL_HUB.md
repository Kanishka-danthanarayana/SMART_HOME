# AURA Smart Home — Zero-Code-Change Laptop → Intel Mini PC Swap

The **exact same software** runs on your **Windows laptop today** and on **any Intel Mini PC (`amd64` / `x86_64`: Dell Wyse 5070, HP/Lenovo Micro PC, Intel N95/N100)** at a customer's home.

When replacing your laptop with the Intel PC, **no code changes are needed** — only install the runtime and copy your `.env` + hub data bundle.

---

## 1. Run on This Windows Laptop Today

### Option A — Quick Start (With Built-in Mock Home Assistant, Zero Hardware Needed)
Tests real Sign-In, Entity Discovery, Device Mapping, and live bidirectional `Pending → Confirmed` UI immediately:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-hub.ps1 -MockHA
```

- **3D Customer App:** `http://localhost:3000/` (click **Sign In** → `demo@aura.local` / `AuraDemo123!`)
- **2D CAD Studio & Quote / BOM:** `http://localhost:3000/cad/`

### Option B — Real Laptop Mode (Reads `.env`, Connects to Real Home Assistant)
```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-hub.ps1
```
First run creates `.env` with a fresh random `ADMIN_TOKEN`. Set `HA_BASE_URL` and `HA_TOKEN` in `.env` to point at your Home Assistant VM or Docker instance.

### Option C — Identical Docker Compose Stack (Windows Docker Desktop)
```powershell
Copy-Item .env.example .env
# Edit .env: set ADMIN_TOKEN (and HA_TOKEN after completing HA onboarding)
docker compose up -d --build
```
- **Home Assistant:** `http://localhost:8123`
- **AURA 3D App:** `http://localhost:3000/`
- **2D CAD Studio:** `http://localhost:3000/cad/`

---

## 2. Export Your Data From the Laptop

When you are ready to move a customer's house (CAD plans, device mappings, homes) onto the Intel Mini PC:

```powershell
# Safe redacted bundle (no secrets/passwords):
npm run export:hub

# Full migration bundle for your own private transfer to the customer's hub:
node scripts/migrate-bundle.mjs export --include-secrets --out aura-customer.hub-bundle.json
```

> Transfer `--include-secrets` bundles securely (USB drive / encrypted share) and delete temporary copies afterward. Never commit `.env` or `*.hub-bundle.json` to Git.

---

## 3. Replace the Laptop With the Intel Mini PC (Zero Code Changes)

### Path A — Home Assistant OS Appliance (Recommended for Paying Customers)
1. Flash **Home Assistant OS (`x86_64`)** onto the Intel Mini PC's SSD and enable BIOS **Restore on AC Power Loss = Always On**.
2. Plug in **Ethernet**, **Zigbee dongle** (on a 1m USB extension cable), and **Mini UPS**.
3. Complete HA onboarding, pair **ZHA / Shelly** devices, install **Tailscale** (remote maintenance) and **Nabu Casa** (customer remote + voice).
4. Install the **AURA Smart Home Add-on** (`ha-addon/`) with the same `admin_token` and `home_id`.
5. Restore your exported bundle or upload the customer's `_blueprint.json` and click **Save Mappings to Hub**.

### Path B — Linux Intel Mini PC With Identical Docker Compose Stack
1. Install Debian/Ubuntu + Docker on the Intel Mini PC.
2. Clone `SMART_HOME` and copy `.env` + your exported bundle from the laptop.
3. Import data and launch the exact same containers:
   ```bash
   node scripts/migrate-bundle.mjs import aura-customer.hub-bundle.json
   # Uncomment /dev/ttyACM0 in docker-compose.yml if using a USB Zigbee dongle
   docker compose up -d --build
   ```

The Intel PC is now live running the **exact same AURA app, API, and Home Assistant bridge** you tested on your laptop.
