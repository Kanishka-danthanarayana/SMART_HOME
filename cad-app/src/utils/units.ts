import { BlueprintProject, CadUnitSystem } from '../types';

export const METERS_PER_FOOT = 0.3048;
export const FEET_PER_METER = 1 / METERS_PER_FOOT;

export const GRID_PRESETS_FEET = [0.25, 0.5, 1, 2, 5] as const;
export const GRID_PRESETS_METERS = [0.25, 0.5, 1.0, 2.0] as const;

export const POLE_PRESETS_FEET = [0.5, 0.75, 1, 1.5] as const;
export const POLE_PRESETS_METERS = [0.2, 0.25, 0.35, 0.5] as const;

export function getDisplayUnits(project?: Pick<BlueprintProject, 'displayUnits'> | null): CadUnitSystem {
  return project?.displayUnits === 'meters' ? 'meters' : 'feet';
}

export function unitSuffix(unit: CadUnitSystem): string {
  return unit === 'feet' ? 'ft' : 'm';
}

export function metersToFeet(meters: number): number {
  return meters * FEET_PER_METER;
}

export function feetToMeters(feet: number): number {
  return feet * METERS_PER_FOOT;
}

export function toDisplayValue(meters: number, unit: CadUnitSystem, decimals = 2): number {
  const raw = unit === 'feet' ? metersToFeet(meters) : meters;
  return Number(raw.toFixed(decimals));
}

export function fromDisplayValue(displayVal: number, unit: CadUnitSystem): number {
  if (!Number.isFinite(displayVal)) return 0;
  const meters = unit === 'feet' ? feetToMeters(displayVal) : displayVal;
  return Number(meters.toFixed(4));
}

export function formatLength(meters: number, unit: CadUnitSystem, decimals = 2): string {
  const val = unit === 'feet' ? metersToFeet(meters) : meters;
  const clean = Math.abs(val) < 1e-6 ? 0 : val;
  return `${clean.toFixed(decimals)}${unitSuffix(unit)}`;
}

export function formatSignedLength(meters: number, unit: CadUnitSystem, decimals = 2): string {
  const val = unit === 'feet' ? metersToFeet(meters) : meters;
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals)}${unitSuffix(unit)}`;
}

export function formatCompactScale(meters: number, unit: CadUnitSystem): string {
  const val = unit === 'feet' ? metersToFeet(meters) : meters;
  const rounded = Number(val.toFixed(2));
  return `${rounded}${unitSuffix(unit)}`;
}
