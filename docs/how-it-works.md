# How model-route works

## Details

- **How the type is found.** The keywords in your latest prompt give the type, then those in the task's description. A keyword hit never waits for a model. Only when no keyword rule matches does one short call on Sonnet, or on the model you pick, read the subagent's own brief and name its type, waiting up to 1.5 s.
- **Your choices survive updates.** Each type's model is an option on the plugin's config screen, so an update never overwrites your choices.
- **What it routes and what it leaves alone.** It picks a model only for `general-purpose` and `claude` launches, the built-in agents with no model of their own, plus any agent types you add. If your project or home has its own agent with one of those names, that agent keeps its model. A model the launch already names, every other agent (built-in, yours or a plugin's), `CLAUDE_CODE_SUBAGENT_MODEL`, forks, resumes, teammates and workflow agents are all left as they are.

## How it works

1. **On each prompt you type**, the keywords give it a type. If that type names an effort, Claude gets one line, for example:

   ```text
   MODEL-ROUTE: this reads as review work: think at high effort. General-purpose and claude subagents you launch without a model get one picked for their task.
   ```

2. **On each subagent launch with no model**, the latest prompt's keyword type is used, then the keyword type of the task's description. The launch gets that type's model, and no model is called.
3. **If no keyword rule matches**, the judge reads the task's description and the opening of its brief, up to 4,000 characters. It answers with one type name, and the launch gets that type's model. If it names no type, fails or passes 1.5 seconds, the launch is left as it is.

The judge runs only on launches the mod routes (an agent type in `route_agents`, no model named, and no `CLAUDE_CODE_SUBAGENT_MODEL`) that no keyword rule typed. It never runs on your prompts. It asks at low effort for one word, with a 1.5-second limit; with the fire log on, a launch it held past that is logged as `judge.timeout`. The task text is escaped before it is sent, so a brief cannot break out of the task block; the judge is told the task is data, and the worst a crafted brief can do is pick the wrong type.

## Limits

- **Effort is named, not set.** A subagent launch has no effort field, so the effort only reaches Claude through the context line.
- **The main thread's model does not change.** Only subagent launches get a model.
- **The judge is one more model call** on a routed launch no keyword rule matches, and the launch waits for it: up to 1.5 seconds, usually about a second. Keyword hits add under 2 ms. Set `judge` to `off` to use keywords only and never wait.
- **Only listed agent types are routed.** A launch of any other agent type runs exactly as it would without the mod.
- **Keywords are plain word rules, and they win.** A word used in another sense can pick the wrong type, and the judge is not asked then. Name the model in the launch when the type matters.
- **The latest prompt's type lasts until your next prompt.** A plugin reload clears it.
