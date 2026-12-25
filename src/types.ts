export type DeviceType = 'light' | 'strip' | 'fan' | 'ac' | 'tv' | 'socket';

export type FloorLevel = number; // 0 = Ground Floor, 1 = 1st Floor, 2 = 2nd Floor, ...

export type ViewMode = 'all' | 'exploded' | `floor:${number}` | 'ground' | 'floor1' | 'floor2';

export interface SmartDevice {
  id: string;
  name: string;
  room: string;
  floor: FloorLevel;
  type: DeviceType;
  on: boolean;
  level: number; // brightness (0-100) or fan speed (0-100) or AC temp (16-30)
  wattage: number;
  zigbeeTopic: string;
  lqi: number; // Zigbee link quality 0-255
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

// ===== 2D CAD Blueprint Schema (aura-2d-cad-v1) =====
export interface CadLayer {
  id: string;
  name: string;
  kind: 'floor' | 'roof';
  elevationMeters: number;
  parentFloorId?: string;
  roofOrder?: number;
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

export interface CadFloorZone {
  id: string;
  layerId: string;
  points: Array<{ x: number; y: number }>;
  wallHeightPercent: number;
  label?: string;
}

export interface CadSmartDevice {
  id: string;
  layerId: string;
  kind: 'bulb' | 'fan' | 'ac' | 'tv' | 'strip';
  x: number;
  y: number;
  name?: string;
  room?: string;
  zigbeeTopic?: string;
}

export interface CadBlueprint {
  schema: string;
  projectName: string;
  units: string;
  gridSizeMeters: number;
  layers: CadLayer[];
  walls: CadLineSegment[];
  windows: CadLineSegment[];
  doors: CadLineSegment[];
  glassWalls: CadLineSegment[];
  fences: CadLineSegment[];
  balconyEdges: CadLineSegment[];
  floorSlabs?: CadLineSegment[];
  floorCuts?: CadLineSegment[];
  floorZones?: CadFloorZone[];
  balconies?: CadBalconyRect[];
  poles?: CadPole[];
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
  homeName: string;
  customerName: string;
  hubUrl: string;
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
