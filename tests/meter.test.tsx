import { expect, test } from 'claude-code/testing'

const usage = (percent: number) => ({
  value: { startedAt: 0, context: { percent, tokens: percent * 2000, window: 200000 }, rateLimits: [], cost: { usd: 1.5 } },
})

for (const [percent, words] of [[30, /Context 30%/], [80, /Context 80%/]] as const) {
  test(`the band shows ${percent}% on every surface`, async ($, on) => {
    on('command.register', () => ({ value: { command: 'handoff' } }))
    on('session.usage', () => usage(percent))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('ui.toast', () => ({ value: undefined }))

    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

    for (const surface of ['terminal', 'desktop'] as const) {
      const ui = await $.ui.mount({ plugin: 'context-meter', component: 'AbovePrompt', surface, props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 3, bodyColumns: 80, scroll: { offset: 0, bodyRows: 3 }, view: {} } })
      const row = await ui.find({ type: 'Text', text: words })
      expect(row).toBeTruthy()
      await ui.unmount()
    }
  })
}
