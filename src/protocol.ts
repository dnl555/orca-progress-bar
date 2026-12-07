// The panel <-> worker contract, declared once: src/panel.tsx and src/worker.ts both read it.
import type { Agents } from './progress'

declare module 'orca' {
  interface PluginRequests {
    /** Every agent the worker has seen, by terminal. */
    'agents.get': { output: { agents: Agents } }
  }
  interface PluginPanelEvents {
    /** Posted to every open panel after any agent changes. */
    'agents.changed': { agents: Agents }
  }
}
