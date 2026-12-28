# Loop Harness

**Use the product to direct its development.** Tell the team what should be possible. Show it where the experience falls short. Spend review time on choices that need judgment, not on translating those choices into prompts or reconstructing what agents did.

This is a product direction, not a list of shipped capabilities. See the [interaction spec](specs/harness.md) and [offline study](design/README.md).

## One workspace, many desks

Loop Harness is a programmable desktop for working with a team of agents. **An installable desktop app is required.** A website can offer another way in, but opening a browser tab is not the desktop experience. **Loop Cloud must also run Harness**: I can leave a hosted job running when my laptop shuts down. Closing a desk disconnects a view; it never silently moves a local job to Cloud.

Use **Loop Kit 0.4.0** and its workspace system as the source of truth for what the team shares. Sign in with a **Loop account**, not a separate Harness identity, to reach hosted workspaces and personal settings. A shared identity does not give every agent access to every workspace. Keep local work and offline review available without sign-in. Kit 0.4.0 and the Cloud runtime are upcoming dependencies, not capabilities demonstrated by the current prototype.

### Build the desk where you work

Drag a replay beside a running game, stack two inspectors, then tear one out into a second window. Drop a test failure on the replay to bind it to that run. Save the arrangement as a QA desk. A designer can open the same evidence in a different layout. Every drag has a keyboard alternative. Closing a panel never deletes its source.

Turn a built-in panel over to inspect its inputs, change a binding or fork its behavior. Pick from a broad catalog of local and hosted model, tool, data and rendering providers through **Loop Registry**. Compare compatible alternatives on the same input, see what leaves the machine and what it costs, then pin a version or roll back. A missing provider should disable one capability, not strand the whole desk.

### Give the team a shared room

Think Grok Bot–style personalities, not interchangeable chat tabs. I can name a teammate, shape how they talk and when they volunteer, and choose their provider separately. A curious designer might suggest three experiments; a skeptical reviewer might ask which one we can reproduce. They stay recognizable across sessions and model changes.

Agents can message each other directly or in a room without using me as a relay. The designer asks QA for a replay; QA replies with a link to the exact run. I can follow the exchange, interrupt it or mute routine chatter. Shared messages carry only permitted context. A request is not a grant, and a conversation must stop when it runs out of budget or participants lose access.

## A workday we want

I want first-time players to find the tower without a tutorial. I play the scene, point at the causeway and say, “I lose the path here.” I don't have to know which generator owns the shoreline. Harness captures the location, seed and workspace generation, shows me what it proposes to share, and asks only about ambiguity that matters.

The designer tries warmer path lighting. The lead developer tries a clearer shoreline. QA can prepare a replay now, but cannot compare the results until both alternatives are ready. I see these relationships, the work each agent expects to change or create, and where the estimates are uncertain. I move the replay up and ask for the comparison tomorrow. I don't write four prompts.

I return to the same spot. One control switches between the baseline and the two proposals without moving my camera. I choose **neither**: “The entrance is clear, but the first turn still disappears.” The team keeps the original goal, narrows the next experiment and leaves the active game alone. When I prefer a candidate, I see the exact change, evidence and remaining risks before deciding whether to promote it.

## The first reason to switch

I can leave two agents working, close my desk and come back from another authorized view. I can tell which change needs me, which work is blocked and which evidence is real. I can deny a request, approve one bounded patch and recover after a crash without repeating a write. If a provider goes offline or a custom panel breaks, I can still inspect the last known state and reach recovery controls.

The first milestone is an ordinary working day without needing a second harness. Record each fallback and why it happened. A complete local path should require neither a managed account nor a network connection to review prior work.

## Design commitments

1. **The workspace is the center, not the chat or checkout.** A Loop Kit workspace composes versioned objects, relationships, bindings, tasks and policies. A generation pins that composition. A directory can materialize one view. A game, editor and agent can use other views of the same objects. Hosts, not views, decide what can run.
2. **Vision outlives prompts.** Goals describe outcomes and constraints. Feedback is evidence attached to something the person experienced. Agents propose revisable plans. A prompt is a structured work proposal with provenance, dependencies, estimates and a way to prove success. Its prose is one rendering.
3. **Show the smallest useful decision.** Compare independently replaceable providers in context. Preserve the baseline. Allow either, neither, or more evidence. Escalate to a combined review when proposals share a constraint. Never interpret preference as authorization.
4. **Let people shape time without becoming schedulers.** Distinguish priority, prerequisites and earliest start. Make parallel work obvious. Explain a delay at its source and let unrelated work continue. A calendar time does not grant authority.
5. **Agents are collaborators with roles.** Invite a designer, developer or reviewer into a workspace, not a maze of threads. Their handoffs carry bounded context, not inherited permissions. A role can suggest a temporary checklist, comparison lens or diagnostic widget. Keep, inspect, fork or dismiss it.
6. **The work surface is programmable.** A panel has a working face and an inspectable composition of widgets, providers and bindings. Edit where the result appears. Preview a fork against a pinned base, retain a recovery point and make reversal cheap. Harness itself should be built this way, including built-in creative tools and hosted editors.
7. **Protect the person's attention and work.** Batch routine evidence, highlight exceptions and preserve rejected alternatives. Never hide a broader write, a failed check or a stale base behind a green summary. Protect local edits when removing a materialization. Local operation must remain useful without Cloud.

## What would count as progress?

For comparable work, measure human minutes spent briefing and reviewing, repeated context entry, decisions reopened for missing evidence, and time blocked on unnecessary dependencies. Pair those numbers with missed regressions, unauthorized effects, restore success and the person's ability to explain what will happen next. More generated prompts, more agent activity or faster approvals alone are not wins.

One question stays open: should a workspace definition itself be an independently versioned object? Design for reusable compositions without assuming that copying a definition copies authority.
