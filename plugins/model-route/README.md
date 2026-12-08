# model-route

A Claude Code mod that picks the model for each subagent by the kind of PM work it does: lookups, recaps, drafts, research, reviews, decisions and builds. For each general-purpose or claude subagent launched without a model, keywords name its type first; only when no rule matches does Sonnet read its task and name one. Keyword hits add under 2 ms; only prompts no rule matches wait for the judge, up to 1.5 s. Every model is a plugin option you set from the config screen.

```bash
claude plugin install model-route --marketplace guyproductmanagement-lab/model-route
```

The full guide (the task types, options, limits and what the mod reads and writes) is in the [repository docs](https://github.com/guyproductmanagement-lab/model-route/tree/main/docs).
