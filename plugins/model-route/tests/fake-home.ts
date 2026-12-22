import type { On } from 'claude-code'
import { mock, type MockClock } from 'claude-code/testing'

// A test home for the fire log. HOME and USERPROFILE point at a temp folder, the clock is fixed,
// and $.fs is answered from memory under that folder only: a path anywhere else is refused, so
// a test run never reads or writes the real ~/.claude/mod-fires.

// No drive letter: the engine joins a path that is not absolute to the plugin folder, and a drive
// path is absolute on Windows only.
const TEMP_HOME = '/model-route-test-home'
const FIRE_FILE = `${TEMP_HOME}/.claude/mod-fires/2026-11.jsonl`

export type FakeHome = {
  /** What HOME and USERPROFILE are set to. */
  path: string
  /** The fire log's rows, parsed. */
  rows: () => Record<string, unknown>[]
  /** The mocked clock: a test moves it to let held waits, the judge's limit among them, pass. */
  clock: MockClock
}

export const fakeHome = (on: On, env: Record<string, string> = {}): FakeHome => {
  const files = new Map<string, string>()
  mock.env(on, { HOME: TEMP_HOME, USERPROFILE: TEMP_HOME, ...env })
  const clock = mock.clock(on, { now: Date.UTC(2026, 10, 29, 10, 12, 3) })
  // The engine hands paths on in the platform spelling (backslashes on Windows,
  // where it may add a drive): keys use / and no drive.
  const inside = (raw: string) => {
    const path = raw.replace(/\\/g, '/').replace(/^[A-Za-z]:(?=\/)/, '')
    if (!path.startsWith(TEMP_HOME + '/')) throw new Error(`test refused a path outside the temp home: ${path}`)
    return path
  }
  on('fs.exists', (_, e) => ({ value: files.has(inside(e.path)) }))
  on('fs.stat', (_, e) => {
    const text = files.get(inside(e.path))
    if (text === undefined) throw new Error(`stat ${e.path} failed: ENOENT`)
    return { value: { kind: 'file', size: text.length, mtimeMs: 0, isLink: false } }
  })
  on('fs.read', (_, e) => {
    const text = files.get(inside(e.path))
    if (text === undefined) throw new Error(`read ${e.path} failed: ENOENT`)
    return { value: text }
  })
  on('fs.write', (_, e) => {
    files.set(inside(e.path), e.text)
    return { value: undefined }
  })
  return {
    path: TEMP_HOME,
    rows: () =>
      (files.get(FIRE_FILE) ?? '')
        .split('\n')
        .filter(l => l !== '')
        .map(l => JSON.parse(l) as Record<string, unknown>),
    clock,
  }
}
