import type { Register } from 'claude-code'
import { BUILT_IN_NAMES, classify, modelFor, routeAgents, routeLine, type TaskType } from './route'
import { judge, judgeChoice, JUDGE_MAX_CHARS } from './judge'
import { fireLogOn, logFire } from './fire-log'

// Picks the model for subagents by the kind of PM work they do.
// 1. Each prompt you type is matched by keyword to a task type (route.ts). When the type names an
//    effort, Claude gets one MODEL-ROUTE context line saying so: a launch cannot set effort.
// 2. A subagent launch with no model, of an agent type in route_agents (general-purpose and
//    claude by default: the built-ins with no model of their own), gets the model for its type.
//    Every other agent keeps its own model, and so does your own agent that takes a built-in's
//    name (agent.offer says where each type comes from). CLAUDE_CODE_SUBAGENT_MODEL, when set,
//    wins.
//    Keywords decide first, from the task's description, then its brief, then your latest
//    prompt, and cost under 2 ms. Only when none has a type does the judge (judge.ts) read the
//    subagent's own task and name one, holding the launch up to 1.5 s; on a timeout or failure
//    the launch is left as it is.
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

// Where each agent type Claude Code offers comes from (`built-in`, `plugin`, a settings source),
// as agent.offer reports it at listing and at dispatch.
const sources = new Map<string, string>()

export const register: Register = (on, options) => {
  lastType = undefined
  sources.clear()
  const opts = options as Record<string, unknown> | undefined
  const fires = fireLogOn(opts)
  const lineOn = opts?.context_line !== false && opts?.context_line !== 'false'
  const routed = routeAgents(opts)
  const judgeWith = judgeChoice(opts)

  // Fire log check `route.<type>`: pass = a line was added; skip = a machine turn, no effort or no type.
  on('classic.UserPromptSubmit', async ($, e, next) => {
    const r = await next(e)
    if (!isUserPrompt(e)) {
      void logFire($, fires, 'route.machine', 'skip')
      return r
    }
    lastType = classify(e.prompt)
    const line = lineOn ? routeLine(lastType, routed) : undefined
    void logFire($, fires, `route.${lastType ?? 'none'}`, line === undefined ? 'skip' : 'pass')
    return line === undefined ? r : { ...r, additionalContext: [...(r.additionalContext ?? []), line] }
  }).catch(($, e, next) => {
    void logFire($, fires, 'route', 'error')
    $.ui.toast('model-route: no route line on this prompt')
    return next(e)
  })

  // Notes each offered type's source; changes nothing about the offer.
  on('agent.offer', ($, e, next) => {
    sources.set(e.agent, e.source)
    return next(e)
  }).catch(($, e, next) => next(e))

  // Fire log check `fill.<why>`: fix = a model was filled; pass = the launch keeps its own model;
  // skip = not this mod's launch, or no type, or the type inherits. `judge.<why>` says how the
  // type was found: `judge.keywords` when a keyword rule typed it and the judge was not asked,
  // `judge.timeout` when the judge passed its limit.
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
    // Only agent types with no model of their own are routed: built-ins with a model, your
    // agents and plugin agents keep theirs.
    if (!routed.has(e.subagentType)) {
      void logFire($, fires, 'fill.not-routed', 'pass')
      return next(e)
    }
    // Your own agent named like a built-in replaces it, with its own model.
    const source = sources.get(e.subagentType)
    if (BUILT_IN_NAMES.has(e.subagentType) && source !== undefined && source !== 'built-in') {
      void logFire($, fires, 'fill.replaced-built-in', 'pass')
      return next(e)
    }
    // A default subagent model you set yourself wins.
    const envModel = await $.env.get('CLAUDE_CODE_SUBAGENT_MODEL').catch(() => undefined)
    if (typeof envModel === 'string' && envModel !== '') {
      void logFire($, fires, 'fill.env-model', 'pass')
      return next(e)
    }
    // Keywords first: a keyword type skips the judge, so the launch waits for no model call. The
    // subagent's own task comes before your latest prompt: a "what's open" prompt must not send a
    // research brief to the lookup model.
    let type = classify(e.description) ?? classify(e.prompt?.slice(0, JUDGE_MAX_CHARS)) ?? lastType
    if (type !== undefined) {
      void logFire($, fires, 'judge.keywords', 'skip')
    } else {
      const verdict = await judge($, judgeWith, e.parentModel, e.description, e.prompt)
      const failed = verdict.why === 'failed' || verdict.why === 'timeout'
      void logFire($, fires, `judge.${verdict.why}`, failed ? 'error' : 'pass')
      type = verdict.type
    }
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
