// `orca plugin check` renders the panel once per scenario.
import { defineCheck } from 'orca/testing'

export default defineCheck({
  empty: {},
  busy: {
    requests: {
      'agents.get': {
        agents: {
          t1: {
            title: 'deploy',
            agent: 'claude',
            state: 'working',
            since: Date.now() - 300_000,
            tools: 42,
            progress: { done: 18, total: 28, label: 'deploy hooks', stage: 'test', at: Date.now() }
          },
          t2: { title: 'review PR', agent: 'codex', state: 'waiting', since: Date.now() - 60_000, tools: 9 },
          t3: { title: 'docs', agent: 'claude', state: 'done', since: Date.now() - 900_000, tools: 3 }
        }
      }
    }
  }
})
