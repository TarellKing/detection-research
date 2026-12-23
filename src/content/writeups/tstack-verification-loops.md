---
title: "tstack: why my security work runs on verification loops"
date: 2026-12-23
status: draft
summary: "tstack is the growing collection of agent skills I use. At its center is ship-and-verify, a verification loop that keeps an agent working until it can prove the change works."
logSources: []
mitreTechniques: []
sections:
  - ai
references:
  - title: "tstack on GitHub"
    url: "https://github.com/TarellKing/tstack"
  - title: "pstack by Lauren Tan"
    url: "https://github.com/cursor/plugins/tree/main/pstack"
  - title: "Anthropic: Building verification loops in Claude Code with skills"
    url: "https://claude.com/blog/building-verification-loops-in-claude-code-with-skills"
  - title: "Claude Code docs: Run and verify your app"
    url: "https://code.claude.com/docs/en/skills#run-and-verify-your-app"
  - title: "Claude Code docs: Best practices"
    url: "https://code.claude.com/docs/en/best-practices"
---

## What tstack is

[tstack](https://github.com/TarellKing/tstack) is the collection of agent skills I use. A skill is a markdown file that tells an agent how to do one job, such as reviewing a design or shipping a change. It includes [pstack](https://github.com/cursor/plugins/tree/main/pstack), Lauren Tan's engineering skills, and I will keep building on the collection.

The skill at the center of it is `ship-and-verify`. An agent is not done when it has written the change. It is done when it has proof that the change works.

## What a verification loop is

Anthropic describes a verification loop as "a repeating cycle where an AI agent checks its own work" and "fixes what fails before moving on". The check can be a test, a linter, or something you used to do by hand.

The part that matters is that the check can fail. "Review your work" is not much of a check, because an agent can read its own output and agree with itself. "Run these tests and show me which ones failed" is a check.

## Why security engineering needs it

When you ship something broken in security, it can be a detection that never fires, or an automation that fails when you need it during incident response. Either one can look fine until the day you depend on it.

Agents make this more important. They write code faster than I can review it, and a wrong assumption looks as confident as a right one. If I speed up the writing without speeding up the proof, I get more code and less that I can trust.

## The engineering loop I use

This is the loop behind `ship-and-verify`. It works the same way for a detection, an automation, or a feature.

1. **Decide where the proof is.** Some changes can be proven on my machine. Others depend on CI, a deploy, or a cloud environment.
2. **Prove it locally.** Run the project's own tests and the code itself, and save the output.
3. **Push and wait for CI.** Every check has to pass on the latest commit.
4. **Clear the review comments.** Test each comment against the code, whether it came from a person or a bot. Fix it if it is valid, and answer it either way.
5. **Confirm what shipped.** Make sure the commit that was tested is the one that was deployed.
6. **Check it where it runs.** Trigger the change in the target environment the way a user or another system would.

If a step fails, the agent fixes the cause and checks again. Checks in a live environment are read-only by default, and anything that changes one needs approval. The loop ends with a report that starts with PASS or FAIL and lists the evidence. If the evidence is missing, the result is FAIL.

## Build your own

Anthropic's guide, [Building verification loops in Claude Code with skills](https://claude.com/blog/building-verification-loops-in-claude-code-with-skills), is the best place to start. Its advice is to pick the manual follow-up you did most often this week and write it down the way you would explain it to a new teammate. Then make it a skill.

Here is a small example. It goes in `.claude/skills/verify-change/SKILL.md`:

```markdown
---
name: verify-change
description: Prove that a code change works. Use when code is added or its behavior changes.
---

1. State what should be different after the change.
2. Check each assumption about an API, a field, or a config value against
   its documentation or a real response. Report any that you cannot confirm.
3. Run the project's linter, build, and tests.
4. Add a test that fails without the change and passes with it.
5. Run the changed code the way it will be used, including one case
   that should fail.
6. If a check fails, fix the cause and start again from step 2.
7. Report the commands you ran and their output. List anything that
   you did not test.
```

Claude Code also ships with a [`/verify` skill](https://code.claude.com/docs/en/skills#run-and-verify-your-app) that builds and runs your app to confirm a change. The [best practices page](https://code.claude.com/docs/en/best-practices) explains when to go further. A skill is an instruction that the model usually follows. A hook or a CI job runs every time. For a check that must never be skipped, use the hook or the CI job.

## Where a loop does not help

A loop is only as good as its check. If the code and its tests come from the same wrong assumption, they agree with each other and the check passes. That is why the last step runs in the real environment, and why a person still approves anything that changes production.
