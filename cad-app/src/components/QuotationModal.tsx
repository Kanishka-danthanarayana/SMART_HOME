import React, { useMemo, useState } from 'react';
import {
  Cpu,
  Download,
  FileSpreadsheet,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BlueprintProject } from '../types';

interface QuotationModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: BlueprintProject;
}

type HubTier = 'micro_pc' | 'n100' | 'pi5';

const HUB_TIERS: Record<
  HubTier,
  { id: HubTier; label: string; spec: string; defaultUsd: number; defaultLkr: number }
> = {
  micro_pc: {
    id: 'micro_pc',
    label: 'Refurbished Intel Micro PC / Thin Client + Mini UPS',
    spec: 'Dell Wyse 5070 / HP / Lenovo (4–8GB RAM, 128GB SSD, BIOS Auto-Boot, HA OS)',
    defaultUsd: 115,
    defaultLkr: 35000,
  },
  n100: {
    id: 'n100',
    label: 'New Intel N100 Mini PC + Mini UPS',
    spec: '8–16GB RAM, NVMe SSD, BIOS Auto-Boot, Home Assistant OS (ready for CCTV)',
    defaultUsd: 220,
    defaultLkr: 66000,
  },
  pi5: {
    id: 'pi5',
    label: 'Raspberry Pi 5 + Case + Official PSU + SSD + Mini UPS',
    spec: 'Fanless Aluminum Case, Official 27W PSU, NVMe/USB SSD, Home Assistant OS',
    defaultUsd: 195,
    defaultLkr: 59000,
  },
};

const DEFAULT_PRICES_USD = {
  hub_micro_pc: HUB_TIERS.micro_pc.defaultUsd,
  hub_n100: HUB_TIERS.n100.defaultUsd,
  hub_pi5: HUB_TIERS.pi5.defaultUsd,
  coordinator: 45,
  bulb_relay: 32,
  strip_ctrl: 38,
  fan_ctrl: 42,
  ac_ctrl: 55,
  tv_ctrl: 28,
  install_per_device: 22,
  base_commissioning: 150,
};

const DEFAULT_PRICES_LKR = {
  hub_micro_pc: HUB_TIERS.micro_pc.defaultLkr,
  hub_n100: HUB_TIERS.n100.defaultLkr,
  hub_pi5: HUB_TIERS.pi5.defaultLkr,
  coordinator: 13500,
  bulb_relay: 9500,
  strip_ctrl: 11500,
  fan_ctrl: 12500,
  ac_ctrl: 16500,
  tv_ctrl: 8500,
  install_per_device: 6500,
  base_commissioning: 45000,
};

function csvEscape(v: unknown): string {
  const s = String(v ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const QuotationModal: React.FC<QuotationModalProps> = ({ isOpen, onClose, project }) => {
  const [hubTier, setHubTier] = useState<HubTier>('micro_pc');
  const [currency, setCurrency] = useState('LKR');
  const [carePlanAnnual, setCarePlanAnnual] = useState(48000);
  const [unitPrices, setUnitPrices] = useState(DEFAULT_PRICES_LKR);

  const handleCurrencyChange = (nextCurrency: string) => {
    setCurrency(nextCurrency);
    if (nextCurrency === 'LKR') {
      setUnitPrices(DEFAULT_PRICES_LKR);
      setCarePlanAnnual(48000);
    } else if (nextCurrency === 'USD') {
      setUnitPrices(DEFAULT_PRICES_USD);
      setCarePlanAnnual(180);
    }
  };

  const summary = useMemo(() => {
    const counts = {
      bulb: 0,
      strip: 0,
      fan: 0,
      ac: 0,
      tv: 0,
      proposed: 0,
      installed: 0,
    };
    const byRoom = new Map<string, number>();
    (project.devices || []).forEach((d) => {
      counts[d.kind] = (counts[d.kind] || 0) + 1;
      if (d.installationStatus === 'installed') counts.installed++;
      else counts.proposed++;
      const rKey = d.room || 'Unassigned Room';
      byRoom.set(rKey, (byRoom.get(rKey) || 0) + 1);
    });
    const totalDevices = project.devices?.length || 0;
    return { counts, totalDevices, byRoom: Array.from(byRoom.entries()) };
  }, [project.devices]);

  if (!isOpen) return null;

  const selectedHub = HUB_TIERS[hubTier];
  const hubKey =
    hubTier === 'micro_pc' ? 'hub_micro_pc' : hubTier === 'n100' ? 'hub_n100' : 'hub_pi5';
  const hubPrice = unitPrices[hubKey];

  const lineItems = [
    {
      key: hubKey,
      category: 'Core Hub',
      item: selectedHub.label,
      note: selectedHub.spec,
      qty: 1,
      unitPrice: hubPrice,
    },
    {
      key: 'coordinator',
      category: 'Zigbee Radio',
      item: 'Zigbee Coordinator (SONOFF ZBDongle-E / SLZB-06)',
      note: 'Includes 1m USB 2.0 extension / PoE mounting',
      qty: 1,
      unitPrice: unitPrices.coordinator,
    },
    ...(summary.counts.bulb > 0
      ? [
          {
            key: 'bulb_relay',
            category: 'Lighting',
            item: 'Light / Bulb — Smart Light Relay',
            note: 'Preserves 100% manual wall switch operation',
            qty: summary.counts.bulb,
            unitPrice: unitPrices.bulb_relay,
          },
        ]
      : []),
    ...(summary.counts.strip > 0
      ? [
          {
            key: 'strip_ctrl',
            category: 'Accent LED',
            item: 'LED Strip — Smart LED Controller',
            note: 'Dimming & scene control',
            qty: summary.counts.strip,
            unitPrice: unitPrices.strip_ctrl,
          },
        ]
      : []),
    ...(summary.counts.fan > 0
      ? [
          {
            key: 'fan_ctrl',
            category: 'Ventilation',
            item: 'Ceiling Fan — Smart Fan Controller',
            note: 'Local control via AURA Hub',
            qty: summary.counts.fan,
            unitPrice: unitPrices.fan_ctrl,
          },
        ]
      : []),
    ...(summary.counts.ac > 0
      ? [
          {
            key: 'ac_ctrl',
            category: 'Climate',
            item: 'Air Conditioner (AC) — Smart IR Blaster',
            note: 'Temperature & schedule control (inverter-safe)',
            qty: summary.counts.ac,
            unitPrice: unitPrices.ac_ctrl,
          },
        ]
      : []),
    ...(summary.counts.tv > 0
      ? [
          {
            key: 'tv_ctrl',
            category: 'Media',
            item: 'Smart TV — Integration / Power Monitor Plug',
            note: 'Status & power automation',
            qty: summary.counts.tv,
            unitPrice: unitPrices.tv_ctrl,
          },
        ]
      : []),
    {
      key: 'base_commissioning',
      category: 'Service',
      item: 'AURA Hub Setup, AURA 3D Digital Twin Mapping & Handover',
      note: 'Includes Tailscale installer setup & 4-point outage test',
      qty: 1,
      unitPrice: unitPrices.base_commissioning,
    },
    ...(summary.totalDevices > 0
      ? [
          {
            key: 'install_per_device',
            category: 'Labor',
            item: 'Licensed Electrician Installation & Commissioning (per point)',
            note: 'Mains-voltage wiring & safety test',
            qty: summary.totalDevices,
            unitPrice: unitPrices.install_per_device,
          },
        ]
      : []),
  ];

  const hardwareTotal = lineItems.reduce((sum, li) => sum + li.qty * li.unitPrice, 0);

  const handleDownloadCsv = () => {
    const header = ['Category', 'Item', 'Notes', 'Qty', `Unit Price (${currency})`, `Total (${currency})`];
    const rows = lineItems.map((li) => [
      li.category,
      li.item,
      li.note,
      li.qty,
      li.unitPrice,
      li.qty * li.unitPrice,
    ]);
    rows.push(['Summary', 'Turnkey Hardware + Installation Total', '', '', '', hardwareTotal]);
    rows.push([
      'Care Plan (RMR)',
      '3 Months Complimentary, then Annual Care Plan',
      'Remote access (Nabu Casa), encrypted off-site backups, tested updates & priority support',
      1,
      carePlanAnnual,
      carePlanAnnual,
    ]);
    rows.push([]);
    rows.push(['Device Schedule', 'Device ID', 'Name', 'Room', 'Type', 'Status / HA Entity']);
    (project.devices || []).forEach((d) => {
      rows.push([
        d.layerId,
        d.deviceId || d.id,
        d.name,
        d.room,
        d.kind,
        `${d.installationStatus || 'proposed'}${d.entityId ? ` (${d.entityId})` : ''}`,
      ]);
    });

    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.projectName.toLowerCase().replace(/\s+/g, '_')}_bom_quote.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[92dvh] rounded-2xl bg-[#111520] border border-slate-700 shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3 bg-[#0d1017]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-base text-white">
                Equipment List &amp; Customer Quotation
              </h2>
              <p className="text-[11px] text-slate-400">
                {project.projectName} • {summary.totalDevices} smart points ({summary.counts.proposed} proposed, {summary.counts.installed} installed)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={currency}
              onChange={(e) => handleCurrencyChange(e.target.value)}
              className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
            >
              <option value="LKR">LKR</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="GBP">GBP</option>
            </select>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs flex items-center gap-1.5 text-slate-200"
            >
              <Printer className="w-3.5 h-3.5" /> Print / PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* Standardized Hub Kit Picker */}
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" /> Select Standard Home Assistant Hub Kit
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(Object.values(HUB_TIERS) as Array<(typeof HUB_TIERS)[HubTier]>).map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setHubTier(tier.id)}
                  className={`p-3 rounded-xl border text-left transition ${
                    hubTier === tier.id
                      ? 'bg-amber-400/15 border-amber-400/60 text-white'
                      : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <p className="font-semibold text-sm leading-snug">{tier.label}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{tier.spec}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Itemized BOM Table */}
          <div className="rounded-xl border border-slate-800 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-900 text-[11px] text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-3 py-2.5">Item</th>
                  <th className="px-3 py-2.5 text-center">Qty</th>
                  <th className="px-3 py-2.5 text-right">Unit ({currency})</th>
                  <th className="px-3 py-2.5 text-right">Total ({currency})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {lineItems.map((li) => (
                  <tr key={li.key} className="hover:bg-white/[0.02]">
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-slate-100">{li.item}</p>
                      <p className="text-[10px] text-slate-400">{li.note}</p>
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono text-amber-200">{li.qty}</td>
                    <td className="px-3 py-2.5 text-right">
                      <input
                        type="number"
                        min={0}
                        value={li.unitPrice}
                        onChange={(e) =>
                          setUnitPrices((p) => ({
                            ...p,
                            [li.key]: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="w-24 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-right font-mono text-white"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-white">
                      {(li.qty * li.unitPrice).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-900/90 border-t border-slate-700">
                <tr>
                  <td colSpan={3} className="px-3 py-3 text-right font-semibold text-slate-200">
                    Turnkey Hardware + Installation Total
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-bold text-base text-emerald-300">
                    {currency} {hardwareTotal.toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Care Plan (RMR) */}
          <div className="p-4 rounded-xl bg-sky-500/10 border border-sky-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="font-semibold text-sky-200 flex items-center gap-1.5 text-sm">
                <ShieldCheck className="w-4 h-4" /> AURA Care Plan (Recurring Maintenance)
              </p>
              <p className="text-[11px] text-slate-300">
                Includes <strong>3 months complimentary</strong>, then billed annually: remote access
                (Nabu Casa + voice assistants), automated encrypted off-site backups, tested security
                updates, and priority remote support via Tailscale.
              </p>
            </div>
            <div className="shrink-0 flex items-center gap-2">
              <span className="text-[11px] text-slate-400">{currency} / year</span>
              <input
                type="number"
                min={0}
                value={carePlanAnnual}
                onChange={(e) => setCarePlanAnnual(Math.max(0, Number(e.target.value) || 0))}
                className="w-24 px-2 py-1.5 rounded bg-slate-900 border border-sky-400/40 text-right font-mono text-white"
              />
            </div>
          </div>

          {/* Room Breakdown */}
          {summary.byRoom.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                Room Breakdown ({summary.byRoom.length} rooms)
              </p>
              <div className="flex flex-wrap gap-2">
                {summary.byRoom.map(([room, count]) => (
                  <span
                    key={room}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-200"
                  >
                    {room}: <strong className="text-amber-300">{count}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
