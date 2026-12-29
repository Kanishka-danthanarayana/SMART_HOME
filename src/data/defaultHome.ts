import { DeviceType, HomeConfig, SmartDevice } from '../types';
import { CUSTOMER_CAD_BLUEPRINT } from './cadBlueprint';

function buildDevicesFromCustomerBlueprint(): SmartDevice[] {
  const floorLayers = [...(CUSTOMER_CAD_BLUEPRINT.layers || [])]
    .filter((l) => l.kind === 'floor')
    .sort((a, b) => a.elevationMeters - b.elevationMeters);
  const floorIdxMap = new Map(floorLayers.map((l, idx) => [l.id, idx]));

  const kindMap: Record<string, { type: DeviceType; wattage: number; level: number }> = {
    bulb: { type: 'light', wattage: 25, level: 95 },
    strip: { type: 'strip', wattage: 32, level: 90 },
    fan: { type: 'fan', wattage: 55, level: 70 },
    ac: { type: 'ac', wattage: 1200, level: 22 },
    tv: { type: 'tv', wattage: 140, level: 100 },
  };

  return (CUSTOMER_CAD_BLUEPRINT.smartDevices || []).map((sd, idx) => {
    const meta = kindMap[sd.kind] || kindMap.bulb;
    const floor = floorIdxMap.get(sd.layerId) ?? 0;
    const floorLabel = (floorLayers[floor]?.name || `Floor ${floor + 1}`).replace(/\s*Floor$/i, '');
    const stableId = sd.deviceId || sd.id || `dev_cad_${idx}`;
    return {
      id: stableId,
      deviceId: stableId,
      name: sd.name || `Light ${idx + 1}`,
      room: sd.room && sd.room !== 'Room' ? sd.room : `${floorLabel} · Zone`,
      floor,
      type: meta.type,
      on: idx % 3 !== 2,
      level: meta.level,
      wattage: meta.wattage,
      zigbeeTopic: sd.zigbeeTopic || `zigbee2mqtt/${stableId}`,
      lqi: 228,
      installationStatus: 'installed',
      syncState: 'idle',
      position: { x: sd.x, z: sd.y },
    };
  });
}

const DEFAULT_DEVICES = buildDevicesFromCustomerBlueprint();

export const DEFAULT_HOME_CONFIG: HomeConfig = {
  homeName: 'AURA Smart Villa',
  customerName: 'Customer 1 • 2-Story 3D Smart Home',
  hubUrl: 'wss://home01.yourbrand.com/ws',
  cadBlueprint: CUSTOMER_CAD_BLUEPRINT,
  rooms: [
    { id: 'f1-main', name: '1st Floor', floor: 0, bounds: { x: 0, z: 0, w: 8, d: 10 }, accentColor: '#e5b869' },
    { id: 'f2-main', name: '2nd Floor', floor: 1, bounds: { x: 0, z: 0, w: 8, d: 10 }, accentColor: '#e5b869' },
  ],
  devices: DEFAULT_DEVICES,
};
