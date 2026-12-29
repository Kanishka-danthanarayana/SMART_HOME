export type DeviceType = 'light' | 'strip' | 'fan' | 'ac' | 'tv' | 'socket';

export type FloorLevel = number; // 0 = Ground Floor, 1 = 1st Floor, 2 = 2nd Floor, ...

export type ViewMode = 'all' | 'exploded' | `floor:${number}` | 'ground' | 'floor1' | 'floor2';

export type InstallationStatus = 'proposed' | 'installed';

export type DeviceSyncState = 'idle' | 'pending' | 'confirmed' | 'unavailable' | 'failed';

export interface SmartDevice {
  id: string;
  deviceId?: string; // Stable opaque AURA device identifier independent of display name & HA entity_id
  name: string;
  room: string;
  floor: FloorLevel;
  type: DeviceType;
  on: boolean;
  level: number; // brightness (0-100) or fan speed (0-100) or AC temp (16-30)
  wattage: number;
  zigbeeTopic: string;
  lqi: number; // Zigbee link quality 0-255
  integration?: 'home_assistant' | 'zigbee2mqtt';
  entityId?: string;
  installationStatus?: InstallationStatus;
  syncState?: DeviceSyncState;
  lastError?: string;
  position: {
    x: number; // CAD X in meters
    z: number; // CAD Y in meters
  };
}

export interface RoomDefinition {
  id: string;
  name: string;
  floor: FloorLevel;
  bounds: {
    x: number;
    z: number;
    w: number;
    d: number;
  };
  accentColor: string;
}

export interface HubStatusInfo {
  adapter: string;
  configured: boolean;
  haStatus: string;
  hardwareProfile: string;
  uptimeSec: number;
}

export interface HomeAssistantEntitySummary {
  entityId: string;
  domain: string;
  name: string;
  state: string;
  on: boolean;
  level?: number;
  available: boolean;
  updatedAt: string;
}

export interface AuthUserInfo {
  userId: string;
  username?: string;
  email: string;
  displayName?: string;
  role: string;
  isAdmin?: boolean;
}

export interface AuthorizedHomeSummary {
  homeId: string;
  displayName: string;
  projectSlug?: string;
  hardwareType?: string;
  membershipRole?: string;
}

// ===== 2D CAD Blueprint Schema (aura-2d-cad-v1) =====
export interface CadLayer {
  id: string;
  name: string;
  kind: 'floor' | 'roof';
  elevationMeters: number;
  parentFloorId?: string;
  roofOrder?: number;
  roofHeightMode?: 'auto' | 'custom';
  roofLowMeters?: number;
  roofHighMeters?: number;
  stackNote?: string;
}

export interface CadLineSegment {
  id: string;
  layerId: string;
  kind: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  hingeSide?: 'start' | 'end';
  swingDir?: number;
  windowStyle?: 'half' | 'full';
  rollerState?: 'closed' | 'half' | 'open';
  gateStyle?: 'sliding' | 'swing';
  gatePoleShape?: 'square' | 'round';
  gatePoleSize?: number;
  gateOpenState?: 'closed' | 'half' | 'open';
  wallHeightMode?: 'default' | 'custom' | 'to_roof';
  wallHeightMeters?: number;
  openingBottomMode?: 'floor' | 'custom';
  openingBottomMeters?: number;
  openingTopMode?: 'wall_top' | 'custom';
  openingTopMeters?: number;
}

export interface CadBalconyRect {
  id: string;
  layerId: string;
  kind: 'balcony';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CadRoofSlopeRect {
  id: string;
  layerId: string;
  kind: 'roof_slope';
  x: number;
  y: number;
  w: number;
  h: number;
  peakHeight?: number;
}

export interface CadStaircase {
  id: string;
  layerId: string;
  kind: 'staircase';
  x: number;
  y: number;
  w: number;
  h: number;
  direction: 'up_north' | 'up_south' | 'up_east' | 'up_west';
  floorConnection?: 'going_up' | 'going_down';
  cutOpeningAbove: boolean;
  cutRect?: { x: number; y: number; w: number; h: number };
  topSlab?: { enabled: boolean; heightMeters: number; rect?: { x: number; y: number; w: number; h: number } };
  floorPin?: { x: number; y: number };
  stairLink?: string;
}

export interface CadPole {
  id: string;
  layerId: string;
  x: number;
  y: number;
  size?: number;
  radius?: number;
  shape?: 'round' | 'square';
  poleHeightMode?: 'default' | 'custom' | 'to_roof';
  poleHeightMeters?: number;
  label?: string;
}

export interface CadRoofHeightPoint {
  id: string;
  layerId: string;
  x: number;
  y: number;
  level: number;
  label?: string;
}

export interface CadVehicle {
  id: string;
  layerId: string;
  model: 'honda_grace_2015';
  x: number;
  y: number;
  rotationDeg: number;
  color?: string;
  label?: string;
}

export interface CadFloorZone {
  id: string;
  layerId: string;
  points: Array<{ x: number; y: number }>;
  wallHeightPercent: number;
  label?: string;
}

export interface CadSmartDevice {
  id: string;
  deviceId?: string;
  layerId: string;
  kind: 'bulb' | 'fan' | 'ac' | 'tv' | 'strip';
  x: number;
  y: number;
  name?: string;
  room?: string;
  zigbeeTopic?: string;
  entityId?: string;
  installationStatus?: InstallationStatus;
}

export interface CadBlueprint {
  schema: string;
  projectName: string;
  units: string;
  gridSizeMeters: number;
  layers: CadLayer[];
  walls: CadLineSegment[];
  windows: CadLineSegment[];
  wallOpenings?: CadLineSegment[];
  doors: CadLineSegment[];
  rollerDoors?: CadLineSegment[];
  glassWalls: CadLineSegment[];
  fences: CadLineSegment[];
  slidingGates?: CadLineSegment[];
  balconyEdges: CadLineSegment[];
  floorSlabs?: CadLineSegment[];
  floorCuts?: CadLineSegment[];
  floorZones?: CadFloorZone[];
  balconies?: CadBalconyRect[];
  poles?: CadPole[];
  cars?: CadVehicle[];
  staircases: CadStaircase[];
  roof: {
    heightRule?: string;
    slopes?: CadRoofSlopeRect[];
    edgesAndRidges: CadLineSegment[];
    heightPoints: CadRoofHeightPoint[];
  };
  smartDevices?: CadSmartDevice[];
}

export interface HomeConfig {
  homeId?: string;
  homeName: string;
  customerName: string;
  hubUrl: string;
  hubMode?: 'home_assistant' | 'demo';
  localHubUrl?: string;
  remoteHubUrl?: string;
  hubToken?: string;
  pin?: string;
  updatedAt?: number;
  cadBlueprint: CadBlueprint;
  rooms: RoomDefinition[];
  devices: SmartDevice[];
}

export type ConnectionStatus = 'demo' | 'connecting' | 'connected' | 'offline';
export type ConnectionMode = 'demo' | 'local' | 'remote';
