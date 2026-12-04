import type { EngineInterface as Engine } from 'claude-code'

// Does an agent type set its own model? A launch does not say, so the mod reads the agent's file
// the way Claude Code finds it: `.claude/agents/<type>.md` in the project, then in your home.
// A `model:` line in its front matter, other than `inherit`, means the agent keeps its model.
// Agents from plugins are skipped before this (their launch names the plugin), and built-in
// agents with a model of their own are listed in the own_model_agents option.

/** Agent type names the mod looks up as a file. Anything else is never read. */
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/

/** The model a file's front matter sets, or undefined when it sets none or says inherit. */
export function frontMatterModel(text: string): string | undefined {
  const m = text.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---/)
  const front = m?.[1]
  if (front === undefined) return undefined
  const line = front.match(/^model:\s*["']?([^"'\s#]+)/m)
  const model = line?.[1]
  return model === undefined || model.toLowerCase() === 'inherit' ? undefined : model
}

async function homeDir($: Engine): Promise<string | undefined> {
  const set = (v: unknown) => (typeof v === 'string' && v !== '' ? v : undefined)
  const home = set(await $.env.get('HOME').catch(() => undefined))
  return home ?? set(await $.env.get('USERPROFILE').catch(() => undefined))
}

const join = (dir: string, name: string) => `${dir.replace(/\\/g, '/').replace(/\/+$/, '')}/.claude/agents/${name}.md`

/** The model the agent type's own file sets, project first, then home; undefined when none. */
export async function agentFileModel($: Engine, agentType: string): Promise<string | undefined> {
  if (!SAFE_NAME.test(agentType)) return undefined
  const dirs = [await $.session.root().catch(() => undefined), await homeDir($)]
  for (const dir of dirs) {
    if (typeof dir !== 'string' || dir === '') continue
    const path = join(dir, agentType)
    if (!(await $.fs.exists(path).catch(() => false))) continue
    const text = await $.fs.read(path).catch(() => undefined)
    // The first file found is the one Claude Code uses, pinned or not.
    return typeof text === 'string' ? frontMatterModel(text) : undefined
  }
  return undefined
}
