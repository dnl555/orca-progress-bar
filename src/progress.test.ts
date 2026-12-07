import { assert, test } from 'orca/testing'
import type { PluginEvents, PluginHooks } from 'orca/worker'
import { findMarker, onStatus, onTool, parseMarker, statusBar, type Agents, type State } from './progress'

test('parses a marker line', () => {
  assert.deepEqual(parseMarker('##progress 18/28 deploy hooks (test)'), {
    done: 18,
    total: 28,
    label: 'deploy hooks',
    stage: 'test'
  })
  assert.deepEqual(parseMarker('##progress 3/10'), { done: 3, total: 10, label: '' })
  assert.deepEqual(parseMarker('##progress 1/2 build'), { done: 1, total: 2, label: 'build' })
  assert.equal(parseMarker('progress 1/2'), null)
  assert.equal(parseMarker('##progress 1/0 bad'), null)
})

test('takes the last marker, output before command', () => {
  const out = { stdout: 'x\n##progress 1/4 a\nlog\n##progress 2/4 a\n' }
  assert.deepEqual(findMarker({ command: 'echo "##progress 9/9 cmd"' }, out)?.done, 2)
  assert.deepEqual(findMarker({ command: 'echo "##progress 9/9 cmd"' }, undefined)?.done, 9)
  assert.equal(findMarker({ command: 'ls' }, { stdout: 'a' }), null)
  // Other agents may send plain strings or arrays.
  assert.equal(findMarker(['sh', '-c', 'echo "##progress 5/6 x"'], 'oops')?.done, 5)
})

const tool = (terminalId: string, input: unknown, output?: unknown) =>
  ({ agent: 'claude', workspaceId: null, terminalId, tool: 'Bash', input, output }) as PluginHooks['agent.tool.after']['event']

test('counts tool calls and keeps progress per agent', () => {
  let a: Agents = {}
  a = onTool(a, tool('t1', { command: 'ls' }), 100)
  a = onTool(a, tool('t1', { command: 'echo' }, { stdout: '##progress 1/3 tests' }), 200)
  a = onTool(a, tool('t2', { command: 'ls' }), 300)
  assert.equal(a.t1.tools, 2)
  assert.equal(a.t1.agent, 'claude')
  assert.deepEqual(a.t1.progress, { done: 1, total: 3, label: 'tests', at: 200 })
  assert.equal(a.t2.tools, 1)
  assert.equal(a.t2.progress, undefined)
  // No terminal to tie it to: ignored.
  assert.deepEqual(onTool(a, { ...tool('x', {}), terminalId: undefined }, 1), a)
})

const status = (
  terminalId: string,
  state: State,
  at: number,
  title = 'agent'
): PluginEvents['agent.status.changed'] => ({
  workspaceId: null,
  paneKey: 'p-' + terminalId,
  terminalId,
  title,
  state,
  receivedAt: at
})

test('tracks status, and a new turn after done starts fresh', () => {
  let a: Agents = {}
  a = onStatus(a, status('t1', 'working', 10, 'fix bug'), 10)
  a = onTool(a, tool('t1', {}, { stdout: '##progress 2/2 x' }), 20)
  assert.equal(a.t1.state, 'working')
  assert.equal(a.t1.title, 'fix bug')
  assert.equal(a.t1.since, 10)
  a = onStatus(a, status('t1', 'waiting', 30), 30)
  assert.equal(a.t1.tools, 1, 'waiting keeps the turn')
  a = onStatus(a, status('t1', 'done', 40), 40)
  a = onStatus(a, status('t1', 'working', 50), 50)
  assert.equal(a.t1.tools, 0)
  assert.equal(a.t1.progress, undefined)
  assert.equal(a.t1.since, 50)
})

test('falls back to paneKey and drops agents done for an hour', () => {
  let a: Agents = {}
  a = onStatus(a, { ...status('t1', 'done', 0), terminalId: undefined }, 0)
  assert.ok(a['p-t1'])
  a = onStatus(a, status('t2', 'working', 3_600_001), 3_600_001)
  assert.equal(a['p-t1'], undefined)
  assert.ok(a.t2)
})

test('status bar shows the latest active progress, else a summary', () => {
  assert.deepEqual(statusBar({}), { text: '', visible: false })
  let a: Agents = {}
  a = onStatus(a, status('t1', 'working', 1), 1)
  a = onStatus(a, status('t2', 'waiting', 1), 1)
  a = onStatus(a, status('t3', 'done', 1), 1)
  assert.deepEqual(statusBar(a), { text: '1 working, 1 waiting', tone: 'warning', visible: true })
  a = onTool(a, tool('t1', {}, { stdout: '##progress 18/28 deploy hooks (test)' }), 5)
  a = onTool(a, tool('t3', {}, { stdout: '##progress 1/9 old' }), 9)
  assert.deepEqual(statusBar(a), {
    text: 'deploy hooks 18/28 (test)',
    tone: 'warning',
    visible: true
  })
})
