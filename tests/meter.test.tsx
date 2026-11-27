import { expect, mock, test } from 'claude-code/testing'

const usage = (percent: number) => ({
  value: { startedAt: 0, context: { percent, tokens: percent * 2000, window: 200000 }, rateLimits: [], cost: { usd: 1.5 } },
})

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const
// /handoff as the person types it at the prompt
const RUN = { command: 'handoff', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const

for (const [percent, words] of [[30, /Context 30%/], [80, /Context 80%/]] as const) {
  test(`the band shows ${percent}% on every surface`, async ($, on) => {
    on('command.register', () => ({ value: { command: 'handoff' } }))
    on('session.usage', () => usage(percent))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('ui.toast', () => ({ value: undefined }))

    await $.session.start(START)

    for (const surface of ['terminal', 'desktop'] as const) {
      const ui = await $.ui.mount({ plugin: 'context-meter', component: 'AbovePrompt', surface, props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 3, bodyColumns: 80, scroll: { offset: 0, bodyRows: 3 }, view: {} } })
      const row = await ui.find({ type: 'Text', text: words })
      expect(row).toBeTruthy()
      await ui.unmount()
    }
  })
}

test('each warning toasts once, and again after the context drops', async ($, on) => {
  let percent = 55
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
