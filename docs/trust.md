# Trust and tests

## Trust

This is a mod: code that runs inside Claude Code with your permissions, not sandboxed. Run `claude plugin validate plugins/model-route` to list what it does:

- **Hooks:** `classic.UserPromptSubmit`, `agent.offer` (notes where each agent type comes from; it never hides or changes one) and `agent.spawn`
- **Calls:** `$.model.complete` and `$.clock.sleep` for the judge, `$.env.get` (`CLAUDE_CODE_SUBAGENT_MODEL`), and `$.ui.toast`. With the fire log on, it also calls `$.env.get` (`HOME`, `USERPROFILE`), `$.clock.now`, `$.fs.exists`, `$.fs.stat`, `$.fs.read` and `$.fs.write`
- **Files:** none, unless the fire log is on: then only `~/.claude/mod-fires/`

The judge sends the task's description and the opening of its brief to the model through your own Claude Code session. Nothing goes anywhere else. It starts no processes and makes no network requests of its own.

It runs in Claude Code only: the CLI, the Desktop app's Code tab and the VS Code extension.

## Tests

```bash
claude plugin test plugins/model-route
claude plugin validate --strict plugins/model-route
```
