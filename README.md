# context-meter

A Claude Code mod that shows what's left of your 5-hour and weekly limits, right above the prompt. When a chat gets too full, it tells you, and `/handoff` moves the work into a fresh one before the old one gets slow and expensive.

```
5-hour ████░░░░░░░░ 38% left  resets in 2h 14m   Week █████████░░░ 71% left  resets in 3d 4h   Chat 80% full · time for /handoff
```

- **The bars** are green until half of a limit is used, yellow from 50% used and red from 75%.
- **The line is there from the start.** A new chat shows the last limits any of your chats saw, and the countdowns move every minute.
- **The chat's own fullness** is measured against the context size you picked (400k or 1M, for example). It shows up only from 50%, with a toast the first time it passes 50% and 75%. If the context drops again, after a `/compact` or `/clear`, those warnings reset.

## Install

Mods are an early-access feature of Claude Code, so you need a recent version.

```
/plugin install context-meter --marketplace Shrey-Parikh31/context-meter
```

Answer `y` to add the marketplace, then pick a scope. The line appears from the next session.

## /handoff

When a chat gets heavy, type:

```
/handoff
```

Claude writes a short markdown file into the folder you're working in, named `handoff_<topic>_<date>.md`. It covers what the chat was for, the rules you set, key links and file locations, what got done, anything waiting on someone, and the open to-dos in order. Then it tells you where the file is. In claude.ai chats, where a new chat can't open that file, it also pastes the text into the chat so you can copy it. Start a new chat, point Claude at that file, and carry on with a short history instead of paying for the long one on every message.

You can name the topic yourself: `/handoff billing fix` gives `handoff_billing fix_<date>.md`.

## Limits

- **In normal Claude chat, it depends how you start the chat.** Start it from [claude.ai/task/new](https://claude.ai/task/new) with **Cowork** selected, or open `claude://cowork/new` for the desktop app (on a Mac: `open "claude://cowork/new"`), and the line shows after your first message. Chats started with the normal New button don't run mods (tested December 2026), so there's no line there. `/handoff` is a skill, so it's there for those chats too.
- **The limits need a Claude subscription.** Claude reports them with its replies, so the very first chat after installing says they'll show after the first reply. Without a subscription, the line shows how full the chat is and an estimated cost instead.
- **One set of limits is remembered.** If you switch between two Claude accounts, a new chat shows the other account's numbers until its first reply.
- **The thresholds are fixed** at 50% and 75%.
- **Writing the handoff file is a normal Claude turn,** so it uses some tokens itself.
- **Mods are early access.** The API they run on can change between Claude Code releases, so the meter may need an update after one.

## Test

```
claude plugin test .
```

The tests draw the line on all four surfaces (terminal, desktop, VS Code and mobile) in a new chat, after a reply, after a limit resets and with storage broken. They also check that each warning toasts once.

## Versions

What changed in each version is in the [changelog](CHANGELOG.md).

## Also by me

[tool-picker](https://github.com/Shrey-Parikh31/tool-picker): on the first prompt of each session, shows which of your installed skills, connectors and plugins fit the task, and lets you pick before Claude starts.

## License

MIT
