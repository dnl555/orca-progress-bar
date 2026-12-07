// `orca plugin test .` runs this in Node with the same runtime and checks Orca uses.
import { assert, mockHost, mount, test } from 'orca/testing'
import * as panel from './panel'
import type { Agents } from './progress'

const agents: Agents = {
  t1: {
    title: 'deploy',
    agent: 'claude',
    state: 'working',
    since: 1,
    tools: 7,
    progress: { done: 18, total: 28, label: 'deploy hooks', stage: 'test', at: 2 }
  },
  t2: { title: 'review', agent: 'codex', state: 'waiting', since: 1, tools: 2 }
}

test('shows an empty state, then a row per agent with a bar when it reports', async () => {
  const host = mockHost({ requests: { 'agents.get': { agents: {} } } })
  const view = await mount(panel, { host })
  assert.ok(view.find({ type: 'EmptyState' }))
  // The bar needs a line in the agent's instructions; the empty state must say so.
  assert.ok(view.find({ text: /CLAUDE\.md or AGENTS\.md/ }))

  await view.post('agents.changed', { agents })
  assert.equal(view.find({ type: 'EmptyState' }), null)
  assert.match(view.find({ testId: 't1' })!.text, /deploy.*working.*7 tool calls/s)
  assert.match(view.find({ testId: 't2' })!.text, /review.*waiting for you/s)
  const bars = view.findAll({ type: 'Progress' })
  assert.equal(bars.length, 1)
  assert.equal(bars[0].label, 'deploy hooks 18/28 (test)')
  assert.equal(bars[0].props.value, 64)
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  assert.deepEqual(view.refusals, [])
  await view.unmount()
})
