/**
 * Widescreen Multi-Stage Technician Cartoon Storyboards for 6. Hub & Deploy (Steps 6.1 -> 6.6).
 * Real-Hub-First workflow: treats this PC as the real AURA Hub (swappable later to Intel PC / Pi).
 *
 * Strictly follows the MASTER NAMING & COLOR CONVENTION:
 *   - AURA Hub               : Champagne Gold (#f0cb78, fill #1b1812)
 *   - Home Router            : Sky Blue       (#38bdf8, fill #101c28)
 *   - Zigbee Coordinator     : Cyan           (#22d3ee, fill #0f2026)
 *   - Mini DC UPS            : Emerald        (#34d399, fill #0e1f1a)
 *   - Smart Control Modules  : Violet         (#a78bfa, fill #1a1829)
 *   - End Appliances         : Warm Amber     (#fbbf24, fill #1e1a12)
 *   - Wired LAN / USB        : Sky Blue       (#38bdf8)
 *   - Wireless / Wi-Fi / IR  : Cyan dashed    (#22d3ee)
 *
 * All keyframe/class names are prefixed per scene (s61_..s66_) so inline SVGs never collide.
 */
window.AURA_DEPLOY_ANIMATIONS = {
  // =========================================================================
  // 6.1 — INSTALL & BOOT HOME ASSISTANT ON AURA HUB (22s loop)
  // =========================================================================
  '6.1': `
    <svg viewBox="0 0 560 210" class="deploy-cartoon-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Technician installs Home Assistant OS onto AURA Hub, plugs Mini DC UPS, Home Router LAN, and Zigbee Coordinator, and verifies port 8123 is ready">
      <style>
        .s61_tech { animation: s61_walk 22s ease-in-out infinite; }
        .s61_leg_l { transform-box: fill-box; transform-origin: 50% 0%; animation: s61_step_l 0.9s ease-in-out infinite; }
        .s61_leg_r { transform-box: fill-box; transform-origin: 50% 0%; animation: s61_step_r 0.9s ease-in-out infinite; }
        .s61_arm { transform-box: fill-box; transform-origin: 20% 10%; animation: s61_arm 2.0s ease-in-out infinite; }
        .s61_blink { transform-box: fill-box; transform-origin: center; animation: s61_blink 5.0s infinite; }
        .s61_flash { transform-box: fill-box; transform-origin: 0% 50%; animation: s61_flash 22s ease-in-out infinite; }
        .s61_dc_line { stroke-dasharray: 90; animation: s61_dc_draw 22s linear infinite; }
        .s61_lan_line { stroke-dasharray: 120; animation: s61_lan_draw 22s linear infinite; }
        .s61_zig_wave { transform-box: fill-box; transform-origin: center; animation: s61_zig_on 22s ease-out infinite; }
        .s61_ready { transform-box: fill-box; transform-origin: center; animation: s61_ready_pop 22s ease-in-out infinite; }
        .s61_p1 { animation: s61_st1 22s linear infinite; }
        .s61_p2 { animation: s61_st2 22s linear infinite; }
        .s61_p3 { animation: s61_st3 22s linear infinite; }

        @keyframes s61_walk {
          0%, 8%   { transform: translate(86px, 108px); }
          28%, 40% { transform: translate(172px, 108px); }
          52%, 68% { transform: translate(316px, 108px); }
          78%, 94% { transform: translate(424px, 108px); }
          100%     { transform: translate(86px, 108px); }
        }
        @keyframes s61_step_l { 0%, 100% { transform: rotate(-10deg); } 50% { transform: rotate(12deg); } }
        @keyframes s61_step_r { 0%, 100% { transform: rotate(12deg); } 50% { transform: rotate(-10deg); } }
        @keyframes s61_arm { 0%, 100% { transform: rotate(-12deg); } 50% { transform: rotate(-36deg); } }
        @keyframes s61_blink { 0%, 45%, 52%, 100% { transform: scaleY(1); } 48% { transform: scaleY(0.1); } }
        @keyframes s61_flash {
          0%, 6% { transform: scaleX(0.06); fill: #38bdf8; }
          32% { transform: scaleX(0.55); fill: #f0cb78; }
          66%, 95% { transform: scaleX(1); fill: #34d399; }
          100% { transform: scaleX(0.06); fill: #38bdf8; }
        }
        @keyframes s61_dc_draw { 0%, 26% { stroke-dashoffset: 90; } 44%, 95% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: 90; } }
        @keyframes s61_lan_draw { 0%, 42% { stroke-dashoffset: 120; } 60%, 95% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: 120; } }
        @keyframes s61_zig_on {
          0%, 50% { opacity: 0; transform: scale(0.7); }
          62%, 82% { opacity: 0.95; transform: scale(1.12); }
          94%, 100% { opacity: 0; transform: scale(1.26); }
        }
        @keyframes s61_ready_pop {
          0%, 74% { opacity: 0; transform: scale(0.65); }
          80%, 95% { opacity: 1; transform: scale(1); }
          100% { opacity: 0; transform: scale(0.7); }
        }
        @keyframes s61_st1 { 0%, 33% { opacity: 1; } 34%, 100% { opacity: 0.35; } }
        @keyframes s61_st2 { 0%, 33% { opacity: 0.35; } 34%, 66% { opacity: 1; } 67%, 100% { opacity: 0.35; } }
        @keyframes s61_st3 { 0%, 66% { opacity: 0.35; } 67%, 98% { opacity: 1; } 100% { opacity: 0.35; } }
      </style>

      <rect width="560" height="210" fill="#090d16"/>
      <rect x="0" y="0" width="560" height="24" fill="#0e1422"/>
      <text x="14" y="16" fill="#f0cb78" font-size="9.5" font-weight="800" letter-spacing="0.06em">STEP 6.1 STORYBOARD — INSTALL HOME ASSISTANT ON AURA HUB</text>
      <rect x="0" y="156" width="560" height="26" fill="#0c1220"/>
      <line x1="0" y1="156" x2="560" y2="156" stroke="#1e293b" stroke-width="2"/>
      <rect x="26" y="142" width="508" height="8" rx="3" fill="#1e293b"/>

      <!-- Mini DC UPS (Emerald) -->
      <rect x="34" y="92" width="60" height="50" rx="8" fill="#0e1f1a" stroke="#34d399" stroke-width="2"/>
      <text x="64" y="108" text-anchor="middle" fill="#6ee7b7" font-size="7.4" font-weight="700">Mini DC UPS</text>
      <rect x="44" y="116" width="40" height="7" rx="2" fill="#34d399"/>
      <rect x="44" y="126" width="40" height="7" rx="2" fill="#34d399" opacity="0.8"/>

      <path d="M94 120 H164" fill="none" stroke="#34d399" stroke-width="3" class="s61_dc_line"/>
      <text x="129" y="113" text-anchor="middle" fill="#6ee7b7" font-size="6.8" font-weight="700">12V DC</text>

      <!-- AURA Hub with HA OS Install Bar -->
      <rect x="164" y="76" width="112" height="66" rx="10" fill="#1b1812" stroke="#f0cb78" stroke-width="2.2"/>
      <text x="220" y="93" text-anchor="middle" fill="#fde68a" font-size="9.5" font-weight="800">AURA Hub</text>
      <text x="220" y="104" text-anchor="middle" fill="#94a3b8" font-size="6.5">This PC (VM/Docker) / Intel / Pi</text>
      <rect x="178" y="113" width="84" height="9" rx="4.5" fill="#090d16" stroke="#334155" stroke-width="1"/>
      <rect x="179" y="114" width="82" height="7" rx="3.5" fill="#38bdf8" class="s61_flash"/>
      <text x="220" y="134" text-anchor="middle" fill="#7dd3fc" font-size="6.4" font-weight="700">Home Assistant OS</text>

      <!-- Ready Badge -->
      <g class="s61_ready">
        <rect x="162" y="38" width="116" height="24" rx="12" fill="#0e1f1a" stroke="#34d399" stroke-width="1.8"/>
        <text x="220" y="53" text-anchor="middle" fill="#6ee7b7" font-size="8" font-weight="800">HA :8123 READY ✓</text>
      </g>

      <!-- Zigbee Coordinator -->
      <line x1="276" y1="84" x2="310" y2="84" stroke="#38bdf8" stroke-width="2"/>
      <rect x="310" y="72" width="16" height="24" rx="3" fill="#0f2026" stroke="#22d3ee" stroke-width="1.8"/>
      <line x1="318" y1="72" x2="318" y2="54" stroke="#22d3ee" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M327 52 Q336 60 327 68" fill="none" stroke="#22d3ee" stroke-width="1.8" class="s61_zig_wave"/>
      <path d="M333 46 Q346 60 333 74" fill="none" stroke="#22d3ee" stroke-width="1.6" class="s61_zig_wave"/>
      <text x="318" y="42" text-anchor="middle" fill="#67e8f9" font-size="6.7" font-weight="700">Zigbee Coordinator</text>

      <!-- Home Router + Cat6 LAN -->
      <path d="M276 120 H360" fill="none" stroke="#38bdf8" stroke-width="3" class="s61_lan_line"/>
      <text x="318" y="113" text-anchor="middle" fill="#7dd3fc" font-size="6.8" font-weight="700">Cat6 LAN</text>
      <line x1="374" y1="92" x2="368" y2="70" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>
      <line x1="406" y1="92" x2="412" y2="70" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="360" y="92" width="60" height="50" rx="8" fill="#101c28" stroke="#38bdf8" stroke-width="2"/>
      <text x="390" y="111" text-anchor="middle" fill="#7dd3fc" font-size="7.3" font-weight="700">Home</text>
      <text x="390" y="121" text-anchor="middle" fill="#7dd3fc" font-size="7.3" font-weight="700">Router</text>

      <!-- Browser / VirtualBox Screen -->
      <rect x="444" y="84" width="80" height="50" rx="6" fill="#101c28" stroke="#38bdf8" stroke-width="2"/>
      <rect x="449" y="89" width="70" height="40" rx="3" fill="#090d16"/>
      <text x="484" y="102" text-anchor="middle" fill="#38bdf8" font-size="6.8" font-weight="800">:8123</text>
      <text x="484" y="113" text-anchor="middle" fill="#6ee7b7" font-size="6">Pair Relays</text>
      <text x="484" y="123" text-anchor="middle" fill="#fde68a" font-size="6">Onboarding ✓</text>
      <path d="M438 134 H530 L524 142 H444 Z" fill="#38bdf8"/>

      <!-- Walking Technician -->
      <g class="s61_tech">
        <rect x="-7" y="34" width="6" height="19" rx="3" fill="#334155" class="s61_leg_l"/>
        <rect x="2" y="34" width="6" height="19" rx="3" fill="#1e293b" class="s61_leg_r"/>
        <rect x="-10" y="12" width="21" height="24" rx="6" fill="#1e293b" stroke="#38bdf8" stroke-width="1.4"/>
        <g class="s61_arm">
          <rect x="8" y="14" width="14" height="5.5" rx="2.7" fill="#fde68a"/>
          <rect x="20" y="11" width="9" height="11" rx="2" fill="#090d16" stroke="#22d3ee" stroke-width="1.2"/>
        </g>
        <circle cx="0" cy="0" r="10" fill="#fde68a"/>
        <circle cx="-3.3" cy="-1" r="1.4" fill="#0f172a" class="s61_blink"/>
        <circle cx="3.3" cy="-1" r="1.4" fill="#0f172a" class="s61_blink"/>
        <path d="M-3.3 4 Q0 6.8 3.3 4" fill="none" stroke="#0f172a" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M-10.5 -4 A10.5 8.5 0 0 1 10.5 -4 Z" fill="#f0cb78"/>
        <rect x="-12.5" y="-5" width="25" height="3" rx="1.5" fill="#d9a645"/>
      </g>

      <rect x="0" y="182" width="560" height="28" fill="#0b101b"/>
      <line x1="0" y1="182" x2="560" y2="182" stroke="#1e293b" stroke-width="1"/>
      <g class="s61_p1"><rect x="14" y="188" width="166" height="16" rx="8" fill="#101c28" stroke="#38bdf8" stroke-width="1"/><text x="97" y="199" text-anchor="middle" fill="#bae6fd" font-size="7.8" font-weight="700">1. Install HA OS (VM/Docker/SSD)</text></g>
      <g class="s61_p2"><rect x="197" y="188" width="166" height="16" rx="8" fill="#0e1f1a" stroke="#34d399" stroke-width="1"/><text x="280" y="199" text-anchor="middle" fill="#a7f3d0" font-size="7.8" font-weight="700">2. Plug UPS, LAN &amp; Zigbee</text></g>
      <g class="s61_p3"><rect x="380" y="188" width="166" height="16" rx="8" fill="#1b1812" stroke="#f0cb78" stroke-width="1"/><text x="463" y="199" text-anchor="middle" fill="#fde68a" font-size="7.8" font-weight="700">3. Open :8123 &amp; Pair Devices</text></g>
    </svg>
  `,

  // =========================================================================
  // 6.2 — CREATE LONG-LIVED TOKEN & LINK AURA TO REAL HA (22s loop)
  // =========================================================================
  '6.2': `
    <svg viewBox="0 0 560 210" class="deploy-cartoon-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Technician creates a Long-Lived Access Token in Home Assistant Profile Security, carries it to AURA Studio, tests the connection, and sees real entities">
      <style>
        .s62_tech { animation: s62_walk 22s ease-in-out infinite; }
        .s62_leg_l { transform-box: fill-box; transform-origin: 50% 0%; animation: s62_step_l 0.9s ease-in-out infinite; }
        .s62_leg_r { transform-box: fill-box; transform-origin: 50% 0%; animation: s62_step_r 0.9s ease-in-out infinite; }
        .s62_blink { transform-box: fill-box; transform-origin: center; animation: s62_blink 5.0s infinite; }
        .s62_tok { animation: s62_tok_move 22s ease-in-out infinite; }
        .s62_link { stroke-dasharray: 7 4; animation: s62_beam 22s linear infinite; }
        .s62_ok { transform-box: fill-box; transform-origin: center; animation: s62_ok_pop 22s ease-in-out infinite; }
        .s62_p1 { animation: s62_st1 22s linear infinite; }
        .s62_p2 { animation: s62_st2 22s linear infinite; }
        .s62_p3 { animation: s62_st3 22s linear infinite; }

        @keyframes s62_walk {
          0%, 24%  { transform: translate(190px, 110px); }
          48%, 94% { transform: translate(365px, 110px); }
          100%     { transform: translate(190px, 110px); }
        }
        @keyframes s62_step_l { 0%, 100% { transform: rotate(-10deg); } 50% { transform: rotate(10deg); } }
        @keyframes s62_step_r { 0%, 100% { transform: rotate(10deg); } 50% { transform: rotate(-10deg); } }
        @keyframes s62_blink { 0%, 44%, 51%, 100% { transform: scaleY(1); } 47% { transform: scaleY(0.1); } }
        @keyframes s62_tok_move {
          0%, 14% { opacity: 0; transform: translate(0, 0); }
          22%, 30% { opacity: 1; transform: translate(10px, -6px); }
          52%, 62% { opacity: 1; transform: translate(185px, -6px); }
          68%, 100% { opacity: 0; transform: translate(210px, -6px); }
        }
        @keyframes s62_beam {
          0%, 60% { opacity: 0.15; stroke-dashoffset: 40; }
          70%, 96% { opacity: 1; stroke-dashoffset: 0; }
          100% { opacity: 0.15; }
        }
        @keyframes s62_ok_pop {
          0%, 72% { opacity: 0; transform: scale(0.65); }
          78%, 96% { opacity: 1; transform: scale(1); }
          100% { opacity: 0; transform: scale(0.7); }
        }
        @keyframes s62_st1 { 0%, 33% { opacity: 1; } 34%, 100% { opacity: 0.35; } }
        @keyframes s62_st2 { 0%, 33% { opacity: 0.35; } 34%, 66% { opacity: 1; } 67%, 100% { opacity: 0.35; } }
        @keyframes s62_st3 { 0%, 66% { opacity: 0.35; } 67%, 98% { opacity: 1; } 100% { opacity: 0.35; } }
      </style>

      <rect width="560" height="210" fill="#090d16"/>
      <rect x="0" y="0" width="560" height="24" fill="#0e1422"/>
      <text x="14" y="16" fill="#f0cb78" font-size="9.5" font-weight="800" letter-spacing="0.06em">STEP 6.2 STORYBOARD — CREATE TOKEN IN HOME ASSISTANT &amp; LINK AURA</text>
      <rect x="0" y="164" width="560" height="18" fill="#0c1220"/>
      <line x1="0" y1="164" x2="560" y2="164" stroke="#1e293b" stroke-width="2"/>

      <!-- Link line HA <-> AURA -->
      <path d="M168 102 Q280 56 392 102" fill="none" stroke="#22d3ee" stroke-width="2.2" class="s62_link"/>

      <!-- Home Assistant UI (Left) -->
      <rect x="26" y="70" width="142" height="84" rx="10" fill="#101c28" stroke="#38bdf8" stroke-width="2"/>
      <rect x="34" y="78" width="126" height="16" rx="4" fill="#090d16"/>
      <text x="97" y="89" text-anchor="middle" fill="#7dd3fc" font-size="7.4" font-weight="800">Home Assistant :8123</text>
      <text x="38" y="108" fill="#e2e8f0" font-size="6.8">1. Click Profile (bottom-left)</text>
      <text x="38" y="120" fill="#e2e8f0" font-size="6.8">2. Security → Access Tokens</text>
      <rect x="38" y="128" width="118" height="18" rx="5" fill="#1b1812" stroke="#f0cb78" stroke-width="1.3"/>
      <text x="97" y="139.5" text-anchor="middle" fill="#fde68a" font-size="6.8" font-weight="800">CREATE TOKEN: "AURA"</text>

      <!-- AURA Studio Config Card (Right) -->
      <rect x="392" y="70" width="144" height="84" rx="10" fill="#1b1812" stroke="#f0cb78" stroke-width="2.2"/>
      <text x="464" y="86" text-anchor="middle" fill="#fde68a" font-size="8.2" font-weight="800">AURA Studio (Real HA)</text>
      <rect x="402" y="94" width="124" height="14" rx="3" fill="#090d16" stroke="#334155"/>
      <text x="407" y="103.5" fill="#7dd3fc" font-size="6" font-family="monospace">URL: http://127.0.0.1:8123</text>
      <rect x="402" y="112" width="124" height="14" rx="3" fill="#090d16" stroke="#334155"/>
      <text x="407" y="121.5" fill="#fde68a" font-size="6" font-family="monospace">TOK: eyJhbGciOiJIUz...</text>
      <rect x="402" y="131" width="124" height="16" rx="5" fill="#0e1f1a" stroke="#34d399" stroke-width="1.2"/>
      <text x="464" y="141.5" text-anchor="middle" fill="#6ee7b7" font-size="6.6" font-weight="800">TEST LIVE CONNECTION</text>

      <!-- Success Badge -->
      <g class="s62_ok">
        <rect x="206" y="34" width="148" height="24" rx="12" fill="#0e1f1a" stroke="#34d399" stroke-width="2"/>
        <text x="280" y="49" text-anchor="middle" fill="#a7f3d0" font-size="7.8" font-weight="800">CONNECTED • REAL HA ✓</text>
      </g>

      <!-- Flying Golden Token -->
      <g class="s62_tok">
        <rect x="172" y="84" width="58" height="18" rx="9" fill="#1b1812" stroke="#f0cb78" stroke-width="1.8"/>
        <text x="201" y="96" text-anchor="middle" fill="#fde68a" font-size="6.8" font-weight="800">🔑 TOKEN</text>
      </g>

      <!-- Technician carrying token -->
      <g class="s62_tech">
        <rect x="-7" y="32" width="6" height="19" rx="3" fill="#334155" class="s62_leg_l"/>
        <rect x="2" y="32" width="6" height="19" rx="3" fill="#1e293b" class="s62_leg_r"/>
        <rect x="-10" y="10" width="21" height="24" rx="6" fill="#1e293b" stroke="#38bdf8" stroke-width="1.4"/>
        <rect x="8" y="13" width="14" height="5" rx="2.5" fill="#fde68a"/>
        <circle cx="0" cy="-1" r="10" fill="#fde68a"/>
        <circle cx="-3.3" cy="-2" r="1.4" fill="#0f172a" class="s62_blink"/>
        <circle cx="3.3" cy="-2" r="1.4" fill="#0f172a" class="s62_blink"/>
        <path d="M-3.2 3 Q0 6 3.2 3" fill="none" stroke="#0f172a" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M-10.5 -5 A10.5 8.5 0 0 1 10.5 -5 Z" fill="#f0cb78"/>
        <rect x="-12.5" y="-6" width="25" height="3" rx="1.5" fill="#d9a645"/>
      </g>

      <rect x="0" y="182" width="560" height="28" fill="#0b101b"/>
      <line x1="0" y1="182" x2="560" y2="182" stroke="#1e293b" stroke-width="1"/>
      <g class="s62_p1"><rect x="14" y="188" width="166" height="16" rx="8" fill="#101c28" stroke="#38bdf8" stroke-width="1"/><text x="97" y="199" text-anchor="middle" fill="#bae6fd" font-size="7.8" font-weight="700">1. Create Token in HA Profile</text></g>
      <g class="s62_p2"><rect x="197" y="188" width="166" height="16" rx="8" fill="#1b1812" stroke="#f0cb78" stroke-width="1"/><text x="280" y="199" text-anchor="middle" fill="#fde68a" font-size="7.8" font-weight="700">2. Paste URL + Token &amp; Save</text></g>
      <g class="s62_p3"><rect x="380" y="188" width="166" height="16" rx="8" fill="#0e1f1a" stroke="#34d399" stroke-width="1"/><text x="463" y="199" text-anchor="middle" fill="#a7f3d0" font-size="7.8" font-weight="700">3. Test Live HA Entities ✓</text></g>
    </svg>
  `,

  // =========================================================================
  // 6.3 — TECHNICIAN WALKS TO EACH SMART RELAY & CONFIGURES DATA (28s loop)
  // =========================================================================
  '6.3': `
    <svg viewBox="0 0 560 210" class="deploy-cartoon-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Technician walks to Smart Light Relay, Smart Fan Controller, and Smart IR Blaster to configure each entity ID and test devices">
      <style>
        .s63_tech { animation: s63_walk 28s ease-in-out infinite; }
        .s63_leg_l { transform-box: fill-box; transform-origin: 50% 0%; animation: s63_step_l 0.9s ease-in-out infinite; }
        .s63_leg_r { transform-box: fill-box; transform-origin: 50% 0%; animation: s63_step_r 0.9s ease-in-out infinite; }
        .s63_arm { transform-box: fill-box; transform-origin: 15% 15%; animation: s63_arm 2.2s ease-in-out infinite; }
        .s63_blink { transform-box: fill-box; transform-origin: center; animation: s63_blink 5.0s infinite; }

        .s63_tok_fly { transform-box: fill-box; transform-origin: center; animation: s63_token 28s ease-in-out infinite; }
        .s63_pop1 { transform-box: fill-box; transform-origin: center bottom; animation: s63_card1 28s ease-in-out infinite; }
        .s63_pop2 { transform-box: fill-box; transform-origin: center bottom; animation: s63_card2 28s ease-in-out infinite; }
        .s63_pop3 { transform-box: fill-box; transform-origin: center bottom; animation: s63_card3 28s ease-in-out infinite; }

        .s63_beam1 { stroke-dasharray: 6 4; animation: s63_b1 28s linear infinite; }
        .s63_beam2 { stroke-dasharray: 6 4; animation: s63_b2 28s linear infinite; }
        .s63_beam3 { stroke-dasharray: 6 4; animation: s63_b3 28s linear infinite; }

        .s63_bulb_glow { transform-box: fill-box; transform-origin: center; animation: s63_bulb_on 28s ease-in-out infinite; }
        .s63_fan_spin { transform-box: fill-box; transform-origin: center; animation: s63_fan_go 28s linear infinite; }
        .s63_ac_air { animation: s63_air 28s ease-in-out infinite; }

        .s63_ok1 { transform-box: fill-box; transform-origin: center; animation: s63_ok1 28s ease-in-out infinite; }
        .s63_ok2 { transform-box: fill-box; transform-origin: center; animation: s63_ok2 28s ease-in-out infinite; }
        .s63_ok3 { transform-box: fill-box; transform-origin: center; animation: s63_ok3 28s ease-in-out infinite; }

        .s63_p1 { animation: s63_st1 28s linear infinite; }
        .s63_p2 { animation: s63_st2 28s linear infinite; }
        .s63_p3 { animation: s63_st3 28s linear infinite; }
        .s63_p4 { animation: s63_st4 28s linear infinite; }

        @keyframes s63_walk {
          0%, 14%  { transform: translate(78px, 114px); }
          22%, 41% { transform: translate(170px, 114px); }
          49%, 68% { transform: translate(310px, 114px); }
          76%, 94% { transform: translate(450px, 114px); }
          100%     { transform: translate(78px, 114px); }
        }
        @keyframes s63_step_l { 0%, 100% { transform: rotate(-11deg); } 50% { transform: rotate(12deg); } }
        @keyframes s63_step_r { 0%, 100% { transform: rotate(12deg); } 50% { transform: rotate(-11deg); } }
        @keyframes s63_arm { 0%, 100% { transform: rotate(-18deg); } 50% { transform: rotate(-42deg); } }
        @keyframes s63_blink { 0%, 44%, 51%, 100% { transform: scaleY(1); } 47% { transform: scaleY(0.1); } }
        @keyframes s63_token { 0%, 2% { opacity: 0; transform: translate(-22px, 0) scale(0.7); } 6%, 13% { opacity: 1; transform: translate(12px, -8px) scale(1); } 18%, 100% { opacity: 0; transform: translate(20px, -14px) scale(0.6); } }
        @keyframes s63_card1 { 0%, 21% { opacity: 0; transform: scale(0.78); } 25%, 41% { opacity: 1; transform: scale(1); } 45%, 100% { opacity: 0; transform: scale(0.85); } }
        @keyframes s63_card2 { 0%, 48% { opacity: 0; transform: scale(0.78); } 52%, 68% { opacity: 1; transform: scale(1); } 72%, 100% { opacity: 0; transform: scale(0.85); } }
        @keyframes s63_card3 { 0%, 75% { opacity: 0; transform: scale(0.78); } 79%, 95% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(0.85); } }
        @keyframes s63_b1 { 0%, 24% { opacity: 0; stroke-dashoffset: 40; } 28%, 42% { opacity: 1; stroke-dashoffset: 0; } 50%, 100% { opacity: 0.25; stroke-dashoffset: -20; } }
        @keyframes s63_b2 { 0%, 51% { opacity: 0; stroke-dashoffset: 40; } 55%, 69% { opacity: 1; stroke-dashoffset: 0; } 76%, 100% { opacity: 0.25; stroke-dashoffset: -20; } }
        @keyframes s63_b3 { 0%, 78% { opacity: 0; stroke-dashoffset: 40; } 82%, 96% { opacity: 1; stroke-dashoffset: 0; } 100% { opacity: 0; stroke-dashoffset: -20; } }
        @keyframes s63_bulb_on { 0%, 30% { opacity: 0.12; fill: #64748b; } 36%, 96% { opacity: 1; fill: #fde047; } 100% { opacity: 0.12; fill: #64748b; } }
        @keyframes s63_fan_go { 0%, 56% { transform: rotate(0deg); } 96% { transform: rotate(1080deg); } 100% { transform: rotate(1080deg); } }
        @keyframes s63_air { 0%, 82% { opacity: 0; transform: translateY(0); } 88% { opacity: 0.9; transform: translateY(5px); } 96% { opacity: 0.25; transform: translateY(12px); } 100% { opacity: 0; transform: translateY(0); } }
        @keyframes s63_ok1 { 0%, 34% { opacity: 0; transform: scale(0.5); } 39%, 96% { opacity: 1; transform: scale(1); } 100% { opacity: 0; } }
        @keyframes s63_ok2 { 0%, 61% { opacity: 0; transform: scale(0.5); } 66%, 96% { opacity: 1; transform: scale(1); } 100% { opacity: 0; } }
        @keyframes s63_ok3 { 0%, 86% { opacity: 0; transform: scale(0.5); } 90%, 97% { opacity: 1; transform: scale(1); } 100% { opacity: 0; } }
        @keyframes s63_st1 { 0%, 17% { opacity: 1; } 18%, 100% { opacity: 0.35; } }
        @keyframes s63_st2 { 0%, 17% { opacity: 0.35; } 18%, 44% { opacity: 1; } 45%, 100% { opacity: 0.35; } }
        @keyframes s63_st3 { 0%, 44% { opacity: 0.35; } 45%, 71% { opacity: 1; } 72%, 100% { opacity: 0.35; } }
        @keyframes s63_st4 { 0%, 71% { opacity: 0.35; } 72%, 98% { opacity: 1; } 100% { opacity: 0.35; } }
      </style>

      <rect width="560" height="210" fill="#090d16"/>
      <rect x="0" y="0" width="560" height="24" fill="#0e1422"/>
      <text x="14" y="16" fill="#f0cb78" font-size="9.2" font-weight="800" letter-spacing="0.06em">STEP 6.3 STORYBOARD — CONFIGURE EACH SMART RELAY &amp; HOMEOWNER LOGIN</text>
      <rect x="0" y="166" width="560" height="16" fill="#0c1220"/>
      <line x1="0" y1="166" x2="560" y2="166" stroke="#1e293b" stroke-width="2"/>

      <path d="M84 114 Q140 94 196 122" fill="none" stroke="#22d3ee" stroke-width="1.8" class="s63_beam1"/>
      <path d="M84 110 Q210 70 338 122" fill="none" stroke="#22d3ee" stroke-width="1.8" class="s63_beam2"/>
      <path d="M84 106 Q280 56 476 122" fill="none" stroke="#22d3ee" stroke-width="1.8" class="s63_beam3"/>

      <g>
        <rect x="16" y="102" width="68" height="58" rx="10" fill="#1b1812" stroke="#f0cb78" stroke-width="2.2"/>
        <text x="50" y="121" text-anchor="middle" fill="#fde68a" font-size="8.5" font-weight="800">AURA Hub</text>
        <text x="50" y="133" text-anchor="middle" fill="#94a3b8" font-size="6.4">Entity Mapper</text>
        <circle cx="50" cy="147" r="3" fill="#34d399"/>
      </g>

      <g class="s63_tok_fly">
        <rect x="52" y="76" width="58" height="18" rx="9" fill="#1b1812" stroke="#f0cb78" stroke-width="1.6"/>
        <text x="81" y="88" text-anchor="middle" fill="#fde68a" font-size="7" font-weight="800">🔑 ADMIN</text>
      </g>

      <!-- Station 1: Smart Light Relay -->
      <g>
        <circle cx="204" cy="96" r="14" class="s63_bulb_glow"/>
        <rect x="199" y="106" width="10" height="6" rx="2" fill="#94a3b8"/>
        <line x1="204" y1="112" x2="204" y2="124" stroke="#f0cb78" stroke-width="2"/>
        <rect x="168" y="124" width="72" height="36" rx="7" fill="#1a1829" stroke="#a78bfa" stroke-width="2"/>
        <text x="204" y="138" text-anchor="middle" fill="#c4b5fd" font-size="7.2" font-weight="700">Smart Light Relay</text>
        <text x="204" y="150" text-anchor="middle" fill="#94a3b8" font-size="6.3">Light / Bulb</text>
        <g class="s63_ok1"><circle cx="238" cy="124" r="8" fill="#0e1f1a" stroke="#34d399" stroke-width="1.6"/><path d="M234 124 L237 127 L242 121" fill="none" stroke="#34d399" stroke-width="1.8" stroke-linecap="round"/></g>
        <g class="s63_pop1">
          <rect x="148" y="34" width="114" height="44" rx="7" fill="#0f172a" stroke="#a78bfa" stroke-width="1.6"/>
          <text x="155" y="46" fill="#c4b5fd" font-size="6.6" font-weight="800">CONFIG • RELAY 1</text>
          <text x="155" y="57" fill="#e2e8f0" font-size="6.2" font-family="monospace">id: light.living_main</text>
          <text x="155" y="66" fill="#6ee7b7" font-size="6.2" font-family="monospace">mode: relay • MAPPED ✓</text>
          <text x="155" y="74" fill="#fde68a" font-size="5.6">power-on: restore last</text>
        </g>
      </g>

      <!-- Station 2: Smart Fan Controller -->
      <g>
        <g transform="translate(344, 96)">
          <circle cx="0" cy="0" r="14" fill="#1e1a12" stroke="#fbbf24" stroke-width="1.5"/>
          <g class="s63_fan_spin">
            <ellipse cx="0" cy="-7.5" rx="2.6" ry="6" fill="#fbbf24"/>
            <ellipse cx="7.5" cy="4" rx="6" ry="2.6" transform="rotate(30 7.5 4)" fill="#fbbf24"/>
            <ellipse cx="-7.5" cy="4" rx="6" ry="2.6" transform="rotate(-30 -7.5 4)" fill="#fbbf24"/>
          </g>
          <circle cx="0" cy="0" r="2.6" fill="#fef3c7"/>
        </g>
        <line x1="344" y1="110" x2="344" y2="124" stroke="#f0cb78" stroke-width="2"/>
        <rect x="304" y="124" width="80" height="36" rx="7" fill="#1a1829" stroke="#a78bfa" stroke-width="2"/>
        <text x="344" y="138" text-anchor="middle" fill="#c4b5fd" font-size="6.9" font-weight="700">Smart Fan Controller</text>
        <text x="344" y="150" text-anchor="middle" fill="#94a3b8" font-size="6.3">Ceiling Fan</text>
        <g class="s63_ok2"><circle cx="382" cy="124" r="8" fill="#0e1f1a" stroke="#34d399" stroke-width="1.6"/><path d="M378 124 L381 127 L386 121" fill="none" stroke="#34d399" stroke-width="1.8" stroke-linecap="round"/></g>
        <g class="s63_pop2">
          <rect x="286" y="34" width="116" height="44" rx="7" fill="#0f172a" stroke="#a78bfa" stroke-width="1.6"/>
          <text x="293" y="46" fill="#c4b5fd" font-size="6.6" font-weight="800">CONFIG • FAN MODULE</text>
          <text x="293" y="57" fill="#e2e8f0" font-size="6.2" font-family="monospace">id: fan.living_ceil</text>
          <text x="293" y="66" fill="#6ee7b7" font-size="6.2" font-family="monospace">speeds: 1-3 • MAPPED ✓</text>
          <text x="293" y="74" fill="#fde68a" font-size="5.6">wall switch: enabled</text>
        </g>
      </g>

      <!-- Station 3: Smart IR Blaster -->
      <g>
        <rect x="454" y="84" width="60" height="20" rx="5" fill="#1e1a12" stroke="#fbbf24" stroke-width="1.8"/>
        <line x1="462" y1="99" x2="506" y2="99" stroke="#fbbf24" stroke-width="1.5"/>
        <text x="484" y="95" text-anchor="middle" fill="#fde68a" font-size="6.5" font-weight="700">AC Unit</text>
        <g class="s63_ac_air">
          <line x1="468" y1="106" x2="464" y2="116" stroke="#22d3ee" stroke-width="1.6" stroke-linecap="round"/>
          <line x1="484" y1="106" x2="484" y2="117" stroke="#22d3ee" stroke-width="1.6" stroke-linecap="round"/>
          <line x1="500" y1="106" x2="504" y2="116" stroke="#22d3ee" stroke-width="1.6" stroke-linecap="round"/>
        </g>
        <rect x="444" y="124" width="80" height="36" rx="7" fill="#1a1829" stroke="#a78bfa" stroke-width="2"/>
        <text x="484" y="138" text-anchor="middle" fill="#c4b5fd" font-size="7.2" font-weight="700">Smart IR Blaster</text>
        <text x="484" y="150" text-anchor="middle" fill="#94a3b8" font-size="6.2">Air Conditioner (AC)</text>
        <g class="s63_ok3"><circle cx="522" cy="124" r="8" fill="#0e1f1a" stroke="#34d399" stroke-width="1.6"/><path d="M518 124 L521 127 L526 121" fill="none" stroke="#34d399" stroke-width="1.8" stroke-linecap="round"/></g>
        <g class="s63_pop3">
          <rect x="426" y="34" width="118" height="44" rx="7" fill="#0f172a" stroke="#a78bfa" stroke-width="1.6"/>
          <text x="433" y="46" fill="#c4b5fd" font-size="6.6" font-weight="800">CONFIG • IR / CLIMATE</text>
          <text x="433" y="57" fill="#e2e8f0" font-size="6.2" font-family="monospace">id: climate.ac_main</text>
          <text x="433" y="66" fill="#6ee7b7" font-size="6.2" font-family="monospace">temp: 22°C • MAPPED ✓</text>
          <text x="433" y="74" fill="#fde68a" font-size="5.6">IR profile: learned</text>
        </g>
      </g>

      <g class="s63_tech">
        <rect x="-7" y="33" width="6" height="19" rx="3" fill="#334155" class="s63_leg_l"/>
        <rect x="2" y="33" width="6" height="19" rx="3" fill="#1e293b" class="s63_leg_r"/>
        <rect x="-10" y="11" width="21" height="24" rx="6" fill="#1e293b" stroke="#38bdf8" stroke-width="1.4"/>
        <g class="s63_arm">
          <rect x="8" y="13" width="14" height="5" rx="2.5" fill="#fde68a"/>
          <rect x="19" y="8" width="11" height="14" rx="2" fill="#0f172a" stroke="#f0cb78" stroke-width="1.3"/>
          <line x1="21.5" y1="12" x2="27.5" y2="12" stroke="#22d3ee" stroke-width="1.2"/>
          <line x1="21.5" y1="16" x2="26.5" y2="16" stroke="#34d399" stroke-width="1.2"/>
        </g>
        <circle cx="0" cy="-1" r="10" fill="#fde68a"/>
        <circle cx="-3.3" cy="-2" r="1.4" fill="#0f172a" class="s63_blink"/>
        <circle cx="3.3" cy="-2" r="1.4" fill="#0f172a" class="s63_blink"/>
        <path d="M-3.2 3 Q0 6 3.2 3" fill="none" stroke="#0f172a" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M-10.5 -5 A10.5 8.5 0 0 1 10.5 -5 Z" fill="#f0cb78"/>
        <rect x="-12.5" y="-6" width="25" height="3" rx="1.5" fill="#d9a645"/>
      </g>

      <rect x="0" y="182" width="560" height="28" fill="#0b101b"/>
      <line x1="0" y1="182" x2="560" y2="182" stroke="#1e293b" stroke-width="1"/>
      <g class="s63_p1"><rect x="8" y="188" width="118" height="16" rx="8" fill="#1b1812" stroke="#f0cb78" stroke-width="1"/><text x="67" y="199" text-anchor="middle" fill="#fde68a" font-size="7.5" font-weight="700">1. Admin Token</text></g>
      <g class="s63_p2"><rect x="132" y="188" width="136" height="16" rx="8" fill="#1a1829" stroke="#a78bfa" stroke-width="1"/><text x="200" y="199" text-anchor="middle" fill="#ddd6fe" font-size="7.5" font-weight="700">2. Config Light Relay</text></g>
      <g class="s63_p3"><rect x="274" y="188" width="140" height="16" rx="8" fill="#1a1829" stroke="#a78bfa" stroke-width="1"/><text x="344" y="199" text-anchor="middle" fill="#ddd6fe" font-size="7.5" font-weight="700">3. Config Fan Controller</text></g>
      <g class="s63_p4"><rect x="420" y="188" width="132" height="16" rx="8" fill="#0f2026" stroke="#22d3ee" stroke-width="1"/><text x="486" y="199" text-anchor="middle" fill="#a5f3fc" font-size="7.5" font-weight="700">4. Config IR / AC</text></g>
    </svg>
  `,

  // =========================================================================
  // 6.4 — TEST LIVE ON PHONE OVER WI-FI & WALL SWITCH SYNC (22s loop)
  // =========================================================================
  '6.4': `
    <svg viewBox="0 0 560 210" class="deploy-cartoon-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Technician tests live Phone App control through Home Router to Light / Bulb, flips Physical Wall Switch for live sync, and tests Smart TV">
      <style>
        .s64_tech { animation: s64_walk 22s ease-in-out infinite; }
        .s64_leg_l { transform-box: fill-box; transform-origin: 50% 0%; animation: s64_step_l 0.9s ease-in-out infinite; }
        .s64_leg_r { transform-box: fill-box; transform-origin: 50% 0%; animation: s64_step_r 0.9s ease-in-out infinite; }
        .s64_blink { transform-box: fill-box; transform-origin: center; animation: s64_blink 5.0s infinite; }
        .s64_wifi { transform-box: fill-box; transform-origin: center; animation: s64_wifi 3.4s ease-out infinite; }
        .s64_bulb { transform-box: fill-box; transform-origin: center; animation: s64_bulb_on 22s ease-in-out infinite; }
        .s64_sw_knob { animation: s64_flip 22s ease-in-out infinite; }
        .s64_sync_beam { stroke-dasharray: 6 4; animation: s64_sync 22s linear infinite; }
        .s64_tv_scr { animation: s64_tv_on 22s ease-in-out infinite; }
        .s64_badge { transform-box: fill-box; transform-origin: center; animation: s64_badge 22s ease-in-out infinite; }
        .s64_p1 { animation: s64_st1 22s linear infinite; }
        .s64_p2 { animation: s64_st2 22s linear infinite; }
        .s64_p3 { animation: s64_st3 22s linear infinite; }

        @keyframes s64_walk { 0%, 30% { transform: translate(86px, 112px); } 40%, 62% { transform: translate(316px, 112px); } 72%, 94% { transform: translate(96px, 112px); } 100% { transform: translate(86px, 112px); } }
        @keyframes s64_step_l { 0%, 100% { transform: rotate(-10deg); } 50% { transform: rotate(10deg); } }
        @keyframes s64_step_r { 0%, 100% { transform: rotate(10deg); } 50% { transform: rotate(-10deg); } }
        @keyframes s64_blink { 0%, 44%, 51%, 100% { transform: scaleY(1); } 47% { transform: scaleY(0.1); } }
        @keyframes s64_wifi { 0% { opacity: 0; transform: scale(0.75); } 45% { opacity: 1; } 100% { opacity: 0; transform: scale(1.2); } }
        @keyframes s64_bulb_on { 0%, 14% { opacity: 0.15; fill: #64748b; } 20%, 48% { opacity: 1; fill: #fde047; } 54%, 64% { opacity: 0.25; fill: #64748b; } 70%, 96% { opacity: 1; fill: #fde047; } 100% { opacity: 0.15; fill: #64748b; } }
        @keyframes s64_flip { 0%, 46% { transform: translateY(0); } 50%, 66% { transform: translateY(7px); } 70%, 100% { transform: translateY(0); } }
        @keyframes s64_sync { 0%, 44% { opacity: 0; stroke-dashoffset: 36; } 50%, 66% { opacity: 1; stroke-dashoffset: 0; } 74%, 100% { opacity: 0.2; stroke-dashoffset: -20; } }
        @keyframes s64_tv_on { 0%, 72% { fill: #0f172a; } 78%, 96% { fill: #38bdf8; } 100% { fill: #0f172a; } }
        @keyframes s64_badge { 0%, 76% { opacity: 0; transform: scale(0.6); } 82%, 96% { opacity: 1; transform: scale(1); } 100% { opacity: 0; } }
        @keyframes s64_st1 { 0%, 33% { opacity: 1; } 34%, 100% { opacity: 0.35; } }
        @keyframes s64_st2 { 0%, 33% { opacity: 0.35; } 34%, 66% { opacity: 1; } 67%, 100% { opacity: 0.35; } }
        @keyframes s64_st3 { 0%, 66% { opacity: 0.35; } 67%, 98% { opacity: 1; } 100% { opacity: 0.35; } }
      </style>

      <rect width="560" height="210" fill="#090d16"/>
      <rect x="0" y="0" width="560" height="24" fill="#0e1422"/>
      <text x="14" y="16" fill="#f0cb78" font-size="9.5" font-weight="800" letter-spacing="0.06em">STEP 6.4 STORYBOARD — PHONE WI-FI CONTROL, SWITCH SYNC &amp; SMART TV</text>
      <rect x="0" y="166" width="560" height="16" fill="#0c1220"/>
      <line x1="0" y1="166" x2="560" y2="166" stroke="#1e293b" stroke-width="2"/>

      <rect x="18" y="34" width="150" height="20" rx="10" fill="#101c28" stroke="#38bdf8" stroke-width="1.3"/>
      <text x="93" y="47" text-anchor="middle" fill="#bae6fd" font-size="7.5" font-family="monospace">http://192.168.x.x:3000</text>

      <g>
        <line x1="176" y1="86" x2="171" y2="66" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="208" y1="86" x2="213" y2="66" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="164" y="86" width="56" height="36" rx="8" fill="#101c28" stroke="#38bdf8" stroke-width="2"/>
        <text x="192" y="102" text-anchor="middle" fill="#7dd3fc" font-size="7.2" font-weight="700">Home</text>
        <text x="192" y="112" text-anchor="middle" fill="#7dd3fc" font-size="7.2" font-weight="700">Router</text>
        <path d="M138 92 Q148 104 138 116" fill="none" stroke="#22d3ee" stroke-width="2" class="s64_wifi"/>
        <path d="M146 86 Q159 104 146 122" fill="none" stroke="#22d3ee" stroke-width="1.8" class="s64_wifi"/>
      </g>
      <line x1="192" y1="122" x2="192" y2="132" stroke="#38bdf8" stroke-width="2.5"/>
      <rect x="160" y="132" width="64" height="30" rx="7" fill="#1b1812" stroke="#f0cb78" stroke-width="2"/>
      <text x="192" y="150" text-anchor="middle" fill="#fde68a" font-size="7.5" font-weight="800">AURA Hub</text>

      <path d="M352 122 Q290 156 224 148" fill="none" stroke="#22d3ee" stroke-width="2" class="s64_sync_beam"/>
      <circle cx="352" cy="64" r="17" class="s64_bulb"/>
      <rect x="346" y="77" width="12" height="7" rx="2" fill="#94a3b8"/>
      <text x="352" y="96" text-anchor="middle" fill="#fde68a" font-size="7.5" font-weight="700">Light / Bulb</text>

      <rect x="336" y="106" width="32" height="44" rx="5" fill="#141a29" stroke="#f0cb78" stroke-width="1.8"/>
      <rect x="345" y="114" width="14" height="22" rx="3" fill="#090d16" stroke="#64748b" stroke-width="1"/>
      <rect x="347" y="116" width="10" height="10" rx="2" fill="#f0cb78" class="s64_sw_knob"/>
      <text x="352" y="162" text-anchor="middle" fill="#e2e8f0" font-size="6.8" font-weight="700">Wall Switch</text>

      <rect x="434" y="68" width="96" height="62" rx="7" fill="#1e1a12" stroke="#fbbf24" stroke-width="2.2"/>
      <rect x="441" y="75" width="82" height="48" rx="3" class="s64_tv_scr"/>
      <text x="482" y="102" text-anchor="middle" fill="#090d16" font-size="8.5" font-weight="800">AURA TV</text>
      <rect x="472" y="130" width="20" height="8" rx="2" fill="#64748b"/>
      <rect x="458" y="138" width="48" height="4" rx="2" fill="#94a3b8"/>
      <text x="482" y="156" text-anchor="middle" fill="#fde68a" font-size="7.8" font-weight="700">Smart TV</text>

      <g class="s64_badge">
        <rect x="424" y="34" width="114" height="24" rx="12" fill="#0e1f1a" stroke="#34d399" stroke-width="1.8"/>
        <text x="481" y="49" text-anchor="middle" fill="#6ee7b7" font-size="8" font-weight="800">ALL TESTS PASSED ✓</text>
      </g>

      <g class="s64_tech">
        <rect x="-7" y="33" width="6" height="19" rx="3" fill="#334155" class="s64_leg_l"/>
        <rect x="2" y="33" width="6" height="19" rx="3" fill="#1e293b" class="s64_leg_r"/>
        <rect x="-10" y="11" width="21" height="24" rx="6" fill="#1e293b" stroke="#38bdf8" stroke-width="1.4"/>
        <rect x="8" y="14" width="14" height="5" rx="2.5" fill="#fde68a"/>
        <rect x="20" y="4" width="14" height="23" rx="3" fill="#0f172a" stroke="#f0cb78" stroke-width="1.5"/>
        <rect x="23" y="8" width="8" height="13" rx="1.5" fill="#34d399" opacity="0.8"/>
        <circle cx="0" cy="-1" r="10" fill="#fde68a"/>
        <circle cx="-3.3" cy="-2" r="1.4" fill="#0f172a" class="s64_blink"/>
        <circle cx="3.3" cy="-2" r="1.4" fill="#0f172a" class="s64_blink"/>
        <path d="M-3.2 3 Q0 6 3.2 3" fill="none" stroke="#0f172a" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M-10.5 -5 A10.5 8.5 0 0 1 10.5 -5 Z" fill="#f0cb78"/>
        <rect x="-12.5" y="-6" width="25" height="3" rx="1.5" fill="#d9a645"/>
      </g>

      <rect x="0" y="182" width="560" height="28" fill="#0b101b"/>
      <line x1="0" y1="182" x2="560" y2="182" stroke="#1e293b" stroke-width="1"/>
      <g class="s64_p1"><rect x="14" y="188" width="166" height="16" rx="8" fill="#101c28" stroke="#38bdf8" stroke-width="1"/><text x="97" y="199" text-anchor="middle" fill="#bae6fd" font-size="8" font-weight="700">1. Phone App → Light / Bulb</text></g>
      <g class="s64_p2"><rect x="197" y="188" width="166" height="16" rx="8" fill="#0f2026" stroke="#22d3ee" stroke-width="1"/><text x="280" y="199" text-anchor="middle" fill="#a5f3fc" font-size="8" font-weight="700">2. Wall Switch → Live Sync</text></g>
      <g class="s64_p3"><rect x="380" y="188" width="166" height="16" rx="8" fill="#0e1f1a" stroke="#34d399" stroke-width="1"/><text x="463" y="199" text-anchor="middle" fill="#a7f3d0" font-size="8" font-weight="700">3. Smart TV Test Passed ✓</text></g>
    </svg>
  `,

  // =========================================================================
  // 6.5 — REMOTE ACCESS, TAILSCALE SUPPORT & ENCRYPTED BACKUPS (22s loop)
  // =========================================================================
  '6.5': `
    <svg viewBox="0 0 560 210" class="deploy-cartoon-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Encrypted tunnels from AURA Hub through Home Router to Nabu Casa Cloud, Tailscale remote technician laptop, and AES-256 backup vault">
      <style>
        .s65_blink { transform-box: fill-box; transform-origin: center; animation: s65_blink 5.0s infinite; }
        .s65_float { animation: s65_float 5.5s ease-in-out infinite; }
        .s65_tun1 { stroke-dasharray: 6 4; animation: s65_flow 2.8s linear infinite; }
        .s65_tun2 { stroke-dasharray: 6 4; animation: s65_flow 2.8s linear infinite; }
        .s65_pkt_up { animation: s65_rise 4.8s ease-in-out infinite; }
        .s65_diag { transform-box: fill-box; transform-origin: 50% 100%; animation: s65_bar 2.6s ease-in-out infinite; }
        .s65_b1 { transform-box: fill-box; transform-origin: center; animation: s65_b1 22s ease-in-out infinite; }
        .s65_b2 { transform-box: fill-box; transform-origin: center; animation: s65_b2 22s ease-in-out infinite; }
        .s65_b3 { transform-box: fill-box; transform-origin: center; animation: s65_b3 22s ease-in-out infinite; }
        .s65_p1 { animation: s65_st1 22s linear infinite; }
        .s65_p2 { animation: s65_st2 22s linear infinite; }
        .s65_p3 { animation: s65_st3 22s linear infinite; }

        @keyframes s65_blink { 0%, 44%, 51%, 100% { transform: scaleY(1); } 47% { transform: scaleY(0.1); } }
        @keyframes s65_float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
        @keyframes s65_flow { from { stroke-dashoffset: 20; } to { stroke-dashoffset: 0; } }
        @keyframes s65_rise { 0% { opacity: 0; transform: translateY(10px); } 35%, 75% { opacity: 1; } 100% { opacity: 0; transform: translateY(-34px); } }
        @keyframes s65_bar { 0%, 100% { transform: scaleY(0.45); } 50% { transform: scaleY(1); } }
        @keyframes s65_b1 { 0%, 4% { opacity: 0.25; } 10%, 34% { opacity: 1; } 40%, 100% { opacity: 0.4; } }
        @keyframes s65_b2 { 0%, 32% { opacity: 0.25; } 38%, 65% { opacity: 1; } 72%, 100% { opacity: 0.4; } }
        @keyframes s65_b3 { 0%, 64% { opacity: 0.25; } 70%, 96% { opacity: 1; } 100% { opacity: 0.4; } }
        @keyframes s65_st1 { 0%, 33% { opacity: 1; } 34%, 100% { opacity: 0.35; } }
        @keyframes s65_st2 { 0%, 33% { opacity: 0.35; } 34%, 66% { opacity: 1; } 67%, 100% { opacity: 0.35; } }
        @keyframes s65_st3 { 0%, 66% { opacity: 0.35; } 67%, 98% { opacity: 1; } 100% { opacity: 0.35; } }
      </style>

      <rect width="560" height="210" fill="#090d16"/>
      <rect x="0" y="0" width="560" height="24" fill="#0e1422"/>
      <text x="14" y="16" fill="#f0cb78" font-size="9.5" font-weight="800" letter-spacing="0.06em">STEP 6.5 STORYBOARD — REMOTE ACCESS, TAILSCALE &amp; ENCRYPTED BACKUPS</text>
      <rect x="0" y="166" width="560" height="16" fill="#0c1220"/>
      <line x1="0" y1="166" x2="560" y2="166" stroke="#1e293b" stroke-width="2"/>

      <path d="M126 112 Q180 56 238 56" fill="none" stroke="#34d399" stroke-width="2.2" class="s65_tun1"/>
      <path d="M322 56 Q378 56 426 110" fill="none" stroke="#22d3ee" stroke-width="2.2" class="s65_tun2"/>
      <path d="M148 134 H418" fill="none" stroke="#22d3ee" stroke-width="1.8" class="s65_tun2" opacity="0.7"/>

      <g>
        <rect x="20" y="88" width="128" height="74" rx="10" fill="#10141f" stroke="#38bdf8" stroke-width="1.8"/>
        <text x="84" y="102" text-anchor="middle" fill="#7dd3fc" font-size="7.5" font-weight="700">Customer Home</text>
        <rect x="30" y="110" width="54" height="36" rx="7" fill="#1b1812" stroke="#f0cb78" stroke-width="2"/>
        <text x="57" y="127" text-anchor="middle" fill="#fde68a" font-size="7" font-weight="800">AURA</text>
        <text x="57" y="137" text-anchor="middle" fill="#fde68a" font-size="7" font-weight="800">Hub</text>
        <rect x="92" y="110" width="46" height="36" rx="7" fill="#101c28" stroke="#38bdf8" stroke-width="1.8"/>
        <text x="115" y="126" text-anchor="middle" fill="#7dd3fc" font-size="6.4" font-weight="700">Home</text>
        <text x="115" y="136" text-anchor="middle" fill="#7dd3fc" font-size="6.4" font-weight="700">Router</text>
        <rect x="34" y="150" width="100" height="10" rx="5" fill="#0e1f1a"/>
        <text x="84" y="157.5" text-anchor="middle" fill="#6ee7b7" font-size="5.9" font-weight="800">NO PORT FORWARDING ✓</text>
      </g>

      <g class="s65_pkt_up">
        <rect x="260" y="114" width="40" height="16" rx="4" fill="#1b1812" stroke="#f0cb78" stroke-width="1.4"/>
        <text x="280" y="124.5" text-anchor="middle" fill="#fde68a" font-size="6.2" font-weight="800">AES-256</text>
      </g>

      <g class="s65_float">
        <path d="M236 74 H324 A16 16 0 0 0 322 44 A22 22 0 0 0 278 34 A18 18 0 0 0 236 50 A12 12 0 0 0 236 74 Z" fill="#101c28" stroke="#38bdf8" stroke-width="2.2"/>
        <text x="280" y="54" text-anchor="middle" fill="#e0f2fe" font-size="7.8" font-weight="800">Nabu Casa Cloud</text>
        <text x="280" y="65" text-anchor="middle" fill="#6ee7b7" font-size="6.6" font-weight="700">Encrypted Vault</text>
        <g transform="translate(332, 54)">
          <path d="M0 -11 L9 -8 V1 C9 7 5 10 0 13 C-5 10 -9 7 -9 1 V-8 Z" fill="#0e1f1a" stroke="#34d399" stroke-width="1.8"/>
          <path d="M-3.5 0 L-1 2.5 L4 -3" fill="none" stroke="#34d399" stroke-width="1.8" stroke-linecap="round"/>
        </g>
      </g>

      <g class="s65_b1"><rect x="218" y="88" width="124" height="18" rx="9" fill="#0e1f1a" stroke="#34d399" stroke-width="1.3"/><text x="280" y="99.5" text-anchor="middle" fill="#a7f3d0" font-size="6.8" font-weight="700">Remote Access: LIVE ✓</text></g>
      <g class="s65_b2"><rect x="218" y="138" width="124" height="18" rx="9" fill="#0f2026" stroke="#22d3ee" stroke-width="1.3"/><text x="280" y="149.5" text-anchor="middle" fill="#a5f3fc" font-size="6.8" font-weight="700">Tailscale Diag: OK ✓</text></g>
      <g class="s65_b3"><rect x="380" y="34" width="154" height="20" rx="10" fill="#1b1812" stroke="#f0cb78" stroke-width="1.4"/><text x="457" y="47" text-anchor="middle" fill="#fde68a" font-size="7" font-weight="800">Backup &amp; Freeze-Test ✓</text></g>

      <g>
        <rect x="418" y="92" width="124" height="70" rx="10" fill="#10141f" stroke="#22d3ee" stroke-width="1.8"/>
        <text x="480" y="106" text-anchor="middle" fill="#67e8f9" font-size="7.3" font-weight="700">Tailscale Support Desk</text>
        <circle cx="446" cy="121" r="8" fill="#fde68a"/>
        <circle cx="443.5" cy="120" r="1.2" fill="#0f172a" class="s65_blink"/>
        <circle cx="448.5" cy="120" r="1.2" fill="#0f172a" class="s65_blink"/>
        <path d="M437 116 A9 7 0 0 1 455 116 Z" fill="#f0cb78"/>
        <rect x="436" y="130" width="20" height="18" rx="5" fill="#1e293b" stroke="#38bdf8" stroke-width="1.2"/>
        <rect x="468" y="116" width="60" height="34" rx="5" fill="#090d16" stroke="#22d3ee" stroke-width="1.5"/>
        <rect x="478" y="128" width="6" height="16" rx="1.5" fill="#34d399" class="s65_diag"/>
        <rect x="489" y="124" width="6" height="20" rx="1.5" fill="#22d3ee" class="s65_diag"/>
        <rect x="500" y="131" width="6" height="13" rx="1.5" fill="#38bdf8" class="s65_diag"/>
        <rect x="511" y="122" width="6" height="22" rx="1.5" fill="#f0cb78" class="s65_diag"/>
      </g>

      <rect x="0" y="182" width="560" height="28" fill="#0b101b"/>
      <line x1="0" y1="182" x2="560" y2="182" stroke="#1e293b" stroke-width="1"/>
      <g class="s65_p1"><rect x="14" y="188" width="166" height="16" rx="8" fill="#0e1f1a" stroke="#34d399" stroke-width="1"/><text x="97" y="199" text-anchor="middle" fill="#a7f3d0" font-size="8" font-weight="700">1. Nabu Casa Cloud Tunnel</text></g>
      <g class="s65_p2"><rect x="197" y="188" width="166" height="16" rx="8" fill="#0f2026" stroke="#22d3ee" stroke-width="1"/><text x="280" y="199" text-anchor="middle" fill="#a5f3fc" font-size="8" font-weight="700">2. Tailscale Installer Support</text></g>
      <g class="s65_p3"><rect x="380" y="188" width="166" height="16" rx="8" fill="#1b1812" stroke="#f0cb78" stroke-width="1"/><text x="463" y="199" text-anchor="middle" fill="#fde68a" font-size="8" font-weight="700">3. Encrypted Off-Site Backup</text></g>
    </svg>
  `,

  // =========================================================================
  // 6.6 — TRANSFER THIS PC TO CUSTOMER HARDWARE (INTEL PC / PI) (22s loop)
  // =========================================================================
  '6.6': `
    <svg viewBox="0 0 560 210" class="deploy-cartoon-svg" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Technician exports deploy package to USB Drive, carries it across to customer Intel PC or Raspberry Pi AURA Hub, boots it up, and marks ready for handover">
      <style>
        .s66_tech { animation: s66_walk 22s ease-in-out infinite; }
        .s66_leg_l { transform-box: fill-box; transform-origin: 50% 0%; animation: s66_step_l 0.9s ease-in-out infinite; }
        .s66_leg_r { transform-box: fill-box; transform-origin: 50% 0%; animation: s66_step_r 0.9s ease-in-out infinite; }
        .s66_blink { transform-box: fill-box; transform-origin: center; animation: s66_blink 5.0s infinite; }
        .s66_files { animation: s66_stream 22s ease-in-out infinite; }
        .s66_usb_fly { animation: s66_carry 22s ease-in-out infinite; }
        .s66_prog { transform-box: fill-box; transform-origin: 0% 50%; animation: s66_fill 22s ease-in-out infinite; }
        .s66_ready { transform-box: fill-box; transform-origin: center; animation: s66_ready 22s ease-in-out infinite; }
        .s66_spark { transform-box: fill-box; transform-origin: center; animation: s66_spark 3.0s ease-in-out infinite; }
        .s66_p1 { animation: s66_st1 22s linear infinite; }
        .s66_p2 { animation: s66_st2 22s linear infinite; }
        .s66_p3 { animation: s66_st3 22s linear infinite; }

        @keyframes s66_walk { 0%, 28% { transform: translate(152px, 112px); } 56%, 94% { transform: translate(362px, 112px); } 100% { transform: translate(152px, 112px); } }
        @keyframes s66_step_l { 0%, 100% { transform: rotate(-11deg); } 50% { transform: rotate(11deg); } }
        @keyframes s66_step_r { 0%, 100% { transform: rotate(11deg); } 50% { transform: rotate(-11deg); } }
        @keyframes s66_blink { 0%, 44%, 51%, 100% { transform: scaleY(1); } 47% { transform: scaleY(0.1); } }
        @keyframes s66_stream { 0%, 4% { opacity: 0; transform: translateX(0); } 12%, 26% { opacity: 1; transform: translateX(26px); } 34%, 100% { opacity: 0; transform: translateX(38px); } }
        @keyframes s66_carry { 0%, 14% { opacity: 0; transform: translate(0, 0); } 20%, 28% { opacity: 1; transform: translate(0, -2px); } 56%, 64% { opacity: 1; transform: translate(210px, -2px); } 70%, 100% { opacity: 0; transform: translate(234px, -2px); } }
        @keyframes s66_fill { 0%, 66% { transform: scaleX(0.05); fill: #f0cb78; } 84%, 96% { transform: scaleX(1); fill: #34d399; } 100% { transform: scaleX(0.05); fill: #f0cb78; } }
        @keyframes s66_ready { 0%, 80% { opacity: 0; transform: scale(0.65); } 86%, 97% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(0.7); } }
        @keyframes s66_spark { 0%, 100% { opacity: 0.3; transform: scale(0.8); } 50% { opacity: 1; transform: scale(1.2); } }
        @keyframes s66_st1 { 0%, 31% { opacity: 1; } 32%, 100% { opacity: 0.35; } }
        @keyframes s66_st2 { 0%, 31% { opacity: 0.35; } 32%, 63% { opacity: 1; } 64%, 100% { opacity: 0.35; } }
        @keyframes s66_st3 { 0%, 63% { opacity: 0.35; } 64%, 98% { opacity: 1; } 100% { opacity: 0.35; } }
      </style>

      <rect width="560" height="210" fill="#090d16"/>
      <rect x="0" y="0" width="560" height="24" fill="#0e1422"/>
      <text x="14" y="16" fill="#f0cb78" font-size="9.5" font-weight="800" letter-spacing="0.06em">STEP 6.6 STORYBOARD — SWAP THIS PC FOR INTEL PC / RASPBERRY PI</text>
      <rect x="0" y="166" width="560" height="16" fill="#0c1220"/>
      <line x1="0" y1="166" x2="560" y2="166" stroke="#1e293b" stroke-width="2"/>

      <g>
        <rect x="26" y="92" width="90" height="58" rx="7" fill="#101c28" stroke="#38bdf8" stroke-width="2"/>
        <rect x="32" y="98" width="78" height="46" rx="4" fill="#090d16"/>
        <text x="71" y="112" text-anchor="middle" fill="#fde68a" font-size="7" font-weight="800">This PC (Hub)</text>
        <text x="38" y="124" fill="#7dd3fc" font-size="5.9" font-family="monospace">• bundle.json</text>
        <text x="38" y="132" fill="#6ee7b7" font-size="5.9" font-family="monospace">• docker-compose</text>
        <text x="38" y="140" fill="#c4b5fd" font-size="5.9" font-family="monospace">• .env / ha-addon</text>
        <path d="M18 150 H124 L118 159 H24 Z" fill="#38bdf8"/>
      </g>

      <g class="s66_files"><rect x="114" y="108" width="38" height="16" rx="4" fill="#1b1812" stroke="#f0cb78" stroke-width="1.3"/><text x="133" y="119" text-anchor="middle" fill="#fde68a" font-size="6.4" font-weight="800">.JSON</text></g>
      <line x1="176" y1="142" x2="366" y2="142" stroke="#334155" stroke-width="1.5" stroke-dasharray="5 5"/>

      <g>
        <rect x="404" y="92" width="128" height="68" rx="11" fill="#1b1812" stroke="#f0cb78" stroke-width="2.4"/>
        <text x="468" y="110" text-anchor="middle" fill="#fde68a" font-size="9.5" font-weight="800">AURA Hub</text>
        <text x="468" y="121" text-anchor="middle" fill="#94a3b8" font-size="6.8">Intel PC / Raspberry Pi + SSD</text>
        <rect x="418" y="130" width="100" height="9" rx="4.5" fill="#090d16" stroke="#334155" stroke-width="1"/>
        <rect x="419" y="131" width="98" height="7" rx="3.5" fill="#34d399" class="s66_prog"/>
        <text x="468" y="151" text-anchor="middle" fill="#6ee7b7" font-size="6.5" font-weight="700">Auto-Restore &amp; Boot</text>
        <rect x="536" y="112" width="16" height="44" rx="4" fill="#0e1f1a" stroke="#34d399" stroke-width="1.6"/>
        <text x="544" y="137" text-anchor="middle" fill="#6ee7b7" font-size="5.4" font-weight="800" transform="rotate(-90 544 137)">UPS</text>
      </g>

      <g class="s66_ready">
        <rect x="394" y="42" width="144" height="26" rx="13" fill="#0e1f1a" stroke="#34d399" stroke-width="2"/>
        <text x="466" y="59" text-anchor="middle" fill="#a7f3d0" font-size="8.2" font-weight="800">READY FOR HANDOVER ✓</text>
        <text x="384" y="44" fill="#f0cb78" font-size="13" class="s66_spark">✦</text>
        <text x="542" y="46" fill="#22d3ee" font-size="12" class="s66_spark">✦</text>
      </g>

      <g class="s66_usb_fly"><rect x="172" y="114" width="22" height="12" rx="3" fill="#f0cb78"/><rect x="194" y="116" width="8" height="8" rx="1.5" fill="#94a3b8"/><text x="183" y="109" text-anchor="middle" fill="#fde68a" font-size="6.4" font-weight="800">USB</text></g>

      <g class="s66_tech">
        <rect x="-7" y="33" width="6" height="19" rx="3" fill="#334155" class="s66_leg_l"/>
        <rect x="2" y="33" width="6" height="19" rx="3" fill="#1e293b" class="s66_leg_r"/>
        <rect x="-10" y="11" width="21" height="24" rx="6" fill="#1e293b" stroke="#38bdf8" stroke-width="1.4"/>
        <rect x="8" y="14" width="14" height="5" rx="2.5" fill="#fde68a"/>
        <circle cx="0" cy="-1" r="10" fill="#fde68a"/>
        <circle cx="-3.3" cy="-2" r="1.4" fill="#0f172a" class="s66_blink"/>
        <circle cx="3.3" cy="-2" r="1.4" fill="#0f172a" class="s66_blink"/>
        <path d="M-3.2 3 Q0 6 3.2 3" fill="none" stroke="#0f172a" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M-10.5 -5 A10.5 8.5 0 0 1 10.5 -5 Z" fill="#f0cb78"/>
        <rect x="-12.5" y="-6" width="25" height="3" rx="1.5" fill="#d9a645"/>
      </g>

      <rect x="0" y="182" width="560" height="28" fill="#0b101b"/>
      <line x1="0" y1="182" x2="560" y2="182" stroke="#1e293b" stroke-width="1"/>
      <g class="s66_p1"><rect x="14" y="188" width="166" height="16" rx="8" fill="#1b1812" stroke="#f0cb78" stroke-width="1"/><text x="97" y="199" text-anchor="middle" fill="#fde68a" font-size="8" font-weight="700">1. Export Universal Package</text></g>
      <g class="s66_p2"><rect x="197" y="188" width="166" height="16" rx="8" fill="#101c28" stroke="#38bdf8" stroke-width="1"/><text x="280" y="199" text-anchor="middle" fill="#bae6fd" font-size="8" font-weight="700">2. Carry USB to AURA Hub</text></g>
      <g class="s66_p3"><rect x="380" y="188" width="166" height="16" rx="8" fill="#0e1f1a" stroke="#34d399" stroke-width="1"/><text x="463" y="199" text-anchor="middle" fill="#a7f3d0" font-size="8" font-weight="700">3. Auto-Boot &amp; Handover ✓</text></g>
    </svg>
  `,
};
