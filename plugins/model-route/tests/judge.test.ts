import { expect, test } from 'claude-code/testing'
import { JUDGE_MAX_CHARS, judgeChoice, judgePrompt, judgeSystem, parseType } from '../hooks/judge'

test('the judge option defaults to sonnet', async () => {
  expect(judgeChoice(undefined)).toBe('sonnet')
  expect(judgeChoice({ judge: 'session' })).toBe('session')
  expect(judgeChoice({ judge: 'haiku' })).toBe('haiku')
  expect(judgeChoice({ judge: 'off' })).toBe('off')
  expect(judgeChoice({ judge: 'gpt' })).toBe('sonnet')
})

test('the reply is read for its first word only', async () => {
  expect(parseType('review')).toBe('review')
  expect(parseType('  Draft.\n')).toBe('draft')
  expect(parseType('none')).toBe(undefined)
  expect(parseType('I think review')).toBe(undefined)
  expect(parseType('')).toBe(undefined)
})

test('the system prompt lists every type; the prompt cuts a long brief', async () => {
  for (const t of ['lookup', 'recap', 'draft', 'research', 'review', 'decision', 'build']) {
    expect(judgeSystem().includes(`- ${t}: `)).toBe(true)
  }
  const long = 'x'.repeat(JUDGE_MAX_CHARS + 50)
  const p = judgePrompt('a task', long)
  expect(p.includes('[cut]')).toBe(true)
  expect(p.length < JUDGE_MAX_CHARS + 200).toBe(true)
})

// The model calls themselves are tested through the launch hook in register.test.ts: a test's
// own $ has no model or session noun, only the plugin's does.
