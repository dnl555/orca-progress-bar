// No build step: Orca strips the types and compiles the JSX when the panel loads.
import {
  atom,
  Badge,
  Code,
  EmptyState,
  plugin,
  Progress,
  read,
  RelativeTime,
  Row,
  set,
  Stack,
  Text,
  type PanelContext
} from 'orca'
import { progressText, type Agent, type Agents } from './progress'

const agents = atom<Agents>({})

const STATES = {
  working: { label: 'working', tone: 'accent', order: 0 },
  blocked: { label: 'waiting for you', tone: 'warning', order: 1 },
  waiting: { label: 'waiting for you', tone: 'warning', order: 1 },
  done: { label: 'idle', tone: 'neutral', order: 2 }
} as const

export function setup(ctx: PanelContext): void {
  ctx.subscriptions.push(plugin.on('agents.changed', (p) => set(agents, p.agents)))
  void plugin.request('agents.get').then((p) => set(agents, p.agents))
}

function AgentRow({ agent }: { agent: Agent }) {
  const s = STATES[agent.state]
  const p = agent.progress
  return (
    <Stack gap="xs">
      <Row justify="between">
        <Text weight="medium" truncate>
          {agent.title ?? agent.agent ?? 'agent'}
        </Text>
        <Badge tone={s.tone}>{s.label}</Badge>
      </Row>
      <Text muted size="xs">
        {agent.tools} tool calls, <RelativeTime at={agent.since} format="duration" muted />
      </Text>
      {p ? <Progress label={progressText(p)} value={Math.round((p.done / p.total) * 100)} /> : null}
    </Stack>
  )
}

export default function Panel() {
  const list = Object.entries(read(agents)).sort(
    ([, a], [, b]) => STATES[a.state].order - STATES[b.state].order || b.since - a.since
  )
  if (list.length === 0)
    return (
      <EmptyState icon="gauge" title="No agents yet" description="Agents in Orca terminals show up here.">
        <Text muted size="xs">
          Progress bars need one setup step: tell your agents in CLAUDE.md or AGENTS.md to print{' '}
          <Code>##progress 3/10 label</Code> after each step. See the README.
        </Text>
      </EmptyState>
    )
  return (
    <Stack gap="lg">
      {list.map(([id, agent]) => (
        <AgentRow key={id} agent={agent} />
      ))}
    </Stack>
  )
}
