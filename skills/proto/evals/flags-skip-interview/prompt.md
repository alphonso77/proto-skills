---
tags: [proto]
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, AskUserQuestion]
---

/proto ledger --framework express --runtime docker --deploy railway --purpose "Tracks expense claims for a 10-person team" --yes
