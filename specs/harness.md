# Loop Harness · directing and reviewing work

Proposed product behavior, not a Loop Kit wire format. See the [vision](../VISION.md), [interactive fixture](../design/desk/index.html) and Loop Kit's [derived workspace model](https://github.com/isaac10334/loop/blob/main/specs/derived-workspace-and-meta-graph.md) and [proposed variant protocol](https://github.com/isaac10334/loop/blob/main/specs/workspace/variant-protocol.md).

## 1. Shared identity, different surfaces

A workspace composes versioned objects, relationships, bindings, tasks and policies. A generation pins a resolution. A **view** is a representation, a **projection** specifies its mapping, and a **materialization** realizes it, e.g. in a directory. A mount is live; an export is detached. Reconciliation proposes edits against the recorded base, not whichever generation happens to be current. Protect dirty edits before removing a materialization. An independent local workspace and a local view of a Cloud workspace are distinct choices. Git/GitHub is a configurable sync adapter with an explicit accepted writer and conflict policy, not workspace identity.

Show workspace and generation beside a view switcher. Switching views must not duplicate objects or expand grants. A host grants operations to a session and disposes handles on close. A role is not a principal or a grant. Cross-workspace references require explicit scoped read access; reveal omitted context and prevent onward sharing by default.

## 2. From experience to intent

A goal names an outcome, boundaries, owner and success evidence. A feedback item references that goal, workspace, generation, object key and revision, view, local anchor (e.g. normalized coordinates or a semantic control), relevant provider pins and optional reproduction inputs. Record what was observed separately from a suggested fix. Attach only explicitly reviewed context; do not capture the desktop, whole transcript or unrelated files. Provide an equivalent keyboard action. If the object moves, resolve by identity and revision or mark the anchor stale, never silently retarget it by path.

Annotate directly on a running view. Expand a pin into editable text without moving the underlying scene. An agent may propose an inline control, a temporary checklist or a comparison. Reveal how a widget is wired in the same place. A retained fork gets a new key and upstream lineage; preview before promoting, snapshot the previous selection, restore by proposing another change. Reduced motion and keyboard navigation must not require waiting for animation.

## 3. A prompt is a versioned work proposal

| Field | Required behavior |
| --- | --- |
| Identity and why | Stable task ID, proposal revision, goal and feedback references, proposer and assigned role. Show changes since prior review. |
| Work | Editable instruction, inputs, pinned base, expected output and acceptance check. The model suggests; the operator can split, edit, defer or cancel. |
| Estimated footprint | Separate reads, existing objects to change, new objects to create, unknowns, duration range and confidence. Include provider/capability requirements. Re-estimate on edits; disclose widening before execution. An estimate is not a grant. |
| Order | Priority among eligible peers, prerequisite IDs with required results, earliest start and time zone. Resolve local time to an unambiguous instant and display it locally. |
| Evidence | Run identity, observed footprint, checks, artifacts and remaining decisions. Distinguish proposal, task definition and actual run. |

Show **ready together**, **scheduled**, **waiting on**, **needs a decision** and **verified** separately. Reordering changes priority only. Editing an edge is an explicit action: reject cycles and missing references. Scheduling sets a lower bound, not a deadline or authorization. A task is eligible only after that instant, verified prerequisite results, fresh pins, policy checks, conflict checks and capacity. Two writes to the same object, overlapping create identities or an unresolved read/write hazard require isolation or serialization. Disjoint object lists alone do not prove combined budget or policy safety.

Recheck at dispatch and before effects. A changed input or revoked grant parks dependent work with a reason. Independent work can continue. Record the exact request and receipt; after interruption reconcile uncertain effects rather than retry blindly. Cancel downstream readiness on invalidated evidence. No silent catch-up execution after a missed schedule. A real scheduler needs durable storage, time-zone handling, explicit restart policy, denial, cancellation and replay tests.

## 4. Review by substitution

Pin baseline, proposal identities, target, recipe, inputs and comparison conditions. Swap one compatible capability binding at a time in the same view. Keep camera, seed, controls and interaction state stable. Summarize changed objects, failed checks, estimated versus actual scope and new authority requests before offering promotion. Validate the full selection, even if individual candidates passed.

Record **A**, **B**, **neither** or **defer** as feedback on that exact comparison. Neither leaves the baseline active and the goal open; defer is not a vote. Preference is not approval. Promotion is a separate authorized operation against fresh pins, with evidence and rollback. A stale result stays inspectable but cannot be promoted. The accepted writer, not the preview host, advances shared history.

## 5. Fixture acceptance and limits

- Pin feedback on the lake, edit a goal and generate a plan. The goal and context should travel with the work. Reorder peers, defer a proposal and observe the dependent review stay blocked. A simulation must not schedule real prompts.
- Preview alternatives without moving the player. Choose neither, inspect the captured response, and check that the baseline and generation survive. Changing generation must invalidate the pending review.
- The prototype uses sample roles, fixed planning templates, local timestamps and artwork substitutions. Its previews and completion controls are demonstrations, not model calls, actual checks, durable authorizations or hosted jobs. The underlying Rust service remains separate.
