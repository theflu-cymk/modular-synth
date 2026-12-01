import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function formatParam(value: number, unit?: string, digits = 2) {
  if (unit === 'Hz' && value >= 1000) return `${(value / 1000).toFixed(value >= 10000 ? 1 : 2)}k`;
  const rounded = Number.isInteger(value) ? value.toString() : value.toFixed(digits);
  return unit ? `${rounded}${unit === '%' ? '%' : ` ${unit}`}` : rounded;
}
