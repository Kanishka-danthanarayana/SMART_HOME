# AURA Smart Home — Commercial Deployment Guide (Intel N100 Mini PC / Raspberry Pi 5)

This guide covers the standardized, reliable, profitable deployment stack for customer homes.

---

## 1. Approved Hub Hardware Tiers

Choose **one** of the two approved hardware kits for every customer install:

| Tier | Hardware Kit | Best For |
|---|---|---|
| **Standard Pro (Recommended)** | **Intel N100 Mini PC** (8–16 GB RAM, M.2 NVMe SSD) + **Mini DC UPS** | Large homes, future CCTV/Frigate NVR, max endurance, BIOS *Auto-Boot on Power Loss* |
| **Compact / Pi Tier** | **Raspberry Pi 5** + **Fanless Aluminum Case** + **Official 27W PSU** + **USB/NVMe SSD** + **Mini DC UPS** | Small-to-medium homes (lights, fans, ACs, sensors) |

> **Never deploy microSD-only hubs or unsupported boards** for paying customers. Always connect the hub via wired Ethernet and place the Zigbee coordinator on a short USB extension cable (or use a PoE coordinator like `SLZB-06`).

---

## 2. Standard 230V Device Stack
- **Wired Wall Switches / Behind-Switch Relays:** **Shelly Plus / Gen3 / Pro DIN-rail** (preserves 100% manual physical wall switch operation even if Wi-Fi & the hub are offline).
- **Wireless Switches & Battery Sensors:** **Zigbee** (Aqara / Sonoff) via Home Assistant **ZHA** (default) or **Zigbee2MQTT** when a specific device requires it. *(Never run ZHA and Zigbee2MQTT against the same coordinator simultaneously.)*
- **Safety:** All mains-voltage (230V) wiring and testing must be performed by a **licensed electrician**.

---

## 3. Home Assistant OS & AURA Add-on Setup (Bench Prep)

1. Flash **Home Assistant OS** onto the hub's **NVMe/USB SSD** (use `x86-64` image for Intel N100, `Raspberry Pi 5` image for Pi 5).
2. On Intel N100 BIOS, enable **AC Power Recovery / Restore on AC Power Loss = Always On**.
3. Complete initial HA onboarding with your installer admin account; create a separate **non-admin homeowner account**.
4. Install and configure:
   - **ZHA** (pair Zigbee coordinator + label devices by room).
   - **Shelly** integration (auto-discovers local Shelly devices — no cloud required).
   - **Tailscale** add-on (tagged for your installer tailnet for secure remote diagnostics).
   - **AURA Smart Home Add-on** (`ha-addon/`):
     - Set a strong unique `admin_token` (required — server fails closed without it).
     - Set `home_id` (e.g., `home_silva_01`).
     - Set `hardware_profile` (`intel_n100_mini_pc` or `raspberry_pi_5`).
5. **Security Rule:** Home Assistant tokens stay inside the hub server/add-on (`SUPERVISOR_TOKEN` / `HA_TOKEN`). Never paste a long-lived HA token into browser JS, exports, or customer PDFs.

### Running Standalone (Development / Custom Server)
```bash
export ADMIN_TOKEN="replace-with-strong-random-secret"
export HA_BASE_URL="http://192.168.1.50:8123"
export HA_TOKEN="replace-with-long-lived-ha-token"
export HARDWARE_PROFILE="intel_n100_mini_pc" # or raspberry_pi_5
npm run build:pages
npm run server
```

---

## 4. Remote Access & Recurring Care Plan
- **Customer Remote Access & Voice Control:** Enable **Home Assistant Cloud (Nabu Casa)** and bundle it into the customer's annual **Care Plan**. No VPN app needed on the homeowner's phone, and Google/Alexa/Siri work natively.
- **Installer Maintenance Access:** Use **Tailscale** (per-site ACL tags) to inspect uptime, backups, and apply updates remotely. Do **not** expose HA admin UI or port 3000 directly to the public internet.
- **Freeze-and-Test Update Policy:** Disable automatic updates on client homes. Test HA Core/Add-on updates on your office bench hub first.
- **Encrypted Off-Site Backups:** Schedule daily/weekly encrypted backups to off-site cloud storage; test restore quarterly.

---

## 5. Commissioning & Handover 4-Point Acceptance Test

Before collecting the final 40–50% balance:
1. **AURA 3D → Physical:** Tap each mapped light/fan in AURA 3D → physical device switches and UI shows **Confirmed** (never leave stuck on `Pending`).
2. **Physical → AURA 3D:** Flip the physical wall switch → AURA 3D model updates live via WebSocket.
3. **Internet Cut Test:** Unplug the WAN cable from the router → physical wall switches and local Wi-Fi control still operate.
4. **Power Recovery Test:** Power-cycle the hub (off mini UPS) → hub auto-boots cleanly and reconnects to Zigbee/Shelly devices automatically.

---

## 6. Automated Verification Tests
```bash
node --test server/tests/homeAssistantAdapter.test.js server/tests/serverSecurityAndFlow.test.js
npm run build:pages
```
