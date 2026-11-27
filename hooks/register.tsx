// context meter: shows how full this chat is + rough cost, nudges you to hand off before it gets slow
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionUsage } from 'claude-code'

import type { Meter } from '../types'

const meter = atom({ plugin: 'context-meter', key: 'meter' } as const, null)
// highest warning level already toasted (0 none, 1 yellow, 2 red) so we don't spam
const warned = atom({ plugin: 'context-meter', key: 'warned' } as const, 0)

const YELLOW = 50
const RED = 75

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

const toMeter = (u: SessionUsage): Meter => ({
  percent: u.context.percent ?? null,
  tokens: u.context.tokens ?? null,
  window: u.context.window,
  usd: u.cost ? u.cost.usd : null,
})

const level = (p: number | null) => (p === null ? 0 : p >= RED ? 2 : p >= YELLOW ? 1 : 0)

async function refresh($: EngineInterface, u?: SessionUsage) {
  const m = toMeter(u ?? (await $.session.usage()))
  await update($, meter, () => m)
  const lv = level(m.percent)
  const before = await read($, warned)
  if (lv > before) {
    await update($, warned, () => lv)
    if (lv === 2) $.ui.toast(`Chat is ${Math.round(m.percent ?? 0)}% full. Type /handoff and start a fresh chat.`)
    else $.ui.toast(`Chat is ${Math.round(m.percent ?? 0)}% full. Plan to hand off soon.`)
  } else if (lv < before) {
    // context dropped (compaction or /clear), so allow warnings again
    await update($, warned, () => lv)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'handoff',
      description: 'Write a handoff file so you can continue this work in a fresh chat',
    })
    const ran = await next(e)
    await refresh($)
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
    await update($, meter, () => ({
      percent: e.context.percent ?? null,
      tokens: e.context.tokens ?? null,
      window: e.context.window,
      usd: e.cost ? e.cost.usd : null,
    }))
    return ran
  })

  on('turn.complete', async ($, e, next) => {
    const ran = await next(e)
    await refresh($)
    return ran
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const m = await read($, meter)
    if (e.props.hasSurvey || m === null || m.percent === null) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const p = Math.round(m.percent)
    const lv = level(m.percent)
    const color = lv === 2 ? 'error' : lv === 1 ? 'warning' : 'success'
    const k = m.tokens === null ? '' : ` (${Math.round(m.tokens / 1000)}k of ${Math.round(m.window / 1000)}k tokens)`
    const cost = m.usd === null ? '' : ` · est. $${m.usd.toFixed(2)}`
    const tip = lv === 2 ? ' · time for /handoff' : lv === 1 ? ' · getting heavy' : ''

    return (
      <Box>
        <Text color={color}>Context {p}%{k}</Text>
        <Text dimColor>{cost}{tip}</Text>
      </Box>
    )
  })
}
