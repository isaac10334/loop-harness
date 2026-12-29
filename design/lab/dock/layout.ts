export type Group<Key extends string> = { id: string; active: Key; tabs: Key[] };
export type LayoutNode<Key extends string> =
  | Group<Key>
  | {
      axis: 'x' | 'y';
      f: number;
      a: LayoutNode<Key>;
      b: LayoutNode<Key>;
    };

export function group<Key extends string>(id: Key, ...more: Key[]): Group<Key> {
  return { id, active: id, tabs: [id, ...more] };
}

export function split<Key extends string>(
  axis: 'x' | 'y',
  f: number,
  a: LayoutNode<Key>,
  b: LayoutNode<Key>,
): LayoutNode<Key> {
  return { axis, f, a, b };
}

export function layout<Key extends string>(root: LayoutNode<Key>) {
  const floats: Group<Key>[] = [];
  const folded: Group<Key>[] = [];
  return { root, floats, folded, next: 0 };
}

export function leaves<Key extends string>(node: LayoutNode<Key>): Group<Key>[] {
  return 'tabs' in node ? [node] : [...leaves(node.a), ...leaves(node.b)];
}

export function groups<Key extends string>(state: ReturnType<typeof layout<Key>>) {
  return [...leaves(state.root), ...state.floats];
}
