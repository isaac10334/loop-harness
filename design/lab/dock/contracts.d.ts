interface HTMLElement {
  moveBefore?(node: Node, before: Node | null): void;
}
type Workspace = {
  attach(panel: HTMLElement, key: string): void;
  margins: Map<string, number>;
  restore(saved: Map<string, number>): void;
  glyph(key: string): string;
  description(key: string): string;
  park(keys: Set<string>): void;
  local: Map<string, string>;
  nested: boolean;
  lab: boolean;
};
interface DockHost {
  studies?: boolean;
  inset: number;
  icon(key: string): string;
  attach(surface: HTMLElement, key: string): void;
}
interface Window {
  dockThemes: Record<string, { inset?: number }>;
}
declare const paths: Record<string, string>;
declare function plate(key: string): string;
declare function icon(key: string): string;
declare function setDockFinish(material: string): boolean;
