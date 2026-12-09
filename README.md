# model-route

[![CI](https://github.com/guyproductmanagement-lab/model-route/actions/workflows/ci.yml/badge.svg)](https://github.com/guyproductmanagement-lab/model-route/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Picks the right Claude model for each PM task: Haiku for lookups, Sonnet for drafts, Opus for reviews and decisions. It's a Claude Code mod: when Claude hands a job to a subagent, model-route works out what kind of job it is and gives it the model that fits. You choose the model for each kind of job, and a model you already named stays as it is ([details](docs/how-it-works.md#details)).

What it does for you:

- **Sorts by PM work.** Seven kinds of task, from a quick lookup to a strategy call, each with its own model
- **Decides fast.** Keywords pick the type in under 2 ms; a short model call reads the brief only when no keyword matches
- **Lets you choose.** You set each type's model in the plugin config, and updates keep your choices
- **Leaves your picks alone.** A model you or an agent already named is never changed

## See it

A subagent gets the default model for its task type, read from its description and the first sentence of its brief, else from the prompt you typed:

```text
"where is the strategy deck"                       lookup    haiku
"summarize the customer call"                      recap     sonnet
"research the roadmap of a competitor"             research  sonnet
"find the doc and review it for gaps"              review    opus
"should we cut the beta, given the usage data?"    decision  opus
```

## Try it (1 minute)

Follow [docs/install.md](docs/install.md), or open Claude Code and say "install model-route from https://github.com/guyproductmanagement-lab/model-route using its docs/install.md".

## More

[The task types](docs/task-types.md) · [How it works](docs/how-it-works.md) · [Options](docs/options.md) · [Trust and tests](docs/trust.md) · [Similar tools](docs/similar-tools.md)

MIT license ([LICENSE](LICENSE)).
