export type LayerKind = 'floor' | 'roof';

export interface CadLayer {
  id: string;
  name: string;
  kind: LayerKind;
  elevationMeters: number; // e.g., 0 for Ground, 3.0 for 1st Floor
  parentLayerId?: string;  // for 'roof' sub-layers: which floor this roof belongs to
  roofOrder?: number;      // 1, 2, 3... vertical stacking order above parent floor (Roof 2 sits on top of Roof 1)
  visible: boolean;
  opacity: number; // 0 to 1 (so any floor/layer can be semi-transparent!)
}

export interface ReferenceImage {
  dataUrl: string;
  name: string;
  visible: boolean;
  opacity: number; // 0 to 1
  x: number; // world meters offset
  y: number;
  scale: number; // pixels-per-meter / scale multiplier
  rotationDeg: number;
}

export type ToolType =
  | 'select'
  | 'pan'
  | 'eraser'
  | 'wall'
  | 'window'
  | 'door'
  | 'glass'
  | 'staircase'
  | 'fence'
  | 'balcony'
  | 'floor_slab'
  | 'floor_cut'
  | 'floor_level'
  | 'pole'
  | 'roof_ridge'
  | 'roof_slope'
  | 'roof_point'
  | 'device_bulb'
  | 'device_fan'
  | 'device_ac'
  | 'device_tv'
  | 'device_strip';

export type HingeSide = 'start' | 'end';
export type SwingDir = 1 | -1; // +1 or -1 perpendicular side of the wall/line

export interface LineElement {
  id: string;
  layerId: string;
  kind: 'wall' | 'window' | 'door' | 'glass' | 'fence' | 'balcony' | 'floor_slab' | 'floor_cut' | 'roof_ridge';
  x1: number; // in meters (grid units)
  y1: number;
  x2: number;
  y2: number;
  thickness?: number;
  // For doors & windows:
  hingeSide?: HingeSide; // which endpoint is hinged
  swingDir?: SwingDir;   // which side it opens/faces
  label?: string;
}

export interface RectElement {
  id: string;
  layerId: string;
  kind: 'balcony' | 'staircase' | 'roof_slope';
  x: number; // top-left X in meters
  y: number; // top-left Y in meters
  w: number;
  h: number;
  // For staircase:
  direction?: 'up_north' | 'up_south' | 'up_east' | 'up_west';
  floorConnection?: 'going_up' | 'going_down'; // whether stairs go UP from this floor or DOWN from this floor
  floorPin?: { x: number; y: number }; // exact point/end that touches this floor (draggable!)
  stairLink?: string; // shared letter (e.g. "A", "B") linking two stair segments or floor endings into one continuous stair
  cutOpeningAbove?: boolean;
  // For roof_slope:
  peakHeight?: number;
  label?: string;
}

export interface DeviceElement {
  id: string;
  deviceId?: string;
  layerId: string;
  kind: 'bulb' | 'fan' | 'ac' | 'tv' | 'strip';
  x: number;
  y: number;
  name: string;
  room: string;
  zigbeeTopic: string;
  entityId?: string;
  installationStatus?: 'proposed' | 'installed';
}

export interface PoleElement {
  id: string;
  layerId: string;
  x: number;
  y: number;
  size: number; // width/diameter in meters, e.g. 0.25
  shape: 'square' | 'round';
  label?: string;
}

export interface RoofPointElement {
  id: string;
  layerId: string;
  x: number;
  y: number;
  level: number; // 1 = highest peak for this roof layer; 2, 3, 4... = progressively lower; same numbers = same height
  label?: string;
}

export interface FloorZoneElement {
  id: string;
  layerId: string;
  points: Array<{ x: number; y: number }>;
  wallHeightPercent: number; // 100 = standard full wall; 50 = floor raises +50% & wall height 50%; 150 = floor drops -50% & wall height 150%
  label?: string;
}

export interface BlueprintProject {
  projectName: string;
  gridSizeMeters: number; // e.g., 0.5m or 1.0m per grid square
  autoStraighten: boolean;
  snapToGrid: boolean;
  layers: CadLayer[];
  activeLayerId: string;
  referenceImage: ReferenceImage | null;
  lines: LineElement[];
  rects: RectElement[];
  poles?: PoleElement[];
  roofPoints?: RoofPointElement[];
  floorZones?: FloorZoneElement[];
  devices: DeviceElement[];
}
