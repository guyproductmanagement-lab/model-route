# model-route

[![CI](https://github.com/guyproductmanagement-lab/model-route/actions/workflows/ci.yml/badge.svg)](https://github.com/guyproductmanagement-lab/model-route/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A Claude Code mod that picks the model for each subagent by the kind of PM work it does. A lookup runs on Haiku, a meeting recap or a draft on Sonnet, and a PRD review or a strategy call on Opus.

- **Routes by PM work, not by code complexity.** Seven task types: lookup, recap, draft, research, review, decision and build. Each has its own model.
- **The session's model reads the task.** Each subagent's own brief is sorted by one short call on the model you are on, so a draft that a research ask produced still runs as a draft.
- **Keywords back it up.** If the judge is off, fails or names no type, the keywords in your latest prompt decide, then those in the task's description.
- **Every model is an option.** You set them from the plugin's config screen, so an update never overwrites your choices.
- **Leaves explicit choices alone.** A model the launch already names, an agent type that keeps its own model, a fork, a resume, a teammate or a workflow agent are all left as they are.

## Install

```bash
claude plugin install model-route --marketplace guyproductmanagement-lab/model-route
```

It needs Claude Code 2.1.336 or later. If a session is already open, run `/reload-plugins` in it. From a clone, run the same command from the repo root with `--marketplace ./`.

## The task types

| Type | Default model | Effort named | What it covers | Example keywords |
| --- | --- | --- | --- | --- |
| lookup | haiku | low | Find a file, doc, link or status that already exists | what's open, where is the doc, find the link |
| recap | sonnet | medium | Sum up a meeting, call transcript, thread or week | recap, summarize, transcript, what did the customer say |
| draft | sonnet | medium | Write a post, message, email, update, release note or one-pager | draft, slack post, email, release notes, status update |
| research | sonnet | medium | Gather facts on competitors, the market, customer calls, usage data or the code | research, competitors, market scan, code read, metrics |
| review | opus | high | Judge written work: stress-test a PRD, spec, deck or changelog, check quotes or facts | review, stress test, check the PRD, fact-check |
| decision | opus | high | Make or shape a call: strategy, priorities, roadmap, A or B, trade-offs | strategy, prioritize, roadmap, A or B, should we |
| build | inherit | none | Make or change something that runs: a prototype, code, a fix, a script | prototype, build, fix, code, script |

`inherit` leaves the launch as it is, so the subagent runs on its agent's own model or yours.

When a prompt has words from more than one type, the first in this order wins: review, decision, research, recap, draft, build, lookup. So "review the release notes draft" is review, and "draft a recap of the call" is recap.

## How it works

1. **On each prompt you type**, the keywords give it a type. If that type names an effort, Claude gets one line, for example:

   ```text
   MODEL-ROUTE: this reads as review work: think at high effort. Subagents you launch without a model get one picked for their task.
   ```

2. **On each subagent launch with no model**, the judge reads the task's description and the opening of its brief, up to 4,000 characters. It answers with one type name. The launch gets that type's model.
3. **If the judge gives no type**, the latest prompt's keyword type is used, then the description's.

The judge runs only on launches that pass no model and whose agent type is not listed under `own_model_agents`. It never runs on your prompts. It asks at low effort for one word, with a 15-second limit.

## Options

Set these from the plugin's config screen (`/plugin`, then model-route).

| Option | Default | What it does |
| --- | --- | --- |
| `lookup_model` to `build_model` | the table above | The model for each type: `haiku`, `sonnet`, `opus` or `inherit` |
| `judge` | `session` | Which model reads the task: `session` (the one you are on), `haiku`, `sonnet`, `opus`, or `off` for keywords only |
| `own_model_agents` | `Explore` | Comma-separated agent types whose own model always wins, such as those in `.claude/agents/*.md` with a `model:` line |
| `context_line` | on | Adds the MODEL-ROUTE effort line to typed prompts |
| `fire_log` | off | Appends one line per hook run to `~/.claude/mod-fires/<YYYY-MM>.jsonl`: time, check and result, never any text |

The keywords and each type's effort live in [`plugins/model-route/hooks/route.ts`](plugins/model-route/hooks/route.ts). To change them, use a fork.

## Limits

- **Effort is named, not set.** A subagent launch has no effort field, so the effort only reaches Claude through the context line.
- **The main thread's model does not change.** Only subagent launches get a model.
- **The judge is one more model call** per launch it routes. Set `judge` to `haiku` to keep it small, or to `off` to use keywords only.
- **Keywords are plain word rules.** A word used in another sense can pick the wrong type. The judge reads the task itself, so it catches most of those.
- **The latest prompt's type lasts until your next prompt.** A plugin reload clears it.

## Trust

This is a mod: code that runs inside Claude Code with your permissions, not sandboxed. Run `claude plugin validate plugins/model-route` to list what it does:

- **Hooks:** `classic.UserPromptSubmit` and `agent.spawn`
- **Calls:** `$.session.model` and `$.model.complete` for the judge, and `$.ui.toast`. With the fire log on, it also calls `$.env.get` (`HOME`, `USERPROFILE`), `$.clock.now`, `$.fs.exists`, `$.fs.stat`, `$.fs.read` and `$.fs.write`

The judge sends the task's description and the opening of its brief to the model through your own Claude Code session. Nothing goes anywhere else. It starts no processes and makes no network requests of its own.

It runs in Claude Code only: the CLI, the Desktop app's Code tab and the VS Code extension.

## Tests

```bash
claude plugin test plugins/model-route
claude plugin validate --strict plugins/model-route
```

## Similar tools

Other routers pick a subagent's model by how hard the task is, mostly for coding work:

- [nedjamez/claude-code-model-router](https://github.com/nedjamez/claude-code-model-router) uses rules
- [wesleystagg/model-router](https://github.com/wesleystagg/model-router) uses the session's own model as the judge
- [chenrobotcat/Model_Selection](https://github.com/chenrobotcat/Model_Selection) uses a local model
- [islamkmansoori/model-effort-router](https://github.com/islamkmansoori/model-effort-router) adds spend caps

model-route sorts by the kind of PM work instead. No code was taken from any of them.

## License

MIT
