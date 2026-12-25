---
name: handoff
description: Write a handoff file so this work can continue in a fresh chat. Use only when the user types /handoff or asks for a handoff.
---

Write a handoff file for this chat so the user can continue in a fresh chat.

Save it as a markdown file in the current working directory named `handoff_<topic>_<YYYY-MM-DD>.md`. If the user named a topic, use it. Otherwise pick a short one.

Include:
- what this chat is for
- the user's standing rules that applied here
- key links and file locations
- what got done, with names, numbers and statuses
- anything waiting on someone
- the open to-dos, in order

Only facts from this chat, no guesses. Keep it short enough to paste. Then tell the user the full path of the file in one line.

If this chat runs on Claude's servers (claude.ai or the Claude app, not Claude Code on the user's computer), a new chat can't open that file, so also paste all of it in your reply, in one code block.
