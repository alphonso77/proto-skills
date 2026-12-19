---
tags: [proto-adr]
max_turns: 40
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, AskUserQuestion]
---

We talked it through: we are switching the API from Fastify to Express because the two contractors joining only know Express. /proto-adr "Use Express for the API" --supersedes 0003
