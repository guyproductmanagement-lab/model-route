// The PM task types, their default model and effort, and the keyword rules that spot them.
// The models are defaults: each one is a plugin option (`<type>_model`), set from the plugin's
// config screen, so an update never overwrites your choice. Keywords and effort live here.

export type TaskType = 'lookup' | 'recap' | 'draft' | 'research' | 'review' | 'decision' | 'build'

type ModelChoice = 'haiku' | 'sonnet' | 'opus' | 'fable' | 'inherit'

type Effort = 'low' | 'medium' | 'high'

type Route = {
  /** The default model for subagents doing this kind of work. `inherit` = leave the launch as is. */
  model: ModelChoice
  /** Named in the context line only: a subagent launch has no effort field to set. */
  effort?: Effort
  /** One line the judge reads to tell the types apart. */
  means: string
  /** Keyword rules, tested on the lower-cased words (code spans dropped). */
  keywords: RegExp[]
}

export const ROUTES: Record<TaskType, Route> = {
  lookup: {
    model: 'haiku',
    effort: 'low',
    means: "find a file, doc, link, note or status that already exists; no reading in depth",
    // Question forms at the start of a short, one-clause prompt only (classify). A "where" or
    // "find" question must name a thing that is kept somewhere, so "where is the roadmap doc" is
    // a lookup and "where is the gap in our strategy" is not.
    keywords: [
      /^\s*(?:what'?s|what is) open\b/,
      // The kept thing must be what is asked for, at most two words in ("find the pricing doc"),
      // never after "in", "of" or "across" ("find the gaps in this spec" is a review, and "find
      // themes across notes" is reading in depth, not a lookup).
      /^\s*(?:where'?s|where (?:is|are|do i find)|find)(?: me)?(?: the| a| an| my| our)?(?: (?!(?:in|of|on|for|with|from|across|between|within|inside|among|through|throughout)\b)[\w-]+){0,2} (?:docs?|decks?|specs?|links?|files?|tickets?|prds?|notes|page|dashboard|recording|sheet|folder|recaps?|emails?|threads?)\b/,
      /^\s*what(?:'?s| is) the status of\b/,
    ],
  },
  recap: {
    model: 'sonnet',
    effort: 'medium',
    means: 'sum up what was said or done: a meeting, a call transcript, a thread, notes, a week',
    keywords: [
      /\brecap\b/,
      /\bsummary\b/,
      /\bsummari[sz]e\b/,
      /\btranscripts?\b/,
      /\bwhat did (?:they|he|she|the customer|the team) say\b/,
    ],
  },
  draft: {
    model: 'sonnet',
    effort: 'medium',
    means: 'write something for people to read: a post, message, email, update, release note, one-pager',
    keywords: [
      /\bdraft\b/,
      /\bslack post\b/,
      /\bpost (?:it |this )?(?:to|on|in) slack\b/,
      /\bmessage (?:to|for)\b/,
      /\b(?:slack|linkedin|teams) message\b/,
      /\bemail\b/,
      /\brelease notes?\b/,
      /\bstatus update\b/,
      /\bannouncement\b/,
      /\bone[- ]pager\b/,
      /\bwrite (?:the|a|an|our|my) (?:[\w-]+ )?(?:update|post|email|memo|note|announcement)\b/,
    ],
  },
  research: {
    model: 'sonnet',
    effort: 'medium',
    means: 'gather facts across sources: competitors, market, customer calls, usage data, the code',
    keywords: [
      /\bresearch\b/,
      /\bcompetitors?\b/,
      /\bmarket (?:scan|map|research|size|sizing)\b/,
      /\bcustomer calls?\b/,
      /\bcode[- ]read\b/,
      /\bread the code\b/,
      /\b(?:what|how) does the code\b/,
      /\bhow the code\b/,
      /\bpull (?:it )?from prod\b/,
      /\b(?:usage|product|customer|sales) data\b/,
      /\bpull (?:the )?(?:data|numbers)\b/,
      /\bmetrics?\b/,
    ],
  },
  review: {
    model: 'opus',
    effort: 'medium',
    means: 'judge work already written: stress-test a PRD, spec, deck or changelog, check quotes or facts',
    keywords: [
      /\bstress[- ]?test/,
      /\bproofread\b/,
      // Hunting for flaws in written work: "find the gaps in this spec", "where are the risks".
      // Plain "issues" or "points" stay out: "find the issues assigned to me" is a lookup.
      /\b(?:find|where(?:'?s| (?:is|are))|spot|list) (?:the |any |all )?(?:biggest |main )?(?:gaps?|holes?|flaws?|risks?|contradictions?|inconsistenc(?:y|ies))\b/,
      /\b(?:find|where(?:'?s| (?:is|are))|spot|list) (?:the |any |all )?(?:biggest |main )?(?:weak(?:est)?|blind|riskiest) [\w-]+/,
      /\badversarial\b/,
      /\breview\b/,
      /\bcheck (?:the |a |an |this |my |our )?(?:prd|deck|changelog|spec|quotes?|facts?)s?\b/,
      /\bfact[- ]check\b/,
      /\bquote[- ]check\b/,
    ],
  },
  decision: {
    model: 'opus',
    effort: 'medium',
    means: 'make or shape a call: strategy, priorities, roadmap, A or B, trade-offs, go or no-go',
    keywords: [
      /\bstrategy\b/,
      /\bdecide\b/,
      /\bprioriti[sz]e\b/,
      /\b(?:plan|set|cut|reorder|rethink) (?:the |our )?roadmap\b/,
      /\broadmap (?:call|decision|priorities|trade-?offs?)\b/,
      /\ba or b\b/,
      /\btrade-?offs?\b/,
      /\bgo or no[- ]go\b/,
      /\bshould we\b/,
    ],
  },
  build: {
    model: 'inherit',
    means: 'make or change something that runs: a prototype, code, a fix, a script',
    keywords: [/\bprototype\b/, /\bbuild\b/, /\bfix\b/, /\bcode\b/, /\bscript\b/],
  },
}

/** The order the judge lists the types in, and the order rules are tried after the first steps. */
export const ROUTE_ORDER: TaskType[] = ['lookup', 'review', 'decision', 'research', 'recap', 'draft', 'build']

const MODEL_CHOICES: readonly ModelChoice[] = ['haiku', 'sonnet', 'opus', 'fable', 'inherit']

/** A prompt that opens with one of these verbs is that kind of work: "research the roadmap of
 *  a competitor" is research, "summarize the customer call" is a recap. */
const LEAD_VERBS: Readonly<Record<string, TaskType>> = {
  review: 'review',
  proofread: 'review',
  'fact-check': 'review',
  'stress-test': 'review',
  research: 'research',
  investigate: 'research',
  summarize: 'recap',
  summarise: 'recap',
  recap: 'recap',
  draft: 'draft',
  email: 'draft',
  decide: 'decision',
  prioritize: 'decision',
  prioritise: 'decision',
  build: 'build',
  implement: 'build',
  refactor: 'build',
  debug: 'build',
  fix: 'build',
  prototype: 'build',
}

/** "Build or buy" is a call to make, though it opens with a build verb. */
const BUILD_OR_BUY = /\b(?:build (?:or|vs\.?|versus) buy|buy (?:or|vs\.?|versus) build)\b/

/** "Write a script that pulls metrics" is code, not research on metrics. */
const WRITE_CODE = /^write (?:a |an |the |some )?(?:[\w-]+ )?(?:script|code|function|tests?)\b/

/** A lookup question wins only in a short prompt: "where is the roadmap doc" is a lookup,
 *  "where are we on the pricing decision, and should we raise prices?" is not. */
const LOOKUP_MAX_WORDS = 10

/** Words that judge what was found: "where is the deck wrong" asks for a review, not a link. */
const JUDGING = /\b(?:wrong|weak(?:est|er)?|rework|gaps?|holes?|flaws?|risks?|riskiest|missing|outdated|contradict\w*|inconsistent)\b/

// Code blocks and inline code are not the user's words. Curly apostrophes count as straight ones.
const words = (text: string) =>
  text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .toLowerCase()

/** A file named for a flaw is a kept thing: "the risk register", "the gap analysis", "the
 *  launch risks doc". Read as "doc" so it counts as a lookup, not a judgment. Not a file name:
 *  "the gaps and list them", "the gaps our docs have", "the flaws page by page". */
const FLAW_NAMED_FILE = /\b(?:risks? and issues|(?:known )?(?:risks?|gaps?|issues?|problems?|flaws?))(?: (?!(?:in|on|of|for|between|across|with|from|within|inside|among|through|throughout|by|using|and|or|then|the|a|an|this|that|these|those|my|our|your|their|its|each|every|all|any)\b)[\w-]+)? (register|analysis|assessment|log|matrix|tracker|list|docs?|sheet|page|board|notes)\b(?! them\b| by \1\b)/g

const hits = (t: TaskType, w: string) => ROUTES[t].keywords.some(k => k.test(w))

/** The task type by keyword, or undefined when no rule matches. In order: build or buy, the opening verb, then
 *  review words anywhere, then a lookup question in a short prompt, then the rest of ROUTE_ORDER. */
export function classify(text: string | undefined): TaskType | undefined {
  if (!text) return undefined
  const w = words(text).trim().replace(FLAW_NAMED_FILE, 'doc')
  if (BUILD_OR_BUY.test(w)) return 'decision'
  if (WRITE_CODE.test(w)) return 'build'
  const lead = w.match(/^[a-z][a-z-]*/)?.[0]
  if (lead !== undefined && Object.prototype.hasOwnProperty.call(LEAD_VERBS, lead)) return LEAD_VERBS[lead]
  if (hits('review', w)) return 'review'
  if (hits('lookup', w) && w.split(/\s+/).length <= LOOKUP_MAX_WORDS && !/,| and | then /.test(w)) {
    return JUDGING.test(w) ? 'review' : 'lookup'
  }
  return ROUTE_ORDER.find(t => t !== 'lookup' && t !== 'review' && hits(t, w))
}

/** The context line for a prompt's type, or undefined when there is no effort to name. It names
 *  the agent types in route_agents, the ones that get a model picked. */
export function routeLine(type: TaskType | undefined, agents: ReadonlySet<string> = BUILT_IN_NAMES): string | undefined {
  const effort = type === undefined ? undefined : ROUTES[type].effort
  if (effort === undefined) return undefined
  const names = [...agents]
  const line = `MODEL-ROUTE: this reads as ${type} work: think at ${effort} effort.`
  if (names.length === 0) return line
  const who = names.length === 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
  return `${line} ${who.charAt(0).toUpperCase()}${who.slice(1)} subagents you launch without a model get one picked for their task.`
}

/** The model for a type: the option when it is one of the choices, else the table's default.
 *  undefined = inherit, so the launch is left as it is. */
export function modelFor(type: TaskType, options: Record<string, unknown> | undefined): Exclude<ModelChoice, 'inherit'> | undefined {
  const set = options?.[`${type}_model`]
  const pick = typeof set === 'string' && (MODEL_CHOICES as readonly string[]).includes(set) ? (set as ModelChoice) : ROUTES[type].model
  return pick === 'inherit' ? undefined : pick
}

/** The built-in agents with no model of their own: the default route_agents. A user, project or
 *  managed agent of the same name replaces one, so the mod routes these only while the built-in
 *  is the one Claude Code offers (agent.offer's source). */
export const BUILT_IN_NAMES: ReadonlySet<string> = new Set(['general-purpose', 'claude'])

/** The route_agents option as a set: the only agent types the mod picks a model for. Every
 *  other agent (built-ins with their own model, your agents, plugin agents) is left as it is. */
export function routeAgents(options: Record<string, unknown> | undefined): ReadonlySet<string> {
  const raw = options?.route_agents
  if (typeof raw !== 'string') return BUILT_IN_NAMES
  return new Set(raw.split(',').map(s => s.trim()).filter(s => s !== ''))
}
