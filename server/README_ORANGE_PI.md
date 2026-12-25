# Orange Pi Zero 3W Deployment Guide

## 1. Hardware Connections
- **PWR IN (Left USB-C):** 5V 3A Power Supply
- **TYPEC (Middle USB-C):** USB-C to RJ45 Ethernet + 3x USB 2.0 Hub
- **RJ45 Port:** Ethernet cable to customer's Wi-Fi Router
- **USB 2.0 Port:** Sonoff ZBDongle-E (on USB extension cable)

## 2. Software Setup on Orange Pi Zero 3W (Debian / Armbian)
1. Install **Mosquitto** (`sudo apt install -y mosquitto mosquitto-clients`).
2. Install **Zigbee2MQTT** with `adapter: ember` (for `ZBDongle-E`) in `configuration.yaml`:
   ```yaml
   serial:
     port: /dev/ttyACM0
     adapter: ember
   mqtt:
     server: mqtt://localhost:1883
   ```
3. Build the AURA app (`npm run build`), install bridge deps (`cd server && npm install`), and run `node server/index.js` on port `3000`.
4. Install **Cloudflared** and point `home01.yourbrand.com` to `http://localhost:3000` (free \$0/month remote access!).
5. On the customer's phone, open `https://home01.yourbrand.com` → **Add to Home Screen** (installs as a full-screen PWA app), open **Installer Mode**, and set Hub WebSocket URL to `wss://home01.yourbrand.com/ws`.
