# Options

Set these from the plugin's config screen (`/plugin`, then model-route). Changes apply after you restart Claude Code.

| Option | Default | What it does |
| --- | --- | --- |
| `lookup_model` to `build_model` | [the table](task-types.md#the-task-types) | The model for each type: `haiku`, `sonnet`, `opus`, `fable` or `inherit` |
| `judge` | `sonnet` | Which model reads the task when no keyword rule matches: `sonnet`, `haiku`, `opus`, `session` (the model the launching agent is on), or `off` for keywords only |
| `route_agents` | `general-purpose, claude` | Comma-separated agent types the mod picks a model for. Add your own agents that have no `model:` line; every agent not listed keeps its own model |
| `context_line` | on | Adds the MODEL-ROUTE effort line to typed prompts |
| `fire_log` | off | Appends one line per check to `~/.claude/mod-fires/<YYYY-MM>.jsonl` (a prompt writes one, a subagent launch one or two): time, check and result, never any text |

The keywords and each type's effort live in [`plugins/model-route/hooks/route.ts`](../plugins/model-route/hooks/route.ts). To change them, use a fork.
