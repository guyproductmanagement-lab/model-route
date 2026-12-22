# How model-route works

## Details

- **What it routes.** Only launches with no model, of an agent type in `route_agents` (`general-purpose` and `claude` by default: the built-ins with no model of their own). If your project or home has its own agent with one of those names, that agent keeps its model.
- **What it leaves alone.** A model the launch already names, every other agent (built-in, yours or a plugin's), `CLAUDE_CODE_SUBAGENT_MODEL`, forks, resumes, teammates and workflow agents.

## How it works

1. **On each prompt you type**, the keywords give it a type. If that type names an effort, Claude gets one line naming it and the agent types in `route_agents`, for example:

   ```text
   MODEL-ROUTE: this reads as review work: think at medium effort. General-purpose and claude subagents you launch without a model get one picked for their task.
   ```

2. **On each routed launch**, the keywords type the subagent's own task: its description, then the first sentence of its brief. Only when neither has a keyword does your latest prompt's type apply. A keyword type never waits for a model.
3. **If no keyword rule matches**, the judge (Sonnet, or the model you pick) reads the description and up to 4,000 characters of the brief, and answers with one type name. If it names no type, fails or passes 1.5 seconds, the launch is left as it is.

The judge never runs on your prompts. It asks at low effort for one word; with the fire log on, a launch it held past the limit is logged as `judge.timeout`. The task text is escaped before it is sent and the judge is told it is data, so the worst a crafted brief can do is pick the wrong type.

## Limits

- **Effort is named, not set.** A subagent launch has no effort field, so the effort only reaches Claude through the context line.
- **The main thread's model does not change.** Only subagent launches get a model.
- **The judge is one more model call**, and the launch waits for it, usually about a second. Keyword hits add under 2 ms. Set `judge` to `off` to use keywords only.
- **Keywords are plain word rules, and they win.** A word used in another sense can pick the wrong type, and the judge is not asked then. Name the model in the launch when the type matters.
- **The latest prompt's type lasts until your next prompt.** A plugin reload clears it.
