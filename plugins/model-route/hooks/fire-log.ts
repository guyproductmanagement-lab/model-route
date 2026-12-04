import type { EngineInterface as Engine } from 'claude-code'

// model-route's lines in the fire log: one per hook run, the check and its result, never
// prompt, model or agent text.

export const MOD = 'model-route'

export type FireResult = 'pass' | 'fix' | 'skip' | 'off' | 'error'

export type FireRow = { ts: string; mod: string; check: string; result: FireResult }

// The fire log: one JSON line per hook run in ~/.claude/mod-fires/<YYYY-MM>.jsonl, with
// exactly ts, mod, check and result. Home is HOME, then USERPROFILE. No prompt, command or file
// text goes in.
// $.fs has no append, so a line is added by reading the month's file and writing it back. Writes
// from one module run one at a time (fireQueue). A file whose size changed between the read and
// the write (another session or mod appended) is read again, up to FIRE_TRIES times, so that
// line is kept.
// A file over FIRE_MAX_BYTES, or one that cannot be read, is left as it is. A failed write is
// dropped: queueFire never throws and no hook waits for it.

const FIRE_MAX_BYTES = 3_500_000
const FIRE_TRIES = 3

/** The fire_log userConfig value: off unless set to true (or true, 1, yes or on as text). */
export const fireLogOn = (options: Record<string, unknown> | undefined): boolean => {
  const v = options?.fire_log
  if (v === true) return true
  if (typeof v === 'string') return ['true', '1', 'yes', 'on'].includes(v.trim().toLowerCase())
  return false
}

/** UTC ISO to the second: 2026-11-29T10:12:03Z. */
export const fireTs = (ms: number): string => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z')

/** One fire log line, newline included. `ms` is UTC milliseconds. */
export const fireLine = (ms: number, mod: string, check: string, result: string): string =>
  `${JSON.stringify({ ts: fireTs(ms), mod, check, result })}\n`

/** The month file under `home`, as `<home>/.claude/mod-fires/<YYYY-MM>.jsonl`, slashes forward. */
export const fireFile = (home: string, ms: number): string =>
  `${home.replace(/\\/g, '/').replace(/\/+$/, '')}/.claude/mod-fires/${fireTs(ms).slice(0, 7)}.jsonl`

/** HOME, then USERPROFILE; undefined when neither is set. */
async function fireHome($: Engine): Promise<string | undefined> {
  // $.env.get takes a literal name, so the variables a module reads can be listed.
  const set = (v: unknown) => (typeof v === 'string' && v !== '' ? v : undefined)
  const home = set(await $.env.get('HOME').catch(() => undefined))
  return home ?? set(await $.env.get('USERPROFILE').catch(() => undefined))
}

/** The file's size: 0 when it does not exist, undefined when that cannot be told. */
async function fireSize($: Engine, path: string): Promise<number | undefined> {
  try {
    return (await $.fs.stat(path)).size
  } catch (e) {
    if (/ENOENT/.test(String((e as Error)?.message ?? e))) return 0
    return (await $.fs.exists(path).catch(() => true)) ? undefined : 0
  }
}

/** Adds one line to the month's file, reading it again when it changed under the write. */
export async function appendFire($: Engine, mod: string, check: string, result: string): Promise<void> {
  const home = await fireHome($)
  if (home === undefined) return
  const ms = await $.clock.now()
  const path = fireFile(home, ms)
  const line = fireLine(ms, mod, check, result)
  for (let tries = 0; tries < FIRE_TRIES; tries++) {
    const before = await fireSize($, path)
    if (before === undefined || before > FIRE_MAX_BYTES) return
    // A read that fails throws: the line is dropped and the file is never wiped.
    const text = before === 0 ? '' : await $.fs.read(path)
    if (typeof text !== 'string') return
    if ((await fireSize($, path)) !== before) continue
    await $.fs.write(path, text === '' || text.endsWith('\n') ? text + line : `${text}\n${line}`)
    return
  }
}

let fireQueue: Promise<void> = Promise.resolve()

/** Queues one line and returns at once; `result` may be worked out in the queue, off the hook's
 *  path. The promise it returns settles when the line is written or dropped, and never rejects. */
export function queueFire(
  $: Engine,
  mod: string,
  check: string,
  result: string | (() => Promise<string>),
): Promise<void> {
  fireQueue = fireQueue
    .then(async () => appendFire($, mod, check, typeof result === 'function' ? await result() : result))
    .catch(() => undefined)
  return fireQueue
}

/** UTC ISO to the second: 2026-11-29T10:12:03Z. */
export const isoSeconds = fireTs

export const fireRow = (ms: number, check: string, result: FireResult): FireRow => ({
  ts: isoSeconds(ms),
  mod: MOD,
  check,
  result,
})

/** Queues one line; the hooks do not await it. */
export function logFire($: Engine, on: boolean, check: string, result: FireResult): Promise<void> {
  if (!on) return Promise.resolve()
  return queueFire($, MOD, check, result)
}
