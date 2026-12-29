import assert from 'node:assert/strict';
import test from 'node:test';
import { Desk } from './model.ts';

test('nested edits and evidence survive merge, including an amended split preview', () => {
  const d = new Desk();
  const original = d.task.id;
  d.split(['Describe the header', 'Use the index'], true, ['Add a header', 'Use the index']);
  d.verify('Header focus checked');
  const first = d.task;
  d.select(d.tasks[2].id);
  assert.match(d.packet(), /Header focus checked/);
  d.split(['Query', 'Order'], false);
  d.change(() => {
    d.task.prompt = 'Sort by score';
  });
  d.select(first.id);
  d.merge();
  assert.equal(d.task.id, original);
  assert.equal(d.task.prompt, 'Describe the header\n\nSort by score\n\nOrder');
  assert.match(d.task.result, /Header focus checked/);
  assert.deepEqual(d.tasks.at(-1).deps, ['search', 'index']);
  d.undo();
  assert.equal(d.siblings().length, 3);
});

test('serial steps gate downstream work and only pass direct results', () => {
  const d = new Desk();
  d.split(['One', 'Two', 'Three'], true);
  const [, one, two, three] = d.tasks;
  d.select(two.id);
  d.verify('Premature');
  assert.equal(two.done, false);
  d.select(one.id);
  d.verify('First result');
  d.select(two.id);
  d.verify('Second result');
  d.select(three.id);
  assert.match(d.packet(), /Second result/);
  assert.doesNotMatch(d.packet(), /First result/);
  d.verify('Third result');
  d.select(one.id);
  d.verify('Corrected first result');
  assert.equal(two.done || three.done, false);
});

test('an upstream reassignment, agent instruction or goal edit invalidates verification', () => {
  const d = new Desk();
  d.verify('Done');
  d.assign('forge');
  assert.equal(d.task.done, false);
  d.undo();
  assert.ok(d.task.done);
  d.change(() => {
    d.owner(d.task).instruction = 'Run the test suite.';
  });
  assert.equal(d.task.done, false);
  d.undo();
  d.setGoal('A different outcome');
  assert.equal(
    d.tasks.some((t) => t.done),
    false,
  );
  assert.equal(d.ready(d.task), false);
});

test('parallel parts join, preserve the original duration, and support undo', () => {
  const d = new Desk();
  d.change(() => {
    d.task.minutes = 1;
  });
  const text = d.task.prompt;
  d.split(text.split('\n\n'), false);
  assert.equal(d.tasks.at(-1).deps.length, 4);
  for (const part of d.siblings()) assert.deepEqual(part.deps, ['scope']);
  d.merge();
  assert.equal(d.task.minutes, 1);
  assert.equal(d.task.prompt, text);
  d.undo();
  d.change(() => {
    d.task.minutes = 12;
  });
  d.merge();
  assert.equal(d.task.minutes, 14);
  d.start('New plan');
  assert.equal(d.tasks.length, 1);
  d.undo();
  assert.equal(d.tasks.length, 4);
});
