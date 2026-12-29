export interface Thread {
  id: string;
  title?: string;
  members: string[];
  draft: string;
  messages: { author: string; text: string }[];
}

export const voices = {
  Curious: 'Ask a clarifying question before proposing a direction.',
  Direct: 'Lead with one concrete next step.',
  Warm: 'Encourage collaboration and explain choices gently.',
  Analytical: 'Test assumptions and point out edge cases.',
};

export interface Agent {
  id: string;
  name: string;
  role: string;
  personality: keyof typeof voices;
  manager: string | null;
  model: string;
  context: number;
  instruction: string;
  color: string;
  body: 'glyph' | 'machine' | 'character' | 'bloom';
}

export interface Task {
  id: string;
  title: string;
  prompt: string;
  owner: string;
  minutes: number;
  deps: string[];
  done: boolean;
  result: string;
  parent?: string;
}

interface Plan {
  agents: Agent[];
  tasks: Task[];
  groups: Record<string, Task & { parts: string[]; durations: number[] }>;
  selected: string;
  agent: string;
  goal: string;
}

export const estimate = (s: string) => Math.ceil(s.length / 4);
const uid = () => crypto.randomUUID();

function initial(): Plan {
  const agents: Agent[] = [
    {
      id: 'nova',
      personality: 'Curious',
      name: 'Nova',
      role: 'Coordinator',
      manager: null,
      model: 'Local · 8B',
      context: 8192,
      instruction: 'Define the contract and flag missing inputs before assigning work.',
      body: 'glyph',
      color: '#bca2ff',
    },
    {
      id: 'mira',
      personality: 'Warm',
      name: 'Mira',
      role: 'Interface designer',
      manager: 'nova',
      model: 'Local · 3B',
      context: 2048,
      instruction: 'Keep the interface keyboard accessible. Describe the states you changed.',
      body: 'character',
      color: '#ffa579',
    },
    {
      id: 'forge',
      personality: 'Direct',
      name: 'Forge',
      role: 'Developer',
      manager: 'nova',
      model: 'Local · 7B',
      context: 4096,
      instruction: 'Keep the diff focused. Use existing helpers and report changed files.',
      body: 'machine',
      color: '#76d4fb',
    },
    {
      id: 'sol',
      personality: 'Analytical',
      name: 'Sol',
      role: 'Reviewer',
      manager: 'nova',
      model: 'Local · 3B',
      context: 2048,
      instruction: 'Check edge cases. Report reproducible failures and supporting evidence.',
      body: 'bloom',
      color: '#ffdb7e',
    },
  ];
  const tasks: Task[] = [
    {
      id: 'scope',
      title: 'Define search scope',
      prompt: 'List searchable items and the fields available for matching.',
      owner: 'nova',
      minutes: 6,
      deps: [],
      done: true,
      result: 'Search task titles and agent names. Return up to eight matches with stable IDs.',
    },
    {
      id: 'search',
      title: 'Build quick open',
      prompt:
        'Add a quick open dialog to the workspace header. Focus the search field when it opens.\n\nFilter tasks and agents as the user types. Show the best matches first and include an empty state.\n\nOpen the selected item with Enter. Escape should dismiss the dialog and restore focus.',
      owner: 'mira',
      minutes: 24,
      deps: ['scope'],
      done: false,
      result: '',
    },
    {
      id: 'index',
      title: 'Index workspace items',
      prompt:
        'Build an in-memory index of task titles and agent names. Cover duplicate labels and mixed case.',
      owner: 'forge',
      minutes: 16,
      deps: ['scope'],
      done: false,
      result: '',
    },
    {
      id: 'review',
      title: 'Check keyboard flow',
      prompt:
        'Verify opening, searching and dismissing the dialog with the keyboard. Report the focus target after each action.',
      owner: 'sol',
      minutes: 10,
      deps: ['search', 'index'],
      done: false,
      result: '',
    },
  ];
  return {
    agents,
    tasks,
    groups: {},
    selected: 'search',
    agent: 'mira',
    goal: 'Find any task or agent without leaving the keyboard.',
  };
}

// Only leaves are schedulable. Archived parents keep the original assignment
// and grouping even when one of their children is split again.
export class Desk {
  // Conversations survive plan undo, but never enter a prompt or saved plan.
  readonly chats = new Map<string, Thread>();
  showChat = (_id: string) => {};
  refreshChats = () => {};
  private state = initial();
  private history: Plan[] = [];
  private listeners = new Set<() => void>();
  private editing = '';
  get tasks() {
    return this.state.tasks;
  }
  get agents() {
    return this.state.agents;
  }
  get selected() {
    return this.state.selected;
  }
  get agent() {
    return this.state.agent;
  }
  get goal() {
    return this.state.goal;
  }
  get task() {
    return this.tasks.find((t) => t.id === this.selected)!;
  }
  get canUndo() {
    return this.history.length > 0;
  }
  parent(t: Task) {
    return t.parent ? this.state.groups[t.parent] : undefined;
  }
  owner(t: Task) {
    return this.agents.find((a) => a.id === t.owner)!;
  }
  inputs(t: Task) {
    return this.tasks.filter((x) => t.deps.includes(x.id));
  }
  ready(t: Task) {
    return this.inputs(t).every((x) => x.done);
  }
  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  private notify() {
    for (const listener of this.listeners) listener();
  }
  private focus(t: Task) {
    this.state.selected = t.id;
    this.state.agent = t.owner;
  }
  showTask = () => {};
  select(id: string) {
    this.editing = '';
    this.focus(this.tasks.find((t) => t.id === id)!);
    this.notify();
    this.showTask();
  }
  inspect(id: string) {
    this.editing = '';
    this.state.agent = id;
    this.notify();
  }
  change(edit: () => void, field = '') {
    if (!field || this.editing !== field) {
      this.history.push(structuredClone(this.state));
      if (this.history.length > 60) this.history.shift();
    }
    this.editing = field;
    const verified = new Map(this.tasks.filter((t) => t.done).map((t) => [t.id, this.packet(t)]));
    edit();
    // Editing a verified input invalidates every downstream check.
    for (const t of this.tasks)
      if (
        t.done &&
        (!this.ready(t) || (verified.has(t.id) && verified.get(t.id) !== this.packet(t)))
      )
        t.done = false;
    this.notify();
  }
  undo() {
    const prior = this.history.pop();
    if (prior) {
      this.state = prior;
      this.editing = '';
      this.notify();
    }
  }
  setGoal(goal: string) {
    this.change(() => {
      this.state.goal = goal;
    }, 'goal');
  }
  verify(note: string) {
    const task = this.task;
    if (!note.trim() || !this.ready(task) || !task.prompt.trim()) return;
    this.change(() => {
      if (task.result !== note.trim()) {
        for (const t of this.tasks) if (t.deps.includes(task.id)) t.done = false;
      }
      task.result = note.trim();
      task.done = true;
    });
  }
  start(goal: string, prompt = goal) {
    const task: Task = {
      id: uid(),
      title: 'First task',
      prompt,
      owner: this.agent,
      minutes: 15,
      deps: [],
      done: false,
      result: '',
    };
    this.change(() => {
      this.state.goal = goal;
      this.state.groups = {};
      this.state.tasks = [task];
      this.focus(task);
    });
    this.showTask();
  }
  add() {
    const task: Task = {
      id: uid(),
      title: 'New task',
      prompt: '',
      owner: this.agent,
      minutes: 10,
      deps: [],
      done: false,
      result: '',
    };
    this.change(() => {
      this.tasks.push(task);
      this.focus(task);
    });
    this.showTask();
  }
  assign(id: string) {
    this.change(() => {
      this.task.owner = id;
      this.state.agent = id;
    });
  }
  split(parts: string[], serial: boolean, proposed: string[] = []) {
    if (parts.length < 2 || parts.some((p) => !p.trim()))
      throw Error('Each prompt needs an instruction.');
    const old = this.task;
    const children: Task[] = [];
    for (const [i, prompt] of parts.entries()) {
      const title =
        prompt
          .trim()
          .split(/[.?!\n]/)[0]
          .slice(0, 60) || 'Part ' + (i + 1);
      children.push({
        ...old,
        id: uid(),
        title,
        prompt,
        parent: old.id,
        done: false,
        result: '',
        minutes: Math.max(
          1,
          Math.floor(old.minutes / parts.length) + Number(i < old.minutes % parts.length),
        ),
        deps: serial && i ? [children[i - 1].id] : [...old.deps],
      });
    }
    this.change(() => {
      this.state.groups[old.id] = {
        ...old,
        parts: [...proposed],
        durations: children.map((t) => t.minutes),
      };
      this.replace([old], children, serial ? children.slice(-1) : children);
    });
  }
  siblings() {
    const parent = this.parent(this.task);
    if (!parent) return [];
    return this.tasks.filter((t) => {
      let ancestor = this.parent(t);
      while (ancestor && ancestor !== parent) ancestor = this.parent(ancestor);
      return ancestor === parent;
    });
  }
  merge() {
    const parent = this.parent(this.task);
    if (!parent) return;
    const leaves = this.siblings();
    const members = new Set(leaves.map((t) => t.id));
    const { parts, durations, ...original } = parent;
    const unchanged =
      parts.length === leaves.length && leaves.every((t, i) => t.prompt === parts[i]);
    const prompt = unchanged ? parent.prompt : leaves.map((t) => t.prompt).join('\n\n');
    const notes = leaves.filter((t) => t.result).map((t) => t.title + ' — ' + t.result);
    const restored = {
      ...original,
      prompt,
      done: false,
      deps: [...new Set(leaves.flatMap((t) => t.deps).filter((id) => !members.has(id)))],
      result: [parent.result, ...notes].filter(Boolean).join('\n'),
      minutes:
        leaves.length === durations.length && leaves.every((t, i) => t.minutes === durations[i])
          ? parent.minutes
          : leaves.reduce((n, t) => n + t.minutes, 0),
    };
    this.change(() => {
      for (const t of leaves) {
        let id = t.parent;
        while (id && id !== parent.id && this.state.groups[id]) {
          const next = this.state.groups[id].parent;
          delete this.state.groups[id];
          id = next;
        }
      }
      delete this.state.groups[parent.id];
      this.replace(leaves, [restored], [restored]);
    });
  }
  private replace(old: Task[], next: Task[], exits: Task[]) {
    const removed = new Set(old.map((t) => t.id));
    this.tasks.splice(this.tasks.indexOf(old[0]), old.length, ...next);
    for (const t of this.tasks) {
      if (!t.deps.some((id) => removed.has(id))) continue;
      t.deps = [
        ...new Set(t.deps.flatMap((id) => (removed.has(id) ? exits.map((x) => x.id) : [id]))),
      ];
      t.done = false;
    }
    this.focus(next[0]);
  }
  packet(t = this.task) {
    const a = this.owner(t);
    const inputs = this.inputs(t).map(
      (x) => x.title + ': ' + (x.done ? x.result || 'Verified' : 'Waiting for verification'),
    );
    return [
      this.goal && this.goal !== t.prompt ? 'Goal\n' + this.goal : '',
      [a.role, voices[a.personality], a.instruction].filter(Boolean).join(' — '),
      inputs.length ? 'Inputs\n' + inputs.join('\n') : '',
      'Task\n' + t.prompt,
      'Return a short result and evidence for this step.',
    ]
      .filter(Boolean)
      .join('\n\n');
  }
}
