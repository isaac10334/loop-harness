export const esc = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  );

export function field<T extends HTMLElement = HTMLElement>(parent: ParentNode, selector: string) {
  const el = parent.querySelector<T>(selector);
  if (!el) throw Error('Missing element ' + selector);
  return el;
}
