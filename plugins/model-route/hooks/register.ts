import type { Register } from 'claude-code'
import { classify, modelFor, ownModelAgents, routeLine, type TaskType } from './route'
import { judge, judgeChoice } from './judge'
import { agentFileModel } from './own-model'
import { fireLogOn, logFire } from './fire-log'

// Picks the model for subagents by the kind of PM work they do.
// 1. Each prompt you type is matched by keyword to a task type (route.ts). When the type names an
//    effort, Claude gets one MODEL-ROUTE context line saying so: a launch cannot set effort.
// 2. A subagent launch with no model gets the model for its type, unless the agent sets its own:
//    a plugin's agent, a type in own_model_agents, or a `model:` line in its agent file
//    (own-model.ts).
//    The judge (judge.ts) reads the subagent's own task and names the type; when it is off or
//    fails, the keywords decide, from your latest prompt and then the task's description.
// 3. With the fire_log option on, each hook run adds one line to ~/.claude/mod-fires: the check
//    and its result, never any text.

// Machine-made prompts are not the user's words: task notifications, subagent hand-backs, peer
// messages, system notices and slash-command records. A prompt can open with <system-reminder>
// blocks; one of only reminders is machine too.
export const MACHINE_MARKERS: readonly string[] = [
  '<task-notification',
  '[Subagent hand-back]',
  'Another Claude session sent a message',
  '<agent-message',
  '<teammate-message',
  '<channel-message',
  '[SYSTEM NOTIFICATION',
  '<system-reminder',
  '<local-command',
  '<command-name',
  '<command-message',
  '<command-args',
]
const LEAD_REMINDERS = /^(?:\s*<system-reminder>[\s\S]*?<\/system-reminder>)*\s*/

/** True when the harness wrote this prompt, not the user. */
export const isMachinePrompt = (prompt: string): boolean => {
  const body = prompt.replace(LEAD_REMINDERS, '')
  return body === '' || MACHINE_MARKERS.some(m => body.startsWith(m))
}

/** True when the user typed this prompt: not a subagent's brief, not a system or machine turn. */
export function isUserPrompt(e: { prompt?: string; source?: string; agent_id?: string }): boolean {
  if (e.agent_id !== undefined || e.source === 'system') return false
  return !isMachinePrompt(e.prompt ?? '')
}

// The keyword type of your latest prompt. A module variable: a reload starts it over.
let lastType: TaskType | undefined

/** For tests: the type the launch hook falls back to. */
export const currentType = () => lastType

export const register: Register = (on, options) => {
  lastType = undefined
  const opts = options as Record<string, unknown> | undefined
  const fires = fireLogOn(opts)
  const lineOn = opts?.context_line !== false && opts?.context_line !== 'false'
  const ownModel = ownModelAgents(opts)
  const judgeWith = judgeChoice(opts)

  // Fire log check `route.<type>`: pass = a line was added; skip = a machine turn, no effort or no type.
  on('classic.UserPromptSubmit', async ($, e, next) => {
    const r = await next(e)
    if (!isUserPrompt(e)) {
      void logFire($, fires, 'route.machine', 'skip')
      return r
    }
    lastType = classify(e.prompt)
    const line = lineOn ? routeLine(lastType) : undefined
    void logFire($, fires, `route.${lastType ?? 'none'}`, line === undefined ? 'skip' : 'pass')
    return line === undefined ? r : { ...r, additionalContext: [...(r.additionalContext ?? []), line] }
  }).catch(($, e, next) => {
    void logFire($, fires, 'route', 'error')
    $.ui.toast('model-route: no route line on this prompt')
    return next(e)
  })

  // Fire log check `fill.<why>`: fix = a model was filled; pass = the launch keeps its own model;
  // skip = not this mod's launch, or no type, or the type inherits. `judge.<why>` says how the
  // type was found.
  on('agent.spawn', async ($, e, next) => {
    // Resumes, teammates, forks and workflow agents keep their model.
    if (e.resume || e.isTeammate || e.fork || e.workflow) {
      void logFire($, fires, 'fill.kept-launch', 'skip')
      return next(e)
    }
    // A launch another plugin raised is that plugin's call.
    if (next.origin.plugin !== 'engine') {
      void logFire($, fires, 'fill.other-plugin', 'skip')
      return next(e)
    }
    // Never override a model the call already set.
    if (e.model !== undefined && e.model !== '') {
      void logFire($, fires, 'fill.model-set', 'pass')
      return next(e)
    }
    // An agent a plugin provides is that plugin's to set up: its own model stands.
    if (e.provider.plugin !== 'engine') {
      void logFire($, fires, 'fill.plugin-agent', 'pass')
      return next(e)
    }
    // An agent type with its own model keeps it: listed in own_model_agents, or a `model:` line
    // in its .claude/agents file.
    if (ownModel.has(e.subagentType)) {
      void logFire($, fires, 'fill.own-model', 'pass')
      return next(e)
    }
    if ((await agentFileModel($, e.subagentType)) !== undefined) {
      void logFire($, fires, 'fill.agent-file', 'pass')
      return next(e)
    }
    const verdict = await judge($, judgeWith, e.parentModel, e.description, e.prompt)
    void logFire($, fires, `judge.${verdict.why}`, verdict.why === 'failed' ? 'error' : 'pass')
    const type = verdict.type ?? lastType ?? classify(e.description)
    if (type === undefined) {
      void logFire($, fires, 'fill.no-type', 'skip')
      return next(e)
    }
    const model = modelFor(type, opts)
    if (model === undefined) {
      void logFire($, fires, `fill.${type}.inherit`, 'skip')
      return next(e)
    }
    void logFire($, fires, `fill.${type}.${model}`, 'fix')
    return next({ ...e, model })
  }).catch(($, e, next) => {
    void logFire($, fires, 'fill', 'error')
    $.ui.toast('model-route: no model filled on this agent launch')
    return next(e)
  })
}
