// context meter: shows what is left of your 5-hour and weekly limits, nudges you to hand off before a chat gets slow
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionUsage } from 'claude-code'

import type { Limits, Meter } from '../types'

const meter = atom({ plugin: 'context-meter', key: 'meter' } as const, null)
// highest warning level already toasted (0 none, 1 yellow, 2 red) so we don't spam
const warned = atom({ plugin: 'context-meter', key: 'warned' } as const, 0)

const limits = atom({ plugin: 'context-meter', key: 'limits' } as const, null)
// moves once a minute, so the countdowns redraw
const now = atom({ plugin: 'context-meter', key: 'now' } as const, 0)

const YELLOW = 50
const RED = 75
const COLORS = ['success', 'warning', 'error'] as const
const NAMES: Record<string, string> = { five_hour: '5-hour', seven_day: 'Week', spend_limit: 'Spend' }

// `/handoff billing fix` names the topic; bare `/handoff` lets Claude pick one
const handoff = (topic: string) =>
  [
    'Write a handoff file for this chat so I can continue in a fresh chat.',
    'Save it as a markdown file in the current working directory named handoff_<topic>_<YYYY-MM-DD>.md',
    topic ? `with "${topic}" as the topic.` : 'with a short topic of your choice.',
    'Include: what this chat is for, my standing rules that applied here, key links and file locations,',
    'what got done (with names, numbers and statuses), anything waiting on someone, and the open to-dos in order.',
    'Only facts from this chat, no guesses. Keep it short enough to paste. Then tell me the full path of the file in one line.',
  ].join(' ')

const level = (p: number | null) => (p === null ? 0 : p >= RED ? 2 : p >= YELLOW ? 1 : 0)

// "2h 14m", not a clock time: normal chat runs on a server in another time zone
const duration = (ms: number) => {
  const min = Math.ceil(ms / 60_000)
  const [d, h, m] = [Math.floor(min / 1440), Math.floor((min % 1440) / 60), min % 60]
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`
}

async function show($: EngineInterface, u: Pick<SessionUsage, 'context' | 'cost'>) {
  // context.percent is of the model's full window (1M), even when the person picked a smaller one (400k).
  // A summary breakdown has the size in use, and is counted locally: no request, no tokens.
  const { breakdown } = await $.session.usage({ breakdown: 'summary' }).then(s => s.context, () => u.context)
  const { tokens } = u.context
  const percent = tokens === undefined ? null : Math.min(100, (tokens / (breakdown?.rawMaxTokens || u.context.window)) * 100)
  const m: Meter = { percent, usd: u.cost ? u.cost.usd : null }
  await update($, meter, () => m)
  const lv = level(m.percent)
  const before = await read($, warned)
  if (lv === before) return
  // a drop (compaction or /clear) allows the warnings again
  await update($, warned, () => lv)
  if (lv < before) return
  const full = `Chat is ${Math.round(m.percent ?? 0)}% full.`
  $.ui.toast(lv === 2 ? `${full} Type /handoff and start a fresh chat.` : `${full} Plan to hand off soon.`)
}

// The limits belong to the account, so every chat shares the newest reading through the store.
// shortcut: one reading for all accounts, key it by account if people switch between them
async function tick($: EngineInterface) {
  const saved = (await $.store.get('limits').catch(() => undefined)) as Limits | undefined
  if (saved) await update($, limits, held => (held && held.at >= saved.at ? held : saved))
  const time = await $.clock.now()
  await update($, now, () => time)
}

export const register: Register = on => {
  let timer: unknown

  on('session.start', async ($, e, next) => {
    await tick($)
    timer ??= $.clock.every(60_000, () => tick($))
    await $.command.register({
      name: 'handoff',
      description: 'Write a handoff file so you can continue this work in a fresh chat',
    })
    const ran = await next(e)
    await show($, await $.session.usage())
    return ran
  })

  on('command.run', { command: 'handoff' }, async ($, e) => {
    // the engine refuses a submit from inside this hook (it would wait on the turn the hook holds), so send it just after
    const text = handoff((e.args ?? '').trim())
    $.clock.after(0, () => $.prompt.submit({ text, asUser: true }))
    return { text: 'Asked Claude to write the handoff file.', isTextDisplayOnly: true }
  })

  on('session.measure', async ($, e, next) => {
    const ran = await next(e)
    await show($, e)
    if (e.changed.includes('rateLimits') && e.rateLimits.length) {
      const at = await $.clock.now()
      const fresh: Limits = { at, windows: e.rateLimits }
      await update($, limits, () => fresh)
      await update($, now, () => at)
      await $.store.set('limits', fresh).catch(() => undefined)
    }
    return ran
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const m = await read($, meter)
    const time = await read($, now)
    const windows = ((await read($, limits))?.windows ?? []).filter(w => NAMES[w.kind])
    const percent = m?.percent ?? null
    const lv = level(percent)
    const isTerminal = e.surface === 'terminal'

    return (
      <Box flexWrap="wrap" columnGap={3} alignItems="center">
        {windows.map(w => {
          const left = w.resetsAt ? Date.parse(w.resetsAt) - time : NaN
          // past its reset the window is full again, even if no chat has heard so yet
          const used = left <= 0 ? 0 : w.percentUsed
          const free = Math.min(100, Math.max(0, Math.round(100 - used)))
          const color = COLORS[level(used)]
          return (
            <Box key={w.kind} columnGap={1} alignItems="center">
              <Box width={6}><Text dimColor>{NAMES[w.kind]}</Text></Box>
              <Box width={12} height={isTerminal ? 1 : 0.3} backgroundColor={isTerminal ? 'userMessageBackground' : 'promptBorder'}>
                <Box width={`${free}%`} height="100%" backgroundColor={color} />
              </Box>
              <Text bold color={color}>{free}% left</Text>
              {left > 0 ? <Text dimColor>resets in {duration(left)}</Text> : null}
            </Box>
          )
        })}
        {windows.length === 0 && percent === null ? <Text dimColor>Your 5-hour and weekly limits show after Claude's first reply</Text> : null}
        {windows.length === 0 && percent !== null ? (
          <Text dimColor>Chat {Math.round(percent)}% full{m?.usd == null ? '' : ` · est. $${m.usd.toFixed(2)}`}</Text>
        ) : null}
        {lv ? <Text bold color={COLORS[lv]}>{windows.length ? `Chat ${Math.round(percent ?? 0)}% full · ` : ''}{lv === 2 ? 'time for /handoff' : '/handoff soon'}</Text> : null}
      </Box>
    )
  })
}
