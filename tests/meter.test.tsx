import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

type Engine = Parameters<TestBody>[0]

const HOUR = 3_600_000
const at = (ms: number) => new Date(ms).toISOString()
// 62% of the 5-hour window and 29% of the week used, resetting in 2h 14m and 3d 4h
const LIMITS = [
  { kind: 'five_hour', percentUsed: 62, resetsAt: at(2 * HOUR + 14 * 60_000) },
  { kind: 'seven_day', percentUsed: 29, resetsAt: at(76 * HOUR) },
]
type Usage = { percent?: number; rateLimits?: typeof LIMITS }
const figures = ({ percent, rateLimits = [] }: Usage) => ({
  startedAt: 0,
  context: percent === undefined ? { window: 200000 } : { percent, tokens: percent * 2000, window: 200000 },
  rateLimits,
  cost: { usd: 1.5 },
})
const usage = (percent: number) => ({ value: figures({ percent }) })

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const
// /handoff as the person types it at the prompt
const RUN = { command: 'handoff', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const

const SURFACES = ['terminal', 'desktop', 'vscode', 'mobile'] as const
const PROPS = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 3, bodyColumns: 80, scroll: { offset: 0, bodyRows: 3 }, view: {} }

const beneath = (on: On, u: () => Usage, picked?: number) => {
  on('command.register', () => ({ value: { command: 'handoff' } }))
  on('session.usage', (_, e) => {
    const value = figures(u())
    // only the size matters here, so the rest of the breakdown is left out
    return { value: e.breakdown && picked ? { ...value, context: { ...value.context, breakdown: { rawMaxTokens: picked } as never } } : value }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('ui.toast', () => ({ value: undefined }))
}
const reply = ($: Engine, u: Usage) =>
  $.session.measure({ ...figures(u), changed: ['context', 'cost', ...(u.rateLimits ? (['rateLimits'] as const) : [])] })

// what the line says, checked to be the same on every surface
async function line($: Engine) {
  const seen: string[] = []
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ plugin: 'context-meter', component: 'AbovePrompt', surface, props: PROPS })
    seen.push((await ui.findAll({ type: 'Text' })).map(t => t.text).join(' '))
    await ui.unmount()
  }
  expect(new Set(seen).size).toBe(1)
  return seen[0]
}

test('a new chat shows the line before any reply', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  beneath(on, () => ({}))
  expect(await line($)).toContain('limits show after')
  await $.session.start(START)
  expect(await line($)).toContain('limits show after')
})

test('a new chat starts with the limits the last chat saw', async ($, on) => {
  mock.clock(on)
  mock.store(on, { limits: { at: 0, windows: LIMITS } })
  beneath(on, () => ({}))
  await $.session.start(START)
  expect(await line($)).toBe('5-hour 38% left resets in 2h 14m Week 71% left resets in 3d 4h')
})

test('a reply updates the limits, and the context shows only from 50%', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  beneath(on, () => ({}))
  await $.session.start(START)
  await reply($, { percent: 30, rateLimits: LIMITS })
  expect(await line($)).toBe('5-hour 38% left resets in 2h 14m Week 71% left resets in 3d 4h')
  await reply($, { percent: 55 })
  expect(await line($)).toContain('Chat 55% full · /handoff soon')
  await reply($, { percent: 80 })
  expect(await line($)).toContain('Chat 80% full · time for /handoff')
})

test('fullness is measured against the context size the person picked, not the full model', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  beneath(on, () => ({}), 400_000)
  await $.session.start(START)
  await $.session.measure({ ...figures({ rateLimits: LIMITS }), context: { tokens: 292_000, percent: 29, window: 1_000_000 }, changed: ['context', 'rateLimits'] })
  expect(await line($)).toContain('Chat 73% full · /handoff soon')
})

test('the countdown moves, and a window past its reset is full again', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on, { limits: { at: 0, windows: LIMITS } })
  beneath(on, () => ({}))
  await $.session.start(START)
  await clock.advance(HOUR)
  expect(await line($)).toContain('38% left resets in 1h 14m')
  await clock.advance(2 * HOUR)
  expect(await line($)).toContain('5-hour 100% left Week 71% left')
})

test('an open chat picks up a newer reading from another chat, never an older one', async ($, on) => {
  const clock = mock.clock(on)
  let saved: unknown
  on('store.get', () => ({ value: saved }))
  on('store.set', () => ({ value: undefined }))
  beneath(on, () => ({}))
  await $.session.start(START)
  await clock.advance(60_000)
  await reply($, { percent: 10, rateLimits: LIMITS })
  saved = { at: 0, windows: [{ kind: 'five_hour', percentUsed: 1 }] }
  await clock.advance(60_000)
  expect(await line($)).toContain('5-hour 38% left')
  saved = { at: 90_000, windows: [{ kind: 'five_hour', percentUsed: 90 }] }
  await clock.advance(60_000)
  expect(await line($)).toContain('5-hour 10% left')
})

test('it still draws when the store is broken', async ($, on) => {
  mock.clock(on)
  on('store.get', () => { throw new Error('locked') })
  on('store.set', () => { throw new Error('locked') })
  beneath(on, () => ({}))
  await $.session.start(START)
  expect(await line($)).toContain('limits show after')
  await reply($, { percent: 10, rateLimits: LIMITS })
  expect(await line($)).toContain('5-hour 38% left')
})

test('without plan limits it shows the context and the cost', async ($, on) => {
  mock.clock(on)
  mock.store(on)
  beneath(on, () => ({}))
  await $.session.start(START)
  await reply($, { percent: 30 })
  expect(await line($)).toBe('Chat 30% full · est. $1.50')
  await reply($, { percent: 80 })
  expect(await line($)).toBe('Chat 80% full · est. $1.50 time for /handoff')
})

test('each warning toasts once, and again after the context drops', async ($, on) => {
  let percent = 55
  mock.clock(on)
  mock.store(on)
  const toasts: string[] = []
  on('command.register', () => ({ value: { command: 'handoff' } }))
  on('session.usage', () => usage(percent))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })

  // each start re-reads usage, the way a finished turn does
  for (const p of [55, 60, 80, 90, 20, 55]) {
    percent = p
    await $.session.start(START)
  }

  expect(toasts).toEqual([
    'Chat is 55% full. Plan to hand off soon.',
    'Chat is 80% full. Type /handoff and start a fresh chat.',
    'Chat is 55% full. Plan to hand off soon.',
  ])
})

test('/handoff asks Claude for a handoff file in the working directory', async ($, on) => {
  const sent: string[] = []
  const clock = mock.clock(on)
  mock.store(on)
  on('command.register', () => ({ value: { command: 'handoff' } }))
  on('session.usage', () => usage(10))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => {
    sent.push(e.text)
    return { text: e.text, context: [] }
  })

  await $.session.start(START)
  await $.command.run({ ...RUN, args: ' billing fix ' })
  await clock.settle()
  await $.command.run({ ...RUN, args: '' })
  await clock.settle()

  expect(sent.length).toBe(2)
  expect(sent[0]).toContain('current working directory')
  expect(sent[0]).toContain('"billing fix" as the topic')
  expect(sent[1]).toContain('a short topic of your choice')
  expect(sent.join(' ')).not.toContain('/mnt/')
})
