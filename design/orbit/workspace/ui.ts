import type { Agent } from './model';

export const esc = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  );

// Use the same locally licensed paths and editable vector portraits as Classic.
declare const Orbit: {
  body(agent: Agent, size: number): string;
  lucide: { icons: Record<string, [string]>; aliases: Record<string, string> };
};
export const avatar = (agent: Agent, size: number) => Orbit.body(agent, size);
export function icon(name: string, size = 16) {
  const { icons, aliases } = Orbit.lucide;
  const [paths] = icons[name] ?? icons[aliases[name]] ?? icons.circle;
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}
export function field<T extends HTMLElement = HTMLElement>(parent: ParentNode, selector: string) {
  const el = parent.querySelector<T>(selector);
  if (!el) throw Error('Missing desk control ' + selector);
  return el;
}
export function announce(text: string) {
  field(document, '#status').textContent = text;
}
