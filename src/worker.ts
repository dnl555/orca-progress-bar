// Keeps every agent's state in memory (a restart starts empty) and pushes it to the status bar
// and open panels.
import type { OrcaWorkerApi } from 'orca/worker'
import { onStatus, onTool, statusBar, type Agents } from './progress'

export default function activate(orca: OrcaWorkerApi): void {
  let agents: Agents = {}

  const publish = (next: Agents): void => {
    agents = next
    orca.panels.post('agents.changed', { agents })
    void orca.host.call('statusBar.update', { id: 'progress', ...statusBar(agents) })
  }

  orca.panels.handle('agents.get', () => ({ agents }))
  orca.events.on('agent.status.changed', (e) => publish(onStatus(agents, e, Date.now())))
  orca.hooks.on('agent.tool.after', (e) => publish(onTool(agents, e, Date.now())))
  publish(agents)
}
