// Runs src/worker.ts's activate(orca) with the orca object Orca passes, over a mock host.
import { assert, mockHost, mountWorker, test } from 'orca/testing'
import * as main from './worker'

test('tracks agents from status and tool calls, and shows progress', async () => {
  const host = mockHost()
  const worker = await mountWorker(main, { host })
  await worker.emit('agent.status.changed', {
    workspaceId: null,
    paneKey: 'p1',
    terminalId: 't1',
    title: 'deploy',
    state: 'working',
    receivedAt: 1
  })
  await worker.hooks.fire('agent.tool.after', {
    agent: 'claude',
    workspaceId: null,
    terminalId: 't1',
    tool: 'Bash',
    input: { command: 'echo "##progress 18/28 deploy hooks (test)"' },
    output: { stdout: '##progress 18/28 deploy hooks (test)' }
  })
  await new Promise((r) => setTimeout(r, 0))

  const { agents } = await worker.request('agents.get')
  assert.equal(agents.t1.tools, 1)
  assert.equal(agents.t1.progress?.done, 18)
  const updates = host.callsOf('statusBar.update') as { text: string }[]
  assert.equal(updates.at(-1)?.text, 'deploy hooks 18/28 (test)')
  assert.equal(worker.posts.at(-1)?.event, 'agents.changed')
  assert.deepEqual(worker.refusals, [])
  await worker.deactivate()
})
