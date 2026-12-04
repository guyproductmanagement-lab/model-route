// The PM task types, their default model and effort, and the keyword rules that spot them.
// The models are defaults: each one is a plugin option (`<type>_model`), set from the plugin's
// config screen, so an update never overwrites your choice. Keywords and effort live here.

export type TaskType = 'lookup' | 'recap' | 'draft' | 'research' | 'review' | 'decision' | 'build'

export type ModelChoice = 'haiku' | 'sonnet' | 'opus' | 'inherit'

export type Effort = 'low' | 'medium' | 'high'

export type Route = {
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
    // Question forms at the start of the prompt only, so "where is the roadmap doc" is a lookup
    // and "redo the roadmap, then say where is the gap" is not.
    keywords: [
      /^\s*(?:what'?s|what is) open\b/,
      /^\s*where (?:is|are|do i find)\b/,
      /^\s*find (?:the|my|our) (?:link|doc|file|ticket|prd|deck|spec|notes?)\b/,
      /^\s*what(?:'?s| is) the status of\b/,
    ],
  },
  recap: {
    model: 'sonnet',
    effort: 'medium',
    means: 'sum up what was said or done: a meeting, a call transcript, a thread, notes, a week',
    keywords: [
      /\bmeeting recap\b/,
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
      /\bpull (?:it )?from prod\b/,
      /\b(?:usage|product|customer|sales) data\b/,
      /\bpull (?:the )?(?:data|numbers)\b/,
      /\bmetrics?\b/,
    ],
  },
  review: {
    model: 'opus',
    effort: 'high',
    means: 'judge work already written: stress-test a PRD, spec, deck or changelog, check quotes or facts',
    keywords: [
      /\bstress[- ]?test/,
      /\badversarial\b/,
      /\breview\b/,
      /\bcheck (?:the |a |an |this |my |our )?(?:prd|deck|changelog|spec|quotes?|facts?)s?\b/,
      /\bfact[- ]check\b/,
      /\bquote[- ]check\b/,
    ],
  },
  decision: {
    model: 'opus',
    effort: 'high',
    means: 'make or shape a call: strategy, priorities, roadmap, A or B, trade-offs, go or no-go',
    keywords: [
      /\bstrategy\b/,
      /\bdecide\b/,
      /\bprioriti[sz]e\b/,
      /\broadmap\b/,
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

/** Which type wins when words from several show up. A lookup question at the start wins first
 *  ("where is the strategy deck" is a lookup). Then judging work beats doing it ("review the
 *  release notes draft" is review); research before build ("code read" is not build); recap
 *  before draft ("draft a recap" is a recap). */
export const ROUTE_ORDER: TaskType[] = ['lookup', 'review', 'decision', 'research', 'recap', 'draft', 'build']

export const TASK_TYPES: readonly TaskType[] = ROUTE_ORDER

export const MODEL_CHOICES: readonly ModelChoice[] = ['haiku', 'sonnet', 'opus', 'inherit']

// Code blocks and inline code are not the user's words. Curly apostrophes count as straight ones.
const words = (text: string) =>
  text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]*`/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .toLowerCase()

/** The task type by keyword, or undefined when no rule matches. */
export function classify(text: string | undefined): TaskType | undefined {
  if (!text) return undefined
  const w = words(text)
  return ROUTE_ORDER.find(t => ROUTES[t].keywords.some(k => k.test(w)))
}

/** The context line for a prompt's type, or undefined when there is no effort to name. */
export function routeLine(type: TaskType | undefined): string | undefined {
  if (type === undefined) return undefined
  const effort = ROUTES[type].effort
  if (effort === undefined) return undefined
  return `MODEL-ROUTE: this reads as ${type} work: think at ${effort} effort. Subagents you launch without a model get one picked for their task.`
}

/** The model for a type: the option when it is one of the choices, else the table's default.
 *  undefined = inherit, so the launch is left as it is. */
export function modelFor(type: TaskType, options: Record<string, unknown> | undefined): Exclude<ModelChoice, 'inherit'> | undefined {
  const set = options?.[`${type}_model`]
  const pick = typeof set === 'string' && (MODEL_CHOICES as readonly string[]).includes(set) ? (set as ModelChoice) : ROUTES[type].model
  return pick === 'inherit' ? undefined : pick
}

/** The own_model_agents option as a set: agent types whose own model always wins. */
export function ownModelAgents(options: Record<string, unknown> | undefined): ReadonlySet<string> {
  const raw = options?.own_model_agents
  const text = typeof raw === 'string' ? raw : 'Explore'
  return new Set(text.split(',').map(s => s.trim()).filter(s => s !== ''))
}
