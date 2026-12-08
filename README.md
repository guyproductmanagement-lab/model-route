# model-route

[![CI](https://github.com/guyproductmanagement-lab/model-route/actions/workflows/ci.yml/badge.svg)](https://github.com/guyproductmanagement-lab/model-route/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Picks the right Claude model for each PM task: Haiku for lookups, Sonnet for drafts, Opus for reviews and decisions. It's a Claude Code mod: when Claude hands a job to a subagent, model-route works out what kind of job it is and gives it the model that fits. You choose the model for each kind of job, and a model you already named stays as it is ([details](#details)).

What it does for you:

- **Sorts by PM work.** Seven kinds of task, from a quick lookup to a strategy call, each with its own model
- **Decides fast.** Keywords pick the type in under 2 ms; a short model call reads the brief only when no keyword matches
- **Lets you choose.** You set each type's model in the plugin config, and updates keep your choices
- **Leaves your picks alone.** A model you or an agent already named is never changed

## Details

- **How the type is found.** The keywords in your latest prompt give the type, then those in the task's description. A keyword hit never waits for a model. Only when no keyword rule matches does one short call on Sonnet, or on the model you pick, read the subagent's own brief and name its type, waiting up to 1.5 s.
- **Your choices survive updates.** Each type's model is an option on the plugin's config screen, so an update never overwrites your choices.
- **What it routes and what it leaves alone.** It picks a model only for `general-purpose` and `claude` launches, the built-in agents with no model of their own, plus any agent types you add. If your project or home has its own agent with one of those names, that agent keeps its model. A model the launch already names, every other agent (built-in, yours or a plugin's), `CLAUDE_CODE_SUBAGENT_MODEL`, forks, resumes, teammates and workflow agents are all left as they are.

## Install

```bash
claude plugin install model-route --marketplace guyproductmanagement-lab/model-route
```

It needs Claude Code 2.1.336 or later. If a session is already open, run `/reload-plugins` in it. From a clone, run the same command from the repo root with `--marketplace ./`.

The install says the options are not set yet. That is fine: the defaults below apply until you change them in `/plugin`.

## The task types

| Type | Default model | Effort named | What it covers | Example keywords |
| --- | --- | --- | --- | --- |
| lookup | haiku | low | Find a file, doc, link or status that already exists | a prompt that starts with what's open, where is, find the link, what is the status of |
| recap | sonnet | medium | Sum up a meeting, call transcript, thread or week | recap, summarize, transcript, what did the customer say |
| draft | sonnet | medium | Write a post, message, email, update, release note or one-pager | draft, slack post, message to, email, release notes, status update |
| research | sonnet | medium | Gather facts on competitors, the market, customer calls, usage data or the code | research, competitors, market scan, code read, usage data, metrics |
| review | opus | high | Judge written work: stress-test a PRD, spec, deck or changelog, check quotes or facts | review, stress test, check the PRD, fact-check |
| decision | opus | high | Make or shape a call: strategy, priorities, roadmap, A or B, trade-offs | strategy, prioritize, prioritize the roadmap, A or B, should we |
| build | inherit | none | Make or change something that runs: a prototype, code, a fix, a script | prototype, build, fix, code, script |

`inherit` leaves the launch as it is, so the subagent runs on its agent's own model or yours.

When a prompt has words from more than one type, these win in turn:

1. **The opening verb:** "research the roadmap of a competitor" is research, "summarize the customer call" is a recap.
2. **Review words anywhere:** "find the doc and review it for gaps" is a review.
3. **A lookup question in a short, one-clause prompt** (10 words at most) that names something kept somewhere: "where is the strategy deck" is a lookup, "where is the gap in our strategy" is not. A short lookup that also judges is a review: "where is the deck wrong".
4. **Then this order:** decision, research, recap, draft, build. So "should we cut the beta, given the usage data?" is a decision.

## How it works

1. **On each prompt you type**, the keywords give it a type. If that type names an effort, Claude gets one line, for example:

   ```text
   MODEL-ROUTE: this reads as review work: think at high effort. General-purpose and claude subagents you launch without a model get one picked for their task.
   ```

2. **On each subagent launch with no model**, the latest prompt's keyword type is used, then the keyword type of the task's description. The launch gets that type's model, and no model is called.
3. **If no keyword rule matches**, the judge reads the task's description and the opening of its brief, up to 4,000 characters. It answers with one type name, and the launch gets that type's model. If it names no type, fails or passes 1.5 seconds, the launch is left as it is.

The judge runs only on launches the mod routes (an agent type in `route_agents`, no model named, and no `CLAUDE_CODE_SUBAGENT_MODEL`) that no keyword rule typed. It never runs on your prompts. It asks at low effort for one word, with a 1.5-second limit; with the fire log on, a launch it held past that is logged as `judge.timeout`. The task text is escaped before it is sent, so a brief cannot break out of the task block; the judge is told the task is data, and the worst a crafted brief can do is pick the wrong type.

## Options

Set these from the plugin's config screen (`/plugin`, then model-route). Changes apply after you restart Claude Code.

| Option | Default | What it does |
| --- | --- | --- |
| `lookup_model` to `build_model` | the table above | The model for each type: `haiku`, `sonnet`, `opus`, `fable` or `inherit` |
| `judge` | `sonnet` | Which model reads the task when no keyword rule matches: `sonnet`, `haiku`, `opus`, `session` (the model the launching agent is on), or `off` for keywords only |
| `route_agents` | `general-purpose, claude` | Comma-separated agent types the mod picks a model for. Add your own agents that have no `model:` line; every agent not listed keeps its own model |
| `context_line` | on | Adds the MODEL-ROUTE effort line to typed prompts |
| `fire_log` | off | Appends one line per hook run to `~/.claude/mod-fires/<YYYY-MM>.jsonl`: time, check and result, never any text |

The keywords and each type's effort live in [`plugins/model-route/hooks/route.ts`](plugins/model-route/hooks/route.ts). To change them, use a fork.

## Limits

- **Effort is named, not set.** A subagent launch has no effort field, so the effort only reaches Claude through the context line.
- **The main thread's model does not change.** Only subagent launches get a model.
- **The judge is one more model call** on a routed launch no keyword rule matches, and the launch waits for it: up to 1.5 seconds, usually about a second. Keyword hits add under 2 ms. Set `judge` to `off` to use keywords only and never wait.
- **Only listed agent types are routed.** A launch of any other agent type runs exactly as it would without the mod.
- **Keywords are plain word rules, and they win.** A word used in another sense can pick the wrong type, and the judge is not asked then. Name the model in the launch when the type matters.
- **The latest prompt's type lasts until your next prompt.** A plugin reload clears it.

## Trust

This is a mod: code that runs inside Claude Code with your permissions, not sandboxed. Run `claude plugin validate plugins/model-route` to list what it does:

- **Hooks:** `classic.UserPromptSubmit`, `agent.offer` (notes where each agent type comes from; it never hides or changes one) and `agent.spawn`
- **Calls:** `$.model.complete` for the judge, `$.env.get` (`CLAUDE_CODE_SUBAGENT_MODEL`), and `$.ui.toast`. With the fire log on, it also calls `$.env.get` (`HOME`, `USERPROFILE`), `$.clock.now`, `$.fs.exists`, `$.fs.stat`, `$.fs.read` and `$.fs.write`
- **Files:** none, unless the fire log is on: then only `~/.claude/mod-fires/`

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
- [islamkmansoori/Lymbix.Ai](https://github.com/islamkmansoori/Lymbix.Ai) (formerly model-effort-router) adds spend caps

model-route sorts by the kind of PM work instead. No code was taken from any of them.

## License

MIT
