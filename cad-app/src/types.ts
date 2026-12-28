export type LayerKind = 'floor' | 'roof';
export type CadUnitSystem = 'feet' | 'meters';

export interface CadLayer {
  id: string;
  name: string;
  kind: LayerKind;
  elevationMeters: number; // e.g., 0 for Ground, 3.0 for 1st Floor
  parentLayerId?: string;  // for 'roof' sub-layers: which floor this roof belongs to
  roofOrder?: number;      // 1, 2, 3... vertical stacking order above parent floor (Roof 2 sits on top of Roof 1)
  roofHeightMode?: 'auto' | 'custom';
  roofLowMeters?: number;
  roofHighMeters?: number;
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
  | 'wall_opening'
  | 'door'
  | 'roller_door'
  | 'glass'
  | 'staircase'
  | 'fence'
  | 'sliding_gate'
  | 'balcony'
  | 'floor_slab'
  | 'floor_cut'
  | 'floor_level'
  | 'pole'
  | 'car'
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
  kind: 'wall' | 'window' | 'wall_opening' | 'door' | 'roller_door' | 'glass' | 'fence' | 'sliding_gate' | 'balcony' | 'floor_slab' | 'floor_cut' | 'roof_ridge';
  x1: number; // in meters (grid units)
  y1: number;
  x2: number;
  y2: number;
  thickness?: number;
  // For walls:
  wallHeightMode?: 'default' | 'custom' | 'to_roof'; // 'default' = 2.85m / split level, 'custom' = wallHeightMeters, 'to_roof' = fill gap up to sloped roof above
  wallHeightMeters?: number;             // custom wall height above floor base in meters
  // For doors & windows:
  hingeSide?: HingeSide; // which endpoint is hinged
  swingDir?: SwingDir;   // which side it opens/faces
  windowStyle?: 'half' | 'full'; // 'half' = standard sill-to-head window, 'full' = bottom reaches floor
  // For roller doors:
  rollerState?: 'closed' | 'half' | 'open';
  // For gates (sliding or swing, always rendered with both side poles):
  gateStyle?: 'sliding' | 'swing';
  gatePoleShape?: 'square' | 'round';
  gatePoleSize?: number;
  gateOpenState?: 'closed' | 'half' | 'open';
  // For open wall cutouts without glass/frame:
  openingBottomMode?: 'floor' | 'custom'; // 'floor' = bottom of wall (0), 'custom' = openingBottomMeters
  openingBottomMeters?: number;           // bottom limit above wall base
  openingTopMode?: 'wall_top' | 'custom'; // 'wall_top' = upper limit of wall, 'custom' = openingTopMeters
  openingTopMeters?: number;              // upper limit above wall base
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
  cutRect?: { x: number; y: number; w: number; h: number }; // optional custom opening & balustrade box (subset of stair)
  topSlab?: { enabled: boolean; heightMeters: number; rect?: { x: number; y: number; w: number; h: number } }; // optional concrete slab over staircase balcony top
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
  poleHeightMode?: 'default' | 'custom' | 'to_roof';
  poleHeightMeters?: number;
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

export type VehicleModelId = 'honda_grace_2015';

export interface VehicleElement {
  id: string;
  layerId: string;
  model: VehicleModelId;
  x: number; // center X in meters
  y: number; // center Y in meters
  rotationDeg: number; // heading degrees (0 = East +X, 90 = South +Y)
  color?: string;
  label?: string;
}

export interface BlueprintProject {
  projectName: string;
  displayUnits?: CadUnitSystem; // modeling display/grid unit ('feet' default, or 'meters'); geometry remains canonical meters
  gridSizeMeters: number; // e.g., 0.3048 (1ft) or 0.5m per grid square
  autoStraighten: boolean;
  snapToGrid: boolean;
  layers: CadLayer[];
  activeLayerId: string;
  referenceImage: ReferenceImage | null;
  lines: LineElement[];
  rects: RectElement[];
  poles?: PoleElement[];
  cars?: VehicleElement[];
  roofPoints?: RoofPointElement[];
  floorZones?: FloorZoneElement[];
  devices: DeviceElement[];
}
