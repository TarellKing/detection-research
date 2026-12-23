---
title: "tstack: why my security work runs on verification loops"
date: 2026-12-23
status: draft
summary: "tstack is the collection of agent skills I have been using. Most of it is pstack. My twist is verification loops, and I think security engineering needs them more than most fields."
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

[tstack](https://github.com/TarellKing/tstack) is the collection of agent skills I have been using lately. A skill is a markdown file that tells an agent how to do one job, such as reviewing a design or shipping a change.

Most of tstack is [pstack](https://github.com/cursor/plugins/tree/main/pstack), Lauren Tan's public set of engineering skills. I keep an unmodified copy of it and credit it in the repository. My own part is small so far. It is one skill, `ship-and-verify`, and the idea behind it: the agent is not done when it has written the change. It is done when it has proof that the change works.

## What a verification loop is

Anthropic describes a verification loop as "a repeating cycle where an AI agent checks its own work" and "fixes what fails before moving on". The check can be a test, a linter, or something you used to do by hand.

The part that matters is that the check can fail. "Review your work" is not much of a check, because an agent can read its own output and agree with itself. "Run this query against these ten events and show me which ones matched" is a check.

## Why security engineering needs it

When a developer ships a broken button, someone complains. When I ship a broken detection, nothing happens. No alert looks the same whether the environment is quiet or the rule can never fire.

I hit this while working on the [1Password incident rules](https://github.com/TarellKing/detections). One rule looked for a release tag name on GitHub `git.push` events. It was valid Sigma and it read well. GitHub does not document a tag name on that event, so the rule could not be expected to fire. Checking each field against GitHub's documentation caught it. The syntax check never would have.

Agents make this more important. They write rules faster than I can review them, and a wrong field name looks as confident as a right one. If I speed up the writing without speeding up the proof, I get more rules and less coverage that I can trust.

## The loop I use for a detection

Each step has to pass before the next one starts.

1. **Check the source.** Every claim about the incident points to a public report. Anything the report does not say is labeled as an assumption.
2. **Check the fields.** Every field in the rule appears in the vendor's documentation or in a real event.
3. **Check the syntax.** `sigma check` passes.
4. **Check the logic.** The rule runs against events that should match and events that should not. The second group matters as much as the first.
5. **Check it live.** The behavior is performed in a lab, and the rule fires on the telemetry that comes back.

A failure at any step sends the rule back to be fixed and checked again. A rule that has not passed step 5 stays marked experimental. The 1Password rules have only passed the first three steps. My first test events were not accurate, so I removed them, and [better tests are an open issue](https://github.com/TarellKing/detections/issues/3).

`ship-and-verify` handles the shipping side of the same idea. It pushes the change, waits for CI, confirms what was deployed, and checks the target environment. Those checks are read-only by default, and anything that changes an environment needs approval. It ends with a report that starts with PASS or FAIL and lists the evidence. If the evidence is missing, the result is FAIL.

## Build your own

Anthropic's guide, [Building verification loops in Claude Code with skills](https://claude.com/blog/building-verification-loops-in-claude-code-with-skills), is the best place to start. Its advice is to pick the manual follow-up you did most often this week and write it down the way you would explain it to a new teammate. Then make it a skill.

Here is a small example for detection work. It goes in `.claude/skills/verify-sigma-rule/SKILL.md`:

```markdown
---
name: verify-sigma-rule
description: Prove that a Sigma rule can fire. Use when a rule is added or its detection logic changes.
---

For each changed rule:

1. List every field it uses. Find each one in the vendor's documentation
   or in a real event. Report any field that you cannot find.
2. Run `sigma check` on the rule.
3. Write at least one event that should match and three that should not.
   Convert the rule and run it against them.
4. If a check fails, fix the rule and start again from step 1.
5. Report the commands you ran and their output. Mark the rule untested
   if it has not fired on live telemetry.
```

Claude Code also ships with a [`/verify` skill](https://code.claude.com/docs/en/skills#run-and-verify-your-app) that builds and runs your app to confirm a change. The [best practices page](https://code.claude.com/docs/en/best-practices) explains when to go further. A skill is an instruction that the model usually follows. A hook or a CI job runs every time. For a check that must never be skipped, use the hook or the CI job.

## Where a loop does not help

A loop is only as good as its check. If I write the rule and the sample events from the same wrong assumption, both agree and the check passes. That is why the last step uses real telemetry, and why a person still approves anything that touches production.

## What is next

I want to turn the detection loop above into a real skill in tstack and connect it to my lab, so that step 5 runs without me doing it by hand.
