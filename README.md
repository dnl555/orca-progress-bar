# Progress Bar

An Orca plugin that shows what your coding agents are doing. Every agent in an Orca terminal gets
a row in the side panel with its status (working, waiting for you, idle), how many tool calls it
made and how long it has been running. When an agent has a countable job, it can report progress
and you get a real bar, in the panel and in the status bar.

![The Progress panel with four agents, two of them with a progress bar](assets/cover.png)

## Setup (required for progress bars)

Status, tool calls and time running work out of the box. Progress bars don't: agents only report
progress if their instructions tell them to. Add this line to your `CLAUDE.md` (Claude Code) or
`AGENTS.md` (other agents), globally or per project:

```md
- When a task has a known number of steps (accounts, files, deploys), print `##progress <done>/<total> <label>` from a shell command after each step (Orca progress bar). Append it to a command you already run; never add commands or slow down just for it.
```

Without it you still see every agent in the panel, just never a bar. Sessions that are already
open don't pick the line up; new ones do.

## The progress line

```sh
echo "##progress 18/28 deploy hooks (test)"
```

That's `##progress done/total label (stage)`. Label and stage are optional, and the last line
wins. The agent doesn't install anything, the plugin reads the line from Orca's
`agent.tool.after` hook.

The status bar shows the most recent progress of an active agent, otherwise a count like
`2 working, 1 waiting`.

## Limits

- The bar moves when a tool call finishes, so a long script that prints several lines shows
  only its last one, at the end.
- State lives in memory, so restarting Orca or the plugin starts empty.
- Orca does not hook agents on SSH or WSL hosts yet, so those show status only.
- I only tested it with Claude Code. Other agents should work if their tool calls carry the
  command or its output.

## Develop

```sh
orca plugin test .          # unit tests for src/progress.ts, the worker and the panel
orca plugin check .         # renders the panel in each src/panel.check.ts scenario
orca plugin dev watch .     # loads this folder into Orca, streams logs, reloads on save
```

`npx tsc -p .` type-checks against the typings `orca plugin types .` writes to `.orca/types/`.
