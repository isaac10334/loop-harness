import { field } from '../../shared/dom';

export function $(id: 'inset'): HTMLInputElement;
export function $(id: string): HTMLElement;
export function $(id: string) {
  return field(document, '#' + CSS.escape(id));
}
export const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(value, high));
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
