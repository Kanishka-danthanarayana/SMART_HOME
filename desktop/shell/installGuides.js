/**
 * Visual Smart-Device Installation & Wiring Picture Guides.
 *
 * MASTER NAMING & COLOR CONVENTION (identical across every diagram):
 *   Box Roles:
 *     - AURA Hub               : Champagne Gold (#f0cb78)
 *     - Home Router            : Sky Blue       (#38bdf8)
 *     - Zigbee Coordinator     : Cyan           (#22d3ee)
 *     - Mini DC UPS            : Emerald        (#34d399)
 *     - 230V DB / MCB          : Slate          (#64748b)
 *     - Smart Control Modules  : Violet         (#a78bfa)
 *     - End Appliances         : Warm Amber     (#fbbf24)
 *
 *   Wires / Signal Lines:
 *     - 230V Live (L)          : Brown          (#c2600a)
 *     - 230V Neutral (N)       : Blue           (#3b82f6)
 *     - Switched Live / SW     : Gold           (#f0cb78)
 *     - Earth (PE)             : Green dashed   (#22c55e)
 *     - DC Power (+DC / −DC)   : Red (#ef4444) / Emerald (#34d399)
 *     - Wired Data (LAN / USB) : Sky Blue       (#38bdf8)
 *     - Wireless (Zigbee/WiFi/IR): Cyan dashed  (#22d3ee)
 */
window.AURA_INSTALL_GUIDES = [
  {
    id: 'bulb',
    label: 'Light / Bulb',
    hardware: 'Smart Light Relay (Shelly Plus 1 / Mini Gen3 OR SONOFF ZBMINIR2 / ZBMINIL2)',
    warning: 'Switch OFF the 230V DB / MCB circuit and verify dead with a voltage tester before opening any wall switch box. Mains 230V work must be performed by a licensed electrician.',
    steps: [
      'Turn OFF the lighting circuit at the 230V DB / MCB and test the switch box with a voltage tester.',
      'Check if a Neutral (Blue) wire is present inside the back-box (use ZBMINIR2 / Shelly for Neutral, or ZBMINIL2 for No-Neutral).',
      'Wire 230V Live (Brown) to L IN, Neutral (Blue) to N, and Light / Bulb live wire to O OUT.',
      'Keep the existing physical wall switch connected to SW / S1 so the Light / Bulb always works manually even without Wi-Fi or the AURA Hub.',
      'Tuck the Smart Light Relay neatly behind the switch plate, close up, restore power, pair with the AURA Hub, and test both the wall switch and app.',
    ],
    svg: `
      <svg viewBox="0 0 680 220" class="guide-svg" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="680" height="220" rx="12" fill="#090d16"/>
        <!-- 230V DB / MCB (Slate) -->
        <rect x="24" y="64" width="116" height="104" rx="10" fill="#141a29" stroke="#64748b" stroke-width="2"/>
        <text x="82" y="90" text-anchor="middle" fill="#e2e8f0" font-size="11.5" font-weight="700">230V DB / MCB</text>
        <text x="82" y="106" text-anchor="middle" fill="#fb7185" font-size="9.5" font-weight="600">TURN OFF FIRST</text>
        <circle cx="140" cy="124" r="5" fill="#c2600a"/>
        <circle cx="140" cy="150" r="5" fill="#3b82f6"/>
        <text x="128" y="128" text-anchor="end" fill="#fdba74" font-size="10">L</text>
        <text x="128" y="154" text-anchor="end" fill="#93c5fd" font-size="10">N</text>

        <!-- Smart Light Relay (Violet) -->
        <rect x="250" y="58" width="180" height="118" rx="12" fill="#1a1829" stroke="#a78bfa" stroke-width="2"/>
        <text x="340" y="80" text-anchor="middle" fill="#c4b5fd" font-size="12" font-weight="700">Smart Light Relay</text>
        <text x="340" y="95" text-anchor="middle" fill="#94a3b8" font-size="9.5">Behind Wall Switch (Shelly / ZBMINIR2)</text>
        <circle cx="250" cy="124" r="5" fill="#c2600a"/><text x="262" y="128" fill="#fdba74" font-size="10" font-weight="700">L IN</text>
        <circle cx="250" cy="150" r="5" fill="#3b82f6"/><text x="262" y="154" fill="#93c5fd" font-size="10" font-weight="700">N</text>
        <circle cx="340" cy="176" r="5" fill="#f0cb78"/><text x="340" y="166" text-anchor="middle" fill="#fde68a" font-size="10" font-weight="700">SW / S1</text>
        <circle cx="430" cy="124" r="5" fill="#f0cb78"/><text x="418" y="128" text-anchor="end" fill="#fde68a" font-size="10" font-weight="700">O OUT</text>
        <circle cx="430" cy="150" r="5" fill="#3b82f6"/><text x="418" y="154" text-anchor="end" fill="#93c5fd" font-size="10" font-weight="700">N</text>

        <!-- Physical Wall Switch -->
        <rect x="280" y="190" width="120" height="22" rx="6" fill="#0f172a" stroke="#f0cb78" stroke-width="1.5"/>
        <text x="340" y="205" text-anchor="middle" fill="#fde68a" font-size="9.5" font-weight="600">Physical Wall Switch</text>
        <line x1="340" y1="176" x2="340" y2="190" stroke="#f0cb78" stroke-width="3"/>
        <line x1="205" y1="124" x2="205" y2="201" stroke="#c2600a" stroke-width="2.5"/>
        <line x1="205" y1="201" x2="280" y2="201" stroke="#c2600a" stroke-width="2.5"/>

        <!-- Wires DB -> Relay -->
        <line x1="140" y1="124" x2="250" y2="124" stroke="#c2600a" stroke-width="3.5"/>
        <line x1="140" y1="150" x2="250" y2="150" stroke="#3b82f6" stroke-width="3.5"/>

        <!-- Light / Bulb (Warm Amber) -->
        <rect x="528" y="70" width="126" height="96" rx="12" fill="#1e1a12" stroke="#fbbf24" stroke-width="2"/>
        <circle cx="591" cy="108" r="18" fill="#fde047" opacity="0.92"/>
        <rect x="584" y="124" width="14" height="10" rx="2" fill="#94a3b8"/>
        <text x="591" y="152" text-anchor="middle" fill="#fde68a" font-size="11" font-weight="700">Light / Bulb</text>
        <line x1="430" y1="124" x2="528" y2="124" stroke="#f0cb78" stroke-width="3.5"/>
        <line x1="430" y1="150" x2="528" y2="150" stroke="#3b82f6" stroke-width="3.5"/>

        <!-- Wireless to AURA Hub (Cyan dashed + Gold label) -->
        <path d="M326 48 Q340 38 354 48" fill="none" stroke="#22d3ee" stroke-width="2" stroke-dasharray="3 2"/>
        <path d="M318 41 Q340 27 362 41" fill="none" stroke="#22d3ee" stroke-width="2" opacity="0.7" stroke-dasharray="3 2"/>
        <text x="340" y="22" text-anchor="middle" fill="#f0cb78" font-size="10" font-weight="700">AURA Hub</text>
      </svg>
    `,
  },
  {
    id: 'strip',
    label: 'LED Strip',
    hardware: '12V/24V DC LED Driver + Smart LED Controller (Gledopto / Shelly RGBW)',
    warning: 'Match the LED Driver voltage (12V vs 24V DC) to the LED Strip rating and size the wattage with at least 20% headroom.',
    steps: [
      'Mount the 12V/24V DC LED Driver in an accessible ventilated ceiling cove or service hatch.',
      'Connect 230V Live (Brown) and Neutral (Blue) from the 230V DB / MCB to the LED Driver AC input.',
      'Connect the LED Driver DC output (+ / -) to the Smart LED Controller DC input (observe polarity).',
      'Connect the LED Strip wires (V+, R/G/B/W or +/-) to the Smart LED Controller output terminals.',
      'Pair the Smart LED Controller with the AURA Hub and test dimming and scenes in AURA 3D.',
    ],
    svg: `
      <svg viewBox="0 0 680 210" class="guide-svg" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="680" height="210" rx="12" fill="#090d16"/>
        <!-- 230V DB / MCB (Slate) -->
        <rect x="24" y="64" width="114" height="90" rx="10" fill="#141a29" stroke="#64748b" stroke-width="2"/>
        <text x="81" y="102" text-anchor="middle" fill="#e2e8f0" font-size="11.5" font-weight="700">230V DB / MCB</text>
        <text x="81" y="120" text-anchor="middle" fill="#94a3b8" font-size="10">AC Supply</text>

        <!-- LED Driver (Violet) -->
        <rect x="196" y="56" width="136" height="106" rx="10" fill="#1a1829" stroke="#a78bfa" stroke-width="2"/>
        <text x="264" y="88" text-anchor="middle" fill="#c4b5fd" font-size="11.5" font-weight="700">LED Driver</text>
        <text x="264" y="106" text-anchor="middle" fill="#e2e8f0" font-size="10">230V AC → 12/24V DC</text>
        <text x="264" y="126" text-anchor="middle" fill="#94a3b8" font-size="9.5">20% Wattage Headroom</text>

        <!-- Smart LED Controller (Violet) -->
        <rect x="394" y="56" width="134" height="106" rx="10" fill="#1a1829" stroke="#a78bfa" stroke-width="2"/>
        <text x="461" y="88" text-anchor="middle" fill="#c4b5fd" font-size="11" font-weight="700">Smart LED Controller</text>
        <text x="461" y="106" text-anchor="middle" fill="#94a3b8" font-size="9.5">Dimmer / CCT / RGBW</text>
        <text x="461" y="128" text-anchor="middle" fill="#6ee7b7" font-size="9.5">Check + / − Polarity</text>

        <!-- LED Strip (Warm Amber) -->
        <rect x="576" y="70" width="82" height="78" rx="10" fill="#1e1a12" stroke="#fbbf24" stroke-width="2"/>
        <rect x="588" y="88" width="58" height="10" rx="5" fill="#fde047"/>
        <circle cx="598" cy="93" r="2.2" fill="#fff"/><circle cx="610" cy="93" r="2.2" fill="#fff"/><circle cx="622" cy="93" r="2.2" fill="#fff"/><circle cx="634" cy="93" r="2.2" fill="#fff"/>
        <text x="617" y="124" text-anchor="middle" fill="#fde68a" font-size="10.5" font-weight="700">LED Strip</text>
        <text x="617" y="138" text-anchor="middle" fill="#94a3b8" font-size="9">Cove / Profile</text>

        <!-- AC Lines -->
        <line x1="138" y1="96" x2="196" y2="96" stroke="#c2600a" stroke-width="3.5"/>
        <line x1="138" y1="122" x2="196" y2="122" stroke="#3b82f6" stroke-width="3.5"/>
        <text x="167" y="89" text-anchor="middle" fill="#fdba74" font-size="9.5">L</text>
        <text x="167" y="136" text-anchor="middle" fill="#93c5fd" font-size="9.5">N</text>

        <!-- DC Lines (Red +DC / Emerald −DC) -->
        <line x1="332" y1="96" x2="394" y2="96" stroke="#ef4444" stroke-width="3.5"/>
        <line x1="332" y1="122" x2="394" y2="122" stroke="#34d399" stroke-width="3.5"/>
        <text x="363" y="89" text-anchor="middle" fill="#fca5a5" font-size="9.5">+DC</text>
        <text x="363" y="136" text-anchor="middle" fill="#6ee7b7" font-size="9.5">−DC</text>

        <!-- Switched Output Lines (Gold) -->
        <line x1="528" y1="96" x2="576" y2="96" stroke="#f0cb78" stroke-width="3"/>
        <line x1="528" y1="112" x2="576" y2="112" stroke="#f0cb78" stroke-width="2.5" opacity="0.8"/>
        <line x1="528" y1="128" x2="576" y2="128" stroke="#f0cb78" stroke-width="2.5" opacity="0.6"/>

        <path d="M447 44 Q461 34 475 44" fill="none" stroke="#22d3ee" stroke-width="2" stroke-dasharray="3 2"/>
        <text x="461" y="24" text-anchor="middle" fill="#f0cb78" font-size="10" font-weight="700">AURA Hub</text>
      </svg>
    `,
  },
  {
    id: 'fan',
    label: 'Ceiling Fan',
    hardware: 'Smart Fan Controller (or 10A/16A ON/OFF Relay with existing wall regulator)',
    warning: 'NEVER connect a standard LED light dimmer to a Ceiling Fan motor — it will overheat and permanently damage the motor or dimmer.',
    steps: [
      'Turn OFF the Ceiling Fan circuit at the 230V DB / MCB and verify dead.',
      'For simple ON/OFF control (keeping the existing wall regulator), install a 10A/16A relay behind the wall switch.',
      'For smart speed control, install a dedicated Smart Fan Controller (do NOT wire a standard wall regulator in series — remove or bypass the old dimmer).',
      'Connect 230V Live (L), Neutral (N), and Earth (PE — Green/Yellow) properly to the Ceiling Fan body.',
      'Restore power, pair with the AURA Hub, and test all speeds plus the physical wall switch.',
    ],
    svg: `
      <svg viewBox="0 0 680 215" class="guide-svg" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="680" height="215" rx="12" fill="#090d16"/>
        <!-- 230V DB / MCB (Slate) -->
        <rect x="24" y="64" width="114" height="96" rx="10" fill="#141a29" stroke="#64748b" stroke-width="2"/>
        <text x="81" y="102" text-anchor="middle" fill="#e2e8f0" font-size="11.5" font-weight="700">230V DB / MCB</text>
        <text x="81" y="120" text-anchor="middle" fill="#fb7185" font-size="9.5" font-weight="600">NO LIGHT DIMMER!</text>

        <!-- Smart Fan Controller (Violet) -->
        <rect x="220" y="56" width="194" height="114" rx="12" fill="#1a1829" stroke="#a78bfa" stroke-width="2"/>
        <text x="317" y="84" text-anchor="middle" fill="#c4b5fd" font-size="11.5" font-weight="700">Smart Fan Controller</text>
        <text x="317" y="101" text-anchor="middle" fill="#94a3b8" font-size="9.5">Dedicated Inductive Motor Rating</text>
        <text x="317" y="126" text-anchor="middle" fill="#e2e8f0" font-size="10">L / N In  →  Ceiling Fan Out</text>
        <text x="317" y="148" text-anchor="middle" fill="#fde68a" font-size="9.5">Keep Physical Switch on SW / S1</text>

        <!-- Ceiling Fan (Warm Amber) -->
        <rect x="514" y="60" width="138" height="110" rx="12" fill="#1e1a12" stroke="#fbbf24" stroke-width="2"/>
        <circle cx="583" cy="106" r="10" fill="#fde047"/>
        <ellipse cx="551" cy="106" rx="22" ry="5" fill="#e2e8f0"/>
        <ellipse cx="615" cy="106" rx="22" ry="5" fill="#e2e8f0"/>
        <ellipse cx="583" cy="84" rx="6" ry="14" fill="#cbd5e1"/>
        <text x="583" y="150" text-anchor="middle" fill="#fde68a" font-size="11" font-weight="700">Ceiling Fan</text>

        <!-- Wires -->
        <line x1="138" y1="92" x2="220" y2="92" stroke="#c2600a" stroke-width="3.5"/>
        <line x1="138" y1="118" x2="220" y2="118" stroke="#3b82f6" stroke-width="3.5"/>
        <line x1="414" y1="92" x2="514" y2="92" stroke="#f0cb78" stroke-width="3.5"/>
        <line x1="414" y1="118" x2="514" y2="118" stroke="#3b82f6" stroke-width="3.5"/>
        <path d="M138 146 L180 182 L470 182 L514 146" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-dasharray="6 4"/>
        <text x="317" y="198" text-anchor="middle" fill="#86efac" font-size="9.5">Earth (PE — Green/Yellow) straight to Ceiling Fan Body</text>

        <path d="M303 44 Q317 34 331 44" fill="none" stroke="#22d3ee" stroke-width="2" stroke-dasharray="3 2"/>
        <text x="317" y="24" text-anchor="middle" fill="#f0cb78" font-size="10" font-weight="700">AURA Hub</text>
      </svg>
    `,
  },
  {
    id: 'ac',
    label: 'Air Conditioner (AC)',
    hardware: 'Smart IR Blaster (Broadlink RM4 / Zigbee IR) + Optional 20A Power Monitor',
    warning: 'NEVER hard-cut 230V power to a running inverter Air Conditioner (AC) using a small 10A relay. Control temperature and ON/OFF safely via the Smart IR Blaster.',
    steps: [
      'Mount the Smart IR Blaster on a wall, shelf, or ceiling edge with a clear line-of-sight (2–6m) to the Air Conditioner (AC) indoor unit.',
      'Power the Smart IR Blaster using a reliable 5V USB adapter (do not rely on weak coin batteries).',
      'Learn or select the exact Air Conditioner (AC) remote profile inside the AURA Hub (SmartIR / Broadlink / native Wi-Fi integration).',
      'Optional: add a 16A/20A heavy-duty DIN power monitor in the 230V DB / MCB solely to track kWh energy usage (leave switched ON).',
      'Test Cooling, Fan Speed, 22°C–26°C setpoints, and OFF feedback in AURA 3D.',
    ],
    svg: `
      <svg viewBox="0 0 680 210" class="guide-svg" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="680" height="210" rx="12" fill="#090d16"/>
        <!-- AURA Hub (Champagne Gold) -->
        <rect x="26" y="70" width="126" height="82" rx="10" fill="#1b1812" stroke="#f0cb78" stroke-width="2.5"/>
        <text x="89" y="106" text-anchor="middle" fill="#f0cb78" font-size="12" font-weight="700">AURA Hub</text>
        <text x="89" y="124" text-anchor="middle" fill="#94a3b8" font-size="9.5">22°C / Cool / Off</text>

        <!-- Smart IR Blaster (Violet) -->
        <rect x="252" y="72" width="136" height="78" rx="12" fill="#1a1829" stroke="#a78bfa" stroke-width="2"/>
        <circle cx="320" cy="96" r="10" fill="#22d3ee"/>
        <text x="320" y="124" text-anchor="middle" fill="#c4b5fd" font-size="11" font-weight="700">Smart IR Blaster</text>
        <text x="320" y="139" text-anchor="middle" fill="#94a3b8" font-size="9">5V USB Powered</text>

        <!-- Air Conditioner (AC) (Warm Amber) -->
        <rect x="498" y="60" width="154" height="68" rx="10" fill="#1e1a12" stroke="#fbbf24" stroke-width="2"/>
        <rect x="514" y="108" width="122" height="8" rx="3" fill="#475569"/>
        <text x="575" y="88" text-anchor="middle" fill="#fde68a" font-size="11" font-weight="700">Air Conditioner (AC)</text>
        <text x="575" y="101" text-anchor="middle" fill="#94a3b8" font-size="9.5">Inverter Safe (No Power Cut)</text>

        <!-- 230V DB / MCB Optional Monitor (Slate) -->
        <rect x="498" y="150" width="154" height="40" rx="8" fill="#141a29" stroke="#64748b" stroke-width="1.5"/>
        <text x="575" y="174" text-anchor="middle" fill="#cbd5e1" font-size="9.5">230V DB / MCB (20A Monitor)</text>

        <!-- Wireless Links (Cyan dashed) -->
        <line x1="152" y1="111" x2="252" y2="111" stroke="#22d3ee" stroke-width="2.5" stroke-dasharray="5 4"/>
        <text x="202" y="102" text-anchor="middle" fill="#67e8f9" font-size="9.5">Zigbee / Wi-Fi</text>

        <line x1="388" y1="96" x2="498" y2="96" stroke="#22d3ee" stroke-width="3" stroke-dasharray="3 4"/>
        <text x="443" y="86" text-anchor="middle" fill="#67e8f9" font-size="9.5">Clear IR Line-of-Sight</text>
        <text x="443" y="114" text-anchor="middle" fill="#94a3b8" font-size="9">2–6 meters</text>
      </svg>
    `,
  },
  {
    id: 'tv',
    label: 'Smart TV',
    hardware: 'Local Smart TV Integration (LG webOS / Samsung / Android TV) + Optional Power Monitor Plug',
    warning: 'Prefer Ethernet or strong 5GHz Wi-Fi on the Smart TV and reserve a static IP in the Home Router so the AURA Hub never loses connection to it.',
    steps: [
      'Connect the Smart TV via Cat6 LAN (best) or Wi-Fi to the same Home Router as the AURA Hub.',
      'Reserve a static IP address for the Smart TV in the Home Router DHCP settings.',
      'Enable local control / Wake-on-LAN in the Smart TV settings and add it to the AURA Hub.',
      'For older non-smart TVs, reuse the room’s Smart IR Blaster for Power/Volume and add a 13A Power Monitor Plug to detect ON/OFF wattage.',
      'Verify power toggle and live state feedback in AURA 3D.',
    ],
    svg: `
      <svg viewBox="0 0 680 200" class="guide-svg" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="680" height="200" rx="12" fill="#090d16"/>
        <!-- Home Router (Sky Blue) -->
        <rect x="28" y="62" width="128" height="80" rx="10" fill="#101c28" stroke="#38bdf8" stroke-width="2"/>
        <text x="92" y="98" text-anchor="middle" fill="#7dd3fc" font-size="11.5" font-weight="700">Home Router</text>
        <text x="92" y="116" text-anchor="middle" fill="#94a3b8" font-size="9.5">Static DHCP IP</text>

        <!-- AURA Hub (Champagne Gold) -->
        <rect x="242" y="62" width="144" height="80" rx="10" fill="#1b1812" stroke="#f0cb78" stroke-width="2.5"/>
        <text x="314" y="98" text-anchor="middle" fill="#f0cb78" font-size="12" font-weight="700">AURA Hub</text>
        <text x="314" y="116" text-anchor="middle" fill="#94a3b8" font-size="9.5">Local TV Integration</text>

        <!-- Smart TV (Warm Amber) -->
        <rect x="492" y="48" width="156" height="96" rx="8" fill="#1e1a12" stroke="#fbbf24" stroke-width="2.5"/>
        <text x="570" y="92" text-anchor="middle" fill="#fde68a" font-size="12.5" font-weight="700">Smart TV</text>
        <text x="570" y="110" text-anchor="middle" fill="#94a3b8" font-size="9.5">Wake-on-LAN / IR Fallback</text>
        <rect x="540" y="144" width="60" height="8" rx="2" fill="#fbbf24"/>

        <!-- Optional Plug (Violet) -->
        <rect x="492" y="162" width="156" height="26" rx="6" fill="#1a1829" stroke="#a78bfa" stroke-width="1.5"/>
        <text x="570" y="179" text-anchor="middle" fill="#c4b5fd" font-size="9.5">Optional 13A Power Monitor Plug</text>

        <!-- Wired Data (Sky Blue) -->
        <line x1="156" y1="102" x2="242" y2="102" stroke="#38bdf8" stroke-width="3.5"/>
        <text x="199" y="93" text-anchor="middle" fill="#7dd3fc" font-size="9.5">Cat6 LAN</text>

        <!-- Wireless / LAN link (Cyan dashed) -->
        <line x1="386" y1="102" x2="492" y2="102" stroke="#22d3ee" stroke-width="3" stroke-dasharray="6 4"/>
        <text x="439" y="93" text-anchor="middle" fill="#67e8f9" font-size="9.5">LAN / Wi-Fi / IR</text>
      </svg>
    `,
  },
  {
    id: 'hub',
    label: 'AURA Hub & Zigbee Coordinator',
    hardware: 'AURA Hub (Intel Mini PC or Raspberry Pi 5 + SSD) + Mini DC UPS + Zigbee Coordinator (SONOFF ZBDongle-E / SLZB-06)',
    warning: 'ALWAYS connect a USB Zigbee Coordinator via a 1m–1.5m USB 2.0 extension cable — plugging directly into a USB 3.0 port causes RF noise and dropped devices.',
    steps: [
      'Place the Home Router, Mini DC UPS, and AURA Hub in a cool, ventilated central spot (avoid sealed metal 230V DB / MCB enclosures).',
      'Connect the AURA Hub to the Home Router with a Cat6 LAN cable (never rely on Wi-Fi for the AURA Hub).',
      'Power the AURA Hub through the Mini DC UPS so brief power cuts never corrupt storage or disconnect the home.',
      'Connect the Zigbee Coordinator via a 1m USB 2.0 extension cable positioned vertically away from the Home Router antennas (or use a PoE SLZB-06 for large multi-story concrete houses).',
      'Pair mains-powered Smart Light Relays and controllers FIRST from nearest to farthest room to build a rock-solid Zigbee mesh.',
    ],
    svg: `
      <svg viewBox="0 0 680 210" class="guide-svg" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="680" height="210" rx="12" fill="#090d16"/>
        <!-- Home Router (Sky Blue) -->
        <rect x="24" y="34" width="142" height="66" rx="10" fill="#101c28" stroke="#38bdf8" stroke-width="2"/>
        <text x="95" y="65" text-anchor="middle" fill="#7dd3fc" font-size="11.5" font-weight="700">Home Router</text>
        <text x="95" y="81" text-anchor="middle" fill="#94a3b8" font-size="9">Home LAN + Internet</text>

        <!-- Mini DC UPS (Emerald) -->
        <rect x="24" y="128" width="142" height="58" rx="10" fill="#0e1f1a" stroke="#34d399" stroke-width="2"/>
        <text x="95" y="155" text-anchor="middle" fill="#6ee7b7" font-size="11" font-weight="700">Mini DC UPS</text>
        <text x="95" y="171" text-anchor="middle" fill="#94a3b8" font-size="9">Power-Cut Protection</text>

        <!-- AURA Hub (Champagne Gold) -->
        <rect x="250" y="54" width="180" height="106" rx="12" fill="#1b1812" stroke="#f0cb78" stroke-width="2.5"/>
        <text x="340" y="90" text-anchor="middle" fill="#f0cb78" font-size="13" font-weight="700">AURA Hub</text>
        <text x="340" y="109" text-anchor="middle" fill="#e2e8f0" font-size="10">Intel Mini PC / Pi 5 + SSD</text>
        <text x="340" y="128" text-anchor="middle" fill="#94a3b8" font-size="9.5">Home Assistant OS + AURA</text>

        <!-- Zigbee Coordinator (Cyan) -->
        <rect x="526" y="64" width="128" height="84" rx="10" fill="#0f2026" stroke="#22d3ee" stroke-width="2"/>
        <text x="590" y="99" text-anchor="middle" fill="#67e8f9" font-size="10.5" font-weight="700">Zigbee Coordinator</text>
        <text x="590" y="116" text-anchor="middle" fill="#94a3b8" font-size="9.5">ZBDongle-E / SLZB-06</text>
        <text x="590" y="132" text-anchor="middle" fill="#a7f3d0" font-size="9">Vertical • Open Air</text>

        <!-- Wired Data: Cat6 LAN (Sky Blue) -->
        <line x1="166" y1="68" x2="250" y2="86" stroke="#38bdf8" stroke-width="3.5"/>
        <text x="208" y="68" text-anchor="middle" fill="#7dd3fc" font-size="9.5">Cat6 LAN</text>

        <!-- DC Power (Emerald) -->
        <line x1="166" y1="156" x2="250" y2="132" stroke="#34d399" stroke-width="3.5"/>
        <text x="210" y="160" text-anchor="middle" fill="#6ee7b7" font-size="9.5">DC Power</text>

        <!-- Wired Data: USB 2.0 Ext (Sky Blue) -->
        <line x1="430" y1="106" x2="526" y2="106" stroke="#38bdf8" stroke-width="3.5"/>
        <text x="478" y="96" text-anchor="middle" fill="#7dd3fc" font-size="9.5">1m USB 2.0 Ext.</text>
      </svg>
    `,
  },
];
