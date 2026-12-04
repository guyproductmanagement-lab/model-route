import { expect, test } from 'claude-code/testing'
import { ROUTES, ROUTE_ORDER, classify, modelFor, ownModelAgents, routeLine } from '../hooks/route'

test('each PM task type is found by its keywords', async () => {
  const cases: [string, string][] = [
    ["what's open", 'lookup'],
    ['where is the doc sales sent', 'lookup'],
    ['find the link to the pricing page', 'lookup'],
    ['meeting recap for the sync', 'recap'],
    ['summarize the customer thread', 'recap'],
    ['go through the transcript from Tuesday', 'recap'],
    ['what did the customer say about SSO', 'recap'],
    ['draft the reply to my manager', 'draft'],
    ['write a slack post for the team', 'draft'],
    ['email to the design partner', 'draft'],
    ['release notes for 2.4', 'draft'],
    ['one-pager on the new flow', 'draft'],
    ['research how other tools handle SSO', 'research'],
    ['competitor pricing pages', 'research'],
    ['market scan of AI security startups', 'research'],
    ['code read the auth flow', 'research'],
    ['pull from prod how many accounts use SSO', 'research'],
    ['usage data on seats per customer', 'research'],
    ['stress test the PRD', 'review'],
    ['review this deck', 'review'],
    ['check the changelog', 'review'],
    ['check the quotes in the post', 'review'],
    ['fact-check the launch numbers', 'review'],
    ['strategy for next quarter', 'decision'],
    ['prioritize the backlog', 'decision'],
    ['roadmap for H1', 'decision'],
    ['A or B for the onboarding flow', 'decision'],
    ['should we ship the beta to everyone', 'decision'],
    ['prototype the new page', 'build'],
    ['fix the typo', 'build'],
    ['write a script for the export', 'build'],
  ]
  for (const [prompt, type] of cases) expect([prompt, classify(prompt)]).toEqual([prompt, type])
})

test('no keyword: no type', async () => {
  for (const prompt of [undefined, '', 'hi', 'thanks', 'go', 'ok do it', 'the go-to-market plan', 'the team asked about Tuesday']) {
    expect([prompt, classify(prompt)]).toEqual([prompt, undefined])
  }
})

test('ties go by ROUTE_ORDER', async () => {
  expect(ROUTE_ORDER).toEqual(['review', 'decision', 'research', 'recap', 'draft', 'build', 'lookup'])
  expect(classify('review the release notes draft')).toBe('review')
  expect(classify('stress test the strategy')).toBe('review')
  expect(classify('decide after the research')).toBe('decision')
  expect(classify('code read before the fix')).toBe('research')
  expect(classify('draft a recap of the call')).toBe('recap')
  expect(classify('draft a post about the fix')).toBe('draft')
  expect(classify("build what's open")).toBe('build')
})

test('whole words, any case, code spans are not the user\'s words', async () => {
  expect(classify('REVIEW THIS')).toBe('review')
  expect(classify('preview the page')).toBe(undefined)
  expect(classify('run `review.sh` now')).toBe(undefined)
  expect(classify('```\ndraft\n```')).toBe(undefined)
})

test('every type has a meaning for the judge, and every effort-less type is build', async () => {
  for (const t of ROUTE_ORDER) expect(ROUTES[t].means.length > 10).toBe(true)
  expect(ROUTE_ORDER.filter(t => ROUTES[t].effort === undefined)).toEqual(['build'])
})

test('the line names the type and its effort; build and no type get none', async () => {
  expect(routeLine('review')).toBe(
    'MODEL-ROUTE: this reads as review work: think at high effort. Subagents you launch without a model get one picked for their task.',
  )
  expect(routeLine('lookup')?.includes('low effort')).toBe(true)
  expect(routeLine('build')).toBe(undefined)
  expect(routeLine(undefined)).toBe(undefined)
})

test('models come from the options, else the table; inherit means no fill', async () => {
  expect(modelFor('lookup', undefined)).toBe('haiku')
  expect(modelFor('draft', {})).toBe('sonnet')
  expect(modelFor('review', {})).toBe('opus')
  expect(modelFor('build', {})).toBe(undefined)
  expect(modelFor('lookup', { lookup_model: 'opus' })).toBe('opus')
  expect(modelFor('review', { review_model: 'inherit' })).toBe(undefined)
  expect(modelFor('build', { build_model: 'sonnet' })).toBe('sonnet')
  expect(modelFor('draft', { draft_model: 'gpt-9' })).toBe('sonnet')
})

test('own_model_agents splits on commas and defaults to Explore', async () => {
  expect([...ownModelAgents(undefined)]).toEqual(['Explore'])
  expect([...ownModelAgents({ own_model_agents: ' Explore, reviewer ,,' })]).toEqual(['Explore', 'reviewer'])
  expect([...ownModelAgents({ own_model_agents: '' })]).toEqual([])
})
