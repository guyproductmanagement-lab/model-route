import type { On } from 'claude-code'
import { expect, test, type Engine } from 'claude-code/testing'
import { isUserPrompt } from '../hooks/register'
import { routeLine } from '../hooks/route'
import { fakeHome, type FakeHome } from './fake-home'

type World = {
  toasts: string[]
  /** The model each launch reached the engine with. */
  models: (string | undefined)[]
  /** The judge models asked, in order. */
  judged: string[]
  /** What the judge answers next: a type name, 'none', 'abort' (no answer) or 'fail' (throws). */
  judge: { reply: string }
  home: FakeHome
}

// Beneath the plugin: a settings hook that adds context, an engine that starts every launch
// and answers the model it got, a session on opus, and a judge whose reply a test sets.
const world = (on: On): World => {
  const home = fakeHome(on)
  const w: World = { toasts: [], models: [], judged: [], judge: { reply: 'none' }, home }
  on('classic.UserPromptSubmit', () => ({ additionalContext: ['from a settings hook'] }))
  on('agent.spawn', (_, e) => {
    w.models.push(e.model)
    return { model: e.model ?? 'claude-opus-5-5', agentId: `id-${w.models.length}` }
  })
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('model.complete', (_, e) => {
    w.judged.push((e as unknown as { model: string }).model)
    if (w.judge.reply === 'fail') throw new Error('api down')
    if (w.judge.reply === 'abort') return { value: { isAnswered: false, reason: 'aborted', usage: { input_tokens: 0, output_tokens: 0 } } } as any
    return { value: { isAnswered: true, text: w.judge.reply, usage: { input_tokens: 1, output_tokens: 1 }, model: 'm' } } as any
  })
  on('ui.toast', (_, e) => {
    w.toasts.push(e.text)
    return { value: undefined }
  })
  return w
}

type Extra = Partial<Parameters<Engine['agent']['spawn']>[0]>

const spawn = ($: Engine, subagentType: string, extra: Extra = {}) =>
  $.agent.spawn({
    tool_use_id: `tu-${subagentType}`,
    prompt: 'do the task',
    description: 'a task',
    subagentType,
    provider: { plugin: 'engine', tier: 'core' },
    parentModel: 'claude-opus-5-5',
    background: true,
    fork: false,
    ...extra,
  } as any)

test('isUserPrompt: machine turns and subagent briefs are not the user', async () => {
  expect(isUserPrompt({ prompt: 'review the deck' })).toBe(true)
  expect(isUserPrompt({ prompt: '<system-reminder>x</system-reminder>review the deck' })).toBe(true)
  expect(isUserPrompt({ prompt: 'review the deck', source: 'system' })).toBe(false)
  expect(isUserPrompt({ prompt: 'review the deck', agent_id: 'sub-1' })).toBe(false)
  expect(isUserPrompt({ prompt: '<task-notification> review done' })).toBe(false)
  expect(isUserPrompt({ prompt: '<system-reminder>only this</system-reminder>' })).toBe(false)
  expect(isUserPrompt({ prompt: '<command-name>/review</command-name>' })).toBe(false)
})

test('a typed prompt gets one effort line after what settings hooks added', async ($, on) => {
  const w = world(on)
  const r = await $.classic.UserPromptSubmit({ prompt: 'stress test the PRD' })
  expect(r.additionalContext).toEqual(['from a settings hook', routeLine('review')])
  for (const prompt of ['build the prototype', 'hi']) {
    const n = await $.classic.UserPromptSubmit({ prompt })
    expect(n.additionalContext).toEqual(['from a settings hook'])
  }
  expect(w.toasts).toEqual([])
  expect(w.judged).toEqual([])
})

test('context_line off: no line, launches still filled', { options: { context_line: false, judge: 'off' } }, async ($, on) => {
  const w = world(on)
  const r = await $.classic.UserPromptSubmit({ prompt: 'stress test the PRD' })
  expect(r.additionalContext).toEqual(['from a settings hook'])
  await spawn($, 'general-purpose')
  expect(w.models).toEqual(['opus'])
})

test('the judge names the type from the task itself, on sonnet by default', async ($, on) => {
  const w = world(on)
  await $.classic.UserPromptSubmit({ prompt: 'stress test the PRD' })
  w.judge.reply = 'lookup'
  const r = await spawn($, 'general-purpose')
  expect(r.model).toBe('haiku')
  w.judge.reply = 'draft'
  await spawn($, 'general-purpose')
  expect(w.models).toEqual(['haiku', 'sonnet'])
  expect(w.judged).toEqual(['sonnet', 'sonnet'])
})

test('judge session: the model you are on is asked', { options: { judge: 'session' } }, async ($, on) => {
  const w = world(on)
  w.judge.reply = 'review'
  await spawn($, 'general-purpose')
  expect(w.judged).toEqual(['claude-opus-5-5'])
  expect(w.models).toEqual(['opus'])
})

test('judge says none or fails: the latest prompt decides, then the description', async ($, on) => {
  const w = world(on)
  await $.classic.UserPromptSubmit({ prompt: 'decide A or B for onboarding' })
  w.judge.reply = 'none'
  await spawn($, 'general-purpose')
  w.judge.reply = 'fail'
  await spawn($, 'general-purpose')
  w.judge.reply = 'abort'
  await spawn($, 'general-purpose')
  await $.classic.UserPromptSubmit({ prompt: 'ok go' })
  await spawn($, 'general-purpose', { description: 'competitor pricing scan' })
  await spawn($, 'general-purpose', { description: 'a task' })
  expect(w.models).toEqual(['opus', 'opus', 'opus', 'sonnet', undefined])
  expect(w.toasts).toEqual([])
})

test('judge off: keywords only, no model call', { options: { judge: 'off' } }, async ($, on) => {
  const w = world(on)
  await $.classic.UserPromptSubmit({ prompt: "what's open" })
  await spawn($, 'general-purpose')
  expect(w.models).toEqual(['haiku'])
  expect(w.judged).toEqual([])
})

test('a named judge model is the one asked', { options: { judge: 'haiku' } }, async ($, on) => {
  const w = world(on)
  w.judge.reply = 'review'
  await spawn($, 'general-purpose')
  expect(w.judged).toEqual(['haiku'])
  expect(w.models).toEqual(['opus'])
})

test('models come from the options', { options: { review_model: 'sonnet', build_model: 'haiku' } }, async ($, on) => {
  const w = world(on)
  w.judge.reply = 'review'
  await spawn($, 'general-purpose')
  w.judge.reply = 'build'
  await spawn($, 'general-purpose')
  expect(w.models).toEqual(['sonnet', 'haiku'])
})

test('build inherits by default: the launch is left as is', async ($, on) => {
  const w = world(on)
  w.judge.reply = 'build'
  await spawn($, 'general-purpose')
  expect(w.models).toEqual([undefined])
})

test('a model the call set is never changed, and the judge is not asked', async ($, on) => {
  const w = world(on)
  w.judge.reply = 'review'
  const r = await spawn($, 'general-purpose', { model: 'haiku' })
  expect(r.model).toBe('haiku')
  expect(w.models).toEqual(['haiku'])
  expect(w.judged).toEqual([])
})

test('agents that keep their own model', { options: { own_model_agents: 'Explore, reviewer' } }, async ($, on) => {
  const w = world(on)
  w.judge.reply = 'lookup'
  await spawn($, 'Explore')
  await spawn($, 'reviewer')
  await spawn($, 'writer')
  expect(w.models).toEqual([undefined, undefined, 'haiku'])
  expect(w.judged.length).toBe(1)
})

test('resume, teammate, fork and workflow launches keep their model', async ($, on) => {
  const w = world(on)
  w.judge.reply = 'review'
  await spawn($, 'general-purpose', { resume: { agentId: 'old-1' } })
  await spawn($, 'general-purpose', { isTeammate: true })
  await spawn($, 'fork', { fork: true })
  await spawn($, 'general-purpose', { workflow: { runId: 'wf_1', agentIndex: 1 } })
  expect(w.models).toEqual([undefined, undefined, undefined, undefined])
  expect(w.judged).toEqual([])
})

test('machine turns keep the last typed prompt\'s type', { options: { judge: 'off' } }, async ($, on) => {
  const w = world(on)
  await $.classic.UserPromptSubmit({ prompt: "what's open" })
  for (const e of [
    { prompt: 'review the deck', source: 'system' as const },
    { prompt: '<task-notification> review done' },
    { prompt: 'review the deck', agent_id: 'sub-1' },
  ]) {
    const r = await $.classic.UserPromptSubmit(e as any)
    expect(r.additionalContext).toEqual(['from a settings hook'])
  }
  await spawn($, 'general-purpose')
  expect(w.models).toEqual(['haiku'])
})

test('fire log is off by default', async ($, on) => {
  const w = world(on)
  await $.classic.UserPromptSubmit({ prompt: 'review the deck' })
  await spawn($, 'general-purpose')
  await w.home.settle()
  expect(w.home.rows()).toEqual([])
})

test('fire log on: checks and results only, never text', { options: { fire_log: true } }, async ($, on) => {
  const w = world(on)
  await $.classic.UserPromptSubmit({ prompt: 'review the deck for Acme' })
  w.judge.reply = 'draft'
  await spawn($, 'general-purpose', { prompt: 'Write the Acme post' })
  await spawn($, 'general-purpose', { model: 'opus' })
  await w.home.settle()
  const rows = w.home.rows()
  expect(rows.map(r => `${r.check}:${r.result}`)).toEqual([
    'route.review:pass',
    'judge.typed:pass',
    'fill.draft.sonnet:fix',
    'fill.model-set:pass',
  ])
  for (const r of rows) expect(Object.keys(r).sort()).toEqual(['check', 'mod', 'result', 'ts'])
  expect(JSON.stringify(rows).includes('Acme')).toBe(false)
})
