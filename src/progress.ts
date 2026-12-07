// Pure state for the worker and panel: no host calls here, so it tests in plain Node.
import type { PluginEvents, PluginHooks } from 'orca/worker'

export type State = 'working' | 'blocked' | 'waiting' | 'done'
export type Marker = { done: number; total: number; label: string; stage?: string }
export type Agent = {
  title: string | null
  agent: string | null
  state: State
  since: number
  tools: number
  progress?: Marker & { at: number }
}
/** By terminal id (or pane key when Orca gives no terminal). */
export type Agents = Record<string, Agent>

const MARKER = /##progress\s+(\d+)\/(\d+)(?:[ \t]+([^\n]*?))?(?:[ \t]+\(([^)\n]*)\))?[ \t]*"?$/
const DONE_TTL = 60 * 60 * 1000

export function parseMarker(line: string): Marker | null {
  const m = MARKER.exec(line.trim())
  if (!m || Number(m[2]) === 0) return null
  const marker: Marker = { done: Number(m[1]), total: Number(m[2]), label: m[3] ?? '' }
  if (m[4]) marker.stage = m[4]
  return marker
}

function strings(value: unknown, into: string[] = []): string[] {
  if (typeof value === 'string') into.push(value)
  else if (value && typeof value === 'object') for (const v of Object.values(value)) strings(v, into)
  return into
}

function lastMarker(value: unknown): Marker | null {
  const lines = strings(value).flatMap((s) => s.split('\n'))
  for (let i = lines.length - 1; i >= 0; i--) {
    const marker = lines[i].includes('##progress') ? parseMarker(lines[i]) : null
    if (marker) return marker
  }
  return null
}

/** What the call printed wins; the command line is the fallback for agents that send no output. */
export function findMarker(input: unknown, output: unknown): Marker | null {
  return lastMarker(output) ?? lastMarker(input)
}

function prune(agents: Agents, now: number): Agents {
  return Object.fromEntries(
    Object.entries(agents).filter(([, a]) => a.state !== 'done' || now - a.since < DONE_TTL)
  )
}

export function onTool(
  agents: Agents,
  event: PluginHooks['agent.tool.after']['event'],
  now: number
): Agents {
  const id = event.terminalId
  if (!id) return agents
  const prev: Agent = agents[id] ?? { title: null, agent: null, state: 'working', since: now, tools: 0 }
  const marker = findMarker(event.input, event.output)
  return {
    ...agents,
    [id]: {
      ...prev,
      agent: event.agent,
      tools: prev.tools + 1,
      ...(marker ? { progress: { ...marker, at: now } } : {})
    }
  }
}

export function onStatus(
  agents: Agents,
  event: PluginEvents['agent.status.changed'],
  now: number
): Agents {
  const id = event.terminalId ?? event.paneKey
  const prev = agents[id]
  const next: Agent =
    !prev || (prev.state === 'done' && event.state !== 'done')
      ? { title: prev?.title ?? null, agent: prev?.agent ?? null, state: event.state, since: event.receivedAt, tools: 0 }
      : { ...prev, state: event.state, since: prev.state === event.state ? prev.since : event.receivedAt }
  if (event.title) next.title = event.title
  return prune({ ...agents, [id]: next }, now)
}

export function progressText(p: Marker): string {
  const label = p.label ? p.label + ' ' : ''
  return `${label}${p.done}/${p.total}` + (p.stage ? ` (${p.stage})` : '')
}

export type StatusBarState = { text: string; tone?: 'neutral' | 'warning'; visible: boolean }

export function statusBar(agents: Agents): StatusBarState {
  const list = Object.values(agents)
  const active = list.filter((a) => a.state !== 'done')
  if (active.length === 0) return { text: '', visible: false }
  const waiting = active.filter((a) => a.state !== 'working').length
  const tone = waiting ? 'warning' : 'neutral'
  const latest = active
    .filter((a) => a.progress)
    .sort((a, b) => b.progress!.at - a.progress!.at)[0]
  if (latest) return { text: progressText(latest.progress!), tone, visible: true }
  const parts = [`${active.length - waiting} working`]
  if (waiting) parts.push(`${waiting} waiting`)
  return { text: parts.join(', '), tone, visible: true }
}
