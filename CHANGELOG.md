# Changelog

## 0.3.2 (2026-12-24)

**Fixed**
- `/handoff` in claude.ai chats saved a file that a new chat couldn't open. Now it also pastes the text into the chat.

**Changed**
- `/handoff` is now a skill instead of a command inside the mod, so claude.ai chats that don't start mods can use it too.

**Added**
- The README explains how to get the line in normal Claude chat: start it from claude.ai/task/new with Cowork selected.

## 0.3.1 (2026-12-23)

**Fixed**
- The chat's fullness is now measured against the context size you picked. With a 400k limit on a 1M model, a chat that was 73% full counted as 29%, so the `/handoff` nudge never came.
- The two bars line up when they stack on a narrow screen.

**Added**
- A README note that normal Claude chat and Cowork often don't start mods, so the line and `/handoff` may be missing there.

## 0.3.0 (2026-12-23)

Claude Code now has its own context bar, so the line shows something you can't already see: how much of your limits is left.

**Added**
- Bars for the 5-hour and weekly limits, with the percentage left and a countdown to each reset.
- New chats start with the last limits any of your chats saw.

**Changed**
- The chat's own fullness shows only from 50%, with a nudge to use `/handoff`.
- The estimated cost shows only when there are no plan limits to show.

**Fixed**
- The line no longer stays hidden until Claude's first reply.

## 0.2.0 (2026-11-27)

First public version.

**Fixed**
- `/handoff` now works. In 0.1.0, Claude Code refused the message it tried to send.
- The handoff file is saved in the folder you're working in.

## 0.1.0 (2026-11-26)

First build, never published at the time. It showed the context percentage and an estimated cost, with warnings at 50% and 75%. **`/handoff` doesn't work in this version**, so use a newer one.
