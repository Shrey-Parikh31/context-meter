# context-meter

A Claude Code mod that shows how full the current chat's context window is, right above the prompt, and gives you a `/handoff` command to move the work into a fresh chat before the old one gets slow and expensive.

```
Context 62% (124k of 200k tokens) · est. $1.84 · getting heavy
```

The line is green under 50%, yellow from 50% and red from 75%. The first time a chat crosses each of those levels you get a toast. If the context drops again, after a `/compact` or `/clear`, the warnings reset.

## Install

Mods are an early-access feature of Claude Code, so you need a recent version.

```
/plugin install context-meter --marketplace Shrey-Parikh31/context-meter
```

Answer `y` to add the marketplace, then pick a scope. The meter appears from the next session.

## /handoff

When a chat gets heavy, type:

```
/handoff
```

Claude writes a short markdown file into the folder you're working in, named `handoff_<topic>_<date>.md`. It covers what the chat was for, the rules you set, key links and file locations, what got done, anything waiting on someone, and the open to-dos in order. Then it tells you where the file is. Start a new chat, point Claude at that file, and carry on with a short history instead of paying for the long one on every message.

You can name the topic yourself: `/handoff billing fix` gives `handoff_billing fix_<date>.md`.

## Limits

- **The cost is an estimate.** It comes from Claude Code's own client-side estimate and can be off in either direction. Your actual bill or plan usage is the real number. On a subscription plan it shows what the session would have cost at API prices, not what you pay.
- **The thresholds are fixed** at 50% and 75%.
- **Writing the handoff file is a normal Claude turn,** so it uses some tokens itself.
- **Mods are early access.** The API they run on can change between Claude Code releases, so the meter may need an update after one.

## Test

```
claude plugin test .
```

The tests draw the meter on the terminal and desktop surfaces, check that each warning toasts once, and check what `/handoff` asks Claude to do.

## Also by me

[tool-picker](https://github.com/Shrey-Parikh31/tool-picker): on the first prompt of each session, shows which of your installed skills, connectors and plugins fit the task, and lets you pick before Claude starts.

## License

MIT
