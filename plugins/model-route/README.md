# model-route

A Claude Code mod that picks the model for each subagent by the kind of PM work it does: lookups, recaps, drafts, research, reviews, decisions and builds. For each general-purpose or claude subagent launched without a model, Sonnet reads its task and names its type, keywords back it up when it cannot, and every model is a plugin option you set from the config screen.

```bash
claude plugin install model-route --marketplace guyproductmanagement-lab/model-route
```

The full guide (the task types, options, limits and what the mod reads and writes) is the [repository README](https://github.com/guyproductmanagement-lab/model-route#readme).
