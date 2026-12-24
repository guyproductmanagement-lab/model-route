import { expect, test } from 'claude-code/testing'
import { ROUTES, ROUTE_ORDER, classify, modelFor, routeAgents, routeLine } from '../hooks/route'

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
    ['roadmap trade-offs for H1', 'decision'],
    ['A or B for the onboarding flow', 'decision'],
    ['should we ship the beta to everyone', 'decision'],
    ['prototype the new page', 'build'],
    ['fix the typo', 'build'],
    ['write a script for the export', 'build'],
  ]
  for (const [prompt, type] of cases) expect([prompt, classify(prompt)]).toEqual([prompt, type])
})

test('build or buy is a decision; a task that opens with a coding verb is a build', async () => {
  const cases: [string, string][] = [
    ['build or buy for billing', 'decision'],
    ['Build vs. buy: search', 'decision'],
    ['buy or build the importer', 'decision'],
    ['implement the review queue page', 'build'],
    ['refactor the metrics module', 'build'],
    ['debug the transcript upload', 'build'],
    ['write a script that pulls metrics', 'build'],
    ['write a Python script for the usage data', 'build'],
    ['write a post on the export script', 'draft'],
    ['build the buy button', 'build'],
  ]
  for (const [prompt, type] of cases) expect([prompt, classify(prompt)]).toEqual([prompt, type])
})

test('no keyword: no type', async () => {
  for (const prompt of [undefined, '', 'hi', 'thanks', 'go', 'ok do it', 'the go-to-market plan', 'the team asked about Tuesday']) {
    expect([prompt, classify(prompt)]).toEqual([prompt, undefined])
  }
})

test('the opening verb wins, then review, then ROUTE_ORDER', async () => {
  expect(ROUTE_ORDER).toEqual(['lookup', 'review', 'decision', 'research', 'recap', 'draft', 'build'])
  expect(classify('review the release notes draft')).toBe('review')
  expect(classify('stress test the strategy')).toBe('review')
  expect(classify('decide after the research')).toBe('decision')
  expect(classify('code read before the fix')).toBe('research')
  expect(classify('draft a recap of the call')).toBe('draft')
  expect(classify('a recap of the call, as a draft')).toBe('recap')
  expect(classify('draft a post about the fix')).toBe('draft')
  expect(classify("what's open in the build")).toBe('lookup')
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
    'MODEL-ROUTE: this reads as review work: think at medium effort. General-purpose and claude subagents you launch without a model get one picked for their task.',
  )
  expect(routeLine('decision')?.includes('medium effort')).toBe(true)
  expect(routeLine('lookup')?.includes('low effort')).toBe(true)
  expect(routeLine('review', new Set(['general-purpose', 'writer', 'claude']))?.endsWith(' General-purpose, writer and claude subagents you launch without a model get one picked for their task.')).toBe(true)
  expect(routeLine('review', new Set())).toBe('MODEL-ROUTE: this reads as review work: think at medium effort.')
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
  expect(modelFor('review', { review_model: 'fable' })).toBe('fable')
  expect(modelFor('draft', { draft_model: 'gpt-9' })).toBe('sonnet')
})

test('route_agents splits on commas and defaults to general-purpose and claude', async () => {
  expect([...routeAgents(undefined)]).toEqual(['general-purpose', 'claude'])
  expect([...routeAgents({ route_agents: ' general-purpose, writer ,,' })]).toEqual(['general-purpose', 'writer'])
  expect([...routeAgents({ route_agents: '' })]).toEqual([])
})

test('lookup questions win at the start of a prompt; common PM words do not misfire', async () => {
  const cases: [string, string | undefined][] = [
    ['where is the roadmap doc', 'lookup'],
    ['find the link to the strategy deck', 'lookup'],
    ["what's open on the roadmap", 'lookup'],
    ['what\u2019s open', 'lookup'],
    ['where is the PRD', 'lookup'],
    ['what is the status of the build', 'lookup'],
    ['redo the roadmap, then say where is the gap', 'review'],
    ['summarize the data from the last sprint', 'recap'],
    ['explain the error message', undefined],
    ['commit message for this change', 'draft'],
    ['where is the weak spot in this PRD? stress test it', 'review'],
    ['what is the status of the SSO PRD? review it hard and decide go or no-go', 'review'],
    ['find the doc and review it for gaps', 'review'],
    ['where are we on the pricing decision, and should we raise prices?', 'decision'],
    ["where's the spec for SSO", 'lookup'],
    ['research the roadmap of our top competitor', 'research'],
    ["Summarize yesterday's customer call with Acme", 'recap'],
    ['what does the code do when a seat is removed', 'research'],
    ['proofread the launch email', 'review'],
    ['email the customer the summary of the call', 'draft'],
    ['where is the gap in our strategy?', 'review'],
    ['where are the risks in this launch plan', 'review'],
    ['where are we losing deals to competitors', 'research'],
    ['where do i find the biggest growth opportunity', undefined],
    ['find the notes and write the board update', 'draft'],
    ['update the roadmap doc with the new dates', undefined],
    ['prioritize the roadmap for H1', 'decision'],
    ['find the gaps in this spec', 'review'],
    ['find the riskiest assumption in our pricing doc', 'review'],
    ['find the weak points in the PRD', 'review'],
    ['find contradictions in the spec', 'review'],
    ['where are the gaps in the PRD', 'review'],
    ['find the pricing doc', 'lookup'],
    ['find me the launch deck', 'lookup'],
    ['where are my notes from the sync', 'lookup'],
    ['find the holes in the PRD', 'review'],
    ['find the inconsistencies in the release notes', 'review'],
    ['find the biggest risk in this spec', 'review'],
    ['find the issues assigned to me in Linear', undefined],
    ['list the issues assigned to me this sprint', undefined],
    ['where are the points of contact for the Acme account', undefined],
    ['where is the deck wrong', 'review'],
    ['where is our pricing deck weakest', 'review'],
    ["find our strategy doc's weakest section", 'review'],
    ['find the PRD sections that need rework', 'review'],
    ['where is the meeting recap from Monday', 'lookup'],
    ['find the email from legal about the DPA', 'lookup'],
    ['where is the risk register', 'lookup'],
    ['find the gap analysis', 'lookup'],
    ['find the launch risks doc', 'lookup'],
    ["where's the risk register", 'lookup'],
    ["where's the weak spot in the PRD", 'review'],
    ['find the gaps in the risk register', 'review'],
    ['find the biggest gaps in docs', 'review'],
    ['where are the gaps in docs', 'review'],
    ['find the gaps between docs', 'review'],
    ['find the flaws in analysis', 'review'],
    ['find the risks and issues doc', 'lookup'],
    ['where is the risks and issues log', 'lookup'],
    ['where are the known issues release notes', 'lookup'],
    ['check how the code handles trial expiry', 'research'],
    ['message to the design team about the demo', 'draft'],
    ['slack message for the launch', 'draft'],
    ['pull the numbers on seats per customer', 'research'],
  ]
  for (const [prompt, type] of cases) expect([prompt, classify(prompt)]).toEqual([prompt, type])
})

test('a flaw hunt that lists or logs what it finds is a review, a file named for a flaw a lookup', async () => {
  const cases: [string, string][] = [
    ['find the gaps and list them', 'review'],
    ['find the risks and list them by severity', 'review'],
    ['find gaps and log them in Jira', 'review'],
    ['find the gaps then list them', 'review'],
    ['find the gaps our docs have', 'review'],
    ['find the gaps this doc has', 'review'],
    ['find the gaps within docs', 'review'],
    ['find the flaws page by page', 'review'],
    ['find the gaps and rank them', 'review'],
    ['find the risk list', 'lookup'],
    ['find the risk list by Dana', 'lookup'],
    ['find the gaps log', 'lookup'],
    ['find the risk assessment page', 'lookup'],
    ['where is the known issues page', 'lookup'],
    ['find the risks tracker sheet', 'lookup'],
    ['where is the risks and issues list', 'lookup'],
  ]
  for (const [prompt, type] of cases) expect([prompt, classify(prompt)]).toEqual([prompt, type])
})

test('a find across documents is not a lookup; one document by name still is', async () => {
  const cases: [string, string | undefined][] = [
    ['find themes across notes', undefined],
    ['find patterns across tickets', undefined],
    ['find mistakes between specs', undefined],
    ['find patterns within tickets', undefined],
    ['find errors inside files', undefined],
    ['find themes in notes', undefined],
    ['find the pricing doc', 'lookup'],
    ['find the Q3 strategy deck', 'lookup'],
    ['find the cross-team notes', 'lookup'],
    ['find the notes across teams', 'lookup'],
  ]
  for (const [prompt, type] of cases) expect([prompt, classify(prompt)]).toEqual([prompt, type])
})
