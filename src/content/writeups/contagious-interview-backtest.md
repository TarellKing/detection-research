---
title: "Contagious Interview backtest queue"
date: 2026-12-23
status: planned
hidden: true
summary: "Planned backtest of the Contagious Interview fake-developer-interview campaign. No lab telemetry has been generated, and no detection results are claimed."
threatActor: "Contagious Interview"
logSources:
  - endpoint
  - github
mitreTechniques:
  - T1566.003
  - T1684.001
  - T1204.002
  - T1059.007
  - T1585.001
sections:
  - research
relatedRules: []
references:
  - title: "MITRE ATT&CK G1052: Contagious Interview"
    url: "https://attack.mitre.org/groups/G1052/"
  - title: "Unit 42: Contagious Interview fake recruiters"
    url: "https://unit42.paloaltonetworks.com/north-korean-threat-actors-lure-tech-job-seekers-as-fake-recruiters/"
  - title: "1Password November 2026 root cause and remediation"
    url: "https://1password.com/blog/security-incident-root-cause-remediation-nov-2026"
---

<div class="callout">
<strong>Backtest Planned</strong>
This entry is a research queue item. It does not contain lab telemetry, malware execution results, Sigma hit rates, or reconstructed interview artifacts.
</div>

## Why this is queued

Contagious Interview is a North Korea-aligned campaign tracked by MITRE ATT&CK as G1052. Public reporting describes fake recruiters who contact developers, run interview-style conversations, and convince the target to download or execute a coding assignment that delivers malware.

1Password's November 2026 incident began with a fraudulent interview and a coding challenge on a personal computer. 1Password has not attributed that incident to Contagious Interview or to any named group. The overlap is tradecraft, not a finding from this repository.

## Public campaign pattern

From MITRE and vendor reporting, the campaign commonly includes:

- Fake recruiter personas on social media or job platforms
- A coding test, take-home repository, or interview application
- User execution of attacker-supplied code
- Follow-on malware families reported under names such as BeaverTail and InvisibleFerret

This queue item does not reproduce those payloads.

## Planned backtest questions

1. Which endpoint events appear when a developer clones an untrusted interview repository in an isolated lab VM?
2. Can process telemetry distinguish a normal take-home assignment from a lure that immediately launches an interpreter or package manager?
3. Which identity or GitHub events appear if the interview path is used only as initial access, before any later token theft?
4. What false positives come from legitimate recruiting exercises, classrooms, and ordinary `git clone` plus `npm` or `python` workflows?

## Out of scope until the lab exists

- No isolated interview tenant or analysis VM has been stood up for this entry.
- No Sigma rules for this campaign are published in `rules/` yet.
- No claim is made that the 1Password November 2026 incident was conducted by Contagious Interview.

When the backtest starts, this writeup should move from `planned` to `draft`, get a `detectionGroup`, and keep any new rules under that group folder at `experimental` until live telemetry is reviewed.
