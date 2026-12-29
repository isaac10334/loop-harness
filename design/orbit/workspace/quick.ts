import type { UiCommandElement } from '@ui-sdk/web/command';
import { field, icon } from './ui';
import './quick.css';

type Entry = { id: string; name: string; kind: string; open: () => void };

export function installQuickOpen(entries: () => Entry[]): void {
  const dialog = field<HTMLDialogElement>(document, '#quick-dialog');
  const command = field<UiCommandElement>(dialog, 'ui-command');
  const trigger = field<HTMLButtonElement>(document, '#quick');
  const actions = new Map<string, () => void>();

  trigger.innerHTML = icon('search', 15) + '<span>Quick open</span><kbd>Ctrl K</kbd>';
  trigger.setAttribute('aria-keyshortcuts', 'Control+k Meta+k');
  trigger.onclick = () => {
    const groups = new Map<string, { value: string; label: string; keywords: string[] }[]>();
    actions.clear();
    for (const { id, name, kind, open } of entries()) {
      const value = kind + ':' + id;
      const items = groups.get(kind) ?? [];
      items.push({
        value,
        label: name.trim() || 'Untitled ' + kind.toLowerCase(),
        keywords: [kind],
      });
      groups.set(kind, items);
      actions.set(value, open);
    }
    command.query = '';
    command.items = Array.from(groups, ([label, items]) => ({ type: 'group', label, items }));
    command.value = actions.keys().next().value ?? null;
    dialog.showModal();
    field(command, 'ui-command-list').scrollTop = 0;
  };
  command.addEventListener('action', ({ detail }) => {
    if (!dialog.open) return;
    dialog.close();
    actions.get(detail.value)?.();
  });
  field(dialog, 'button').onclick = () => dialog.close();
  // Command normally consumes Escape to clear the query before dismissing.
  dialog.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      dialog.close();
    },
    { capture: true },
  );
  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
    if (document.querySelector('dialog[open]')) return;
    event.preventDefault();
    trigger.click();
  });
}
