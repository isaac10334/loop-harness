import { createHost } from "@loop-kit/host";
import { RecordingSurface, type UiEvent, type UiNode } from "@loop-kit/ui";

// Trusted DOM adapters render only the validated frame. The Kit owns event
// identity and the view's lifetime, not permission to execute any command.
export function surface(accept: (event: UiEvent) => void) {
  const host = createHost();
  const scope = host.scope({ name: "view" });
  const { signal } = scope;
  const channel = scope.own(new RecordingSurface(), s => s.dispose()).value;
  let revision = -1;
  let sequence = 0;
  window.addEventListener("pagehide", () => { void host.dispose(); }, { once: true });
  window.addEventListener("pageshow", event => {
    if (event.persisted) location.reload();
  });
  return {
    signal,
    render(root: UiNode) {
      channel.render({ revision: ++revision, root });
      return channel.frame!.root;
    },
    async emit(key: string, value?: string) {
      if (signal.aborted) return;
      const event = { revision, sequence: ++sequence, key };
      channel.event(value === undefined ? { ...event, type: "activate" } : { ...event, type: "change", value });
      const accepted = await channel.nextEvent();
      if (accepted && !signal.aborted) accept(accepted);
    },
  };
}
