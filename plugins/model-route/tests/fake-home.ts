import type { On } from 'claude-code'
import { mock, type MockClock } from 'claude-code/testing'

// A test home for the fire log. HOME and USERPROFILE point at a temp folder, the clock is fixed,
// and $.fs is answered from memory under that folder only: a path anywhere else is refused, so
// a test run never reads or writes the real ~/.claude/mod-fires.

export const TEMP_HOME = 'C:/Temp/model-route-test-home'
export const NOW = Date.UTC(2026, 10, 29, 10, 12, 3) // 2026-11-29T10:12:03Z
export const FIRE_FILE = `${TEMP_HOME}/.claude/mod-fires/2026-11.jsonl`

export type FakeHome = {
  files: Map<string, string>
  /** Every path $.fs was asked about, so a test can check none left the temp home. */
  touched: string[]
  /** Makes the next writes or reads fail, as a full disk or a refusal would. */
  fail: { write: boolean; read: boolean }
  /** Lines another mod appends, one right after each read of a file, as a race would. */
  race: string[]
  /** The fire log's rows, parsed. */
  rows: () => Record<string, unknown>[]
  settle: () => Promise<void>
  /** The mocked clock: a test moves it to let held waits, the judge's limit among them, pass. */
  clock: MockClock
}

export const fakeHome = (on: On, env: Record<string, string> = {}): FakeHome => {
  const files = new Map<string, string>()
  const touched: string[] = []
  const fail = { write: false, read: false }
  const race: string[] = []
  mock.env(on, { HOME: TEMP_HOME, USERPROFILE: TEMP_HOME, ...env })
  const clock = mock.clock(on, { now: NOW })
  // The engine hands paths on in the platform spelling (backslashes on Windows): keys use /.
  const key = (path: string) => path.replace(/\\/g, '/')
  const inside = (raw: string) => {
    const path = key(raw)
    touched.push(path)
    if (!path.startsWith(TEMP_HOME + '/')) throw new Error(`test refused a path outside the temp home: ${path}`)
    return path
  }
  on('fs.exists', (_, e) => {
    const p = inside(e.path)
    return { value: files.has(p) }
  })
  on('fs.stat', (_, e) => {
    const p = inside(e.path)
    const text = files.get(p)
    if (text === undefined) throw new Error(`stat ${p} failed: ENOENT`)
    return { value: { kind: 'file', size: text.length, mtimeMs: 0, isLink: false } }
  })
  on('fs.read', (_, e) => {
    const p = inside(e.path)
    if (fail.read) throw new Error('EACCES')
    const text = files.get(p)
    if (text === undefined) throw new Error(`read ${p} failed: ENOENT`)
    const other = race.shift()
    if (other !== undefined) files.set(p, text + other)
    return { value: text }
  })
  on('fs.write', (_, e) => {
    const p = inside(e.path)
    if (fail.write) throw new Error('ENOSPC')
    files.set(p, e.text)
    return { value: undefined }
  })
  return {
    files,
    touched,
    fail,
    race,
    rows: () =>
      (files.get(FIRE_FILE) ?? '')
        .split('\n')
        .filter(l => l !== '')
        .map(l => JSON.parse(l) as Record<string, unknown>),
    settle: () => clock.settle(),
    clock,
  }
}
