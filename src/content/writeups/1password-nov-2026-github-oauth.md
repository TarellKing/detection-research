---
title: "1Password November 2026: from an SSH session to a production release"
date: 2026-12-23
status: draft
summary: "My read of 1Password's technical breakdown: where a defender could have caught it, and starter Linux and macOS rules for SSH, and ideas for GitHub OAuth token abuse."
threatActor: "Unattributed (1Password has not named a group)"
logSources:
  - linux
  - macos
  - github
  - aws
mitreTechniques:
  - T1204.002
  - T1021.004
  - T1552.001
  - T1528
  - T1078.004
  - T1213.003
  - T1677
  - T1072
detectionGroup: 1password-nov-2026
sections:
  - research
  - detections
relatedRules:
  - linux_ssh_listener_opened
  - linux_sshd_inbound_private_ip
  - macos_ssh_listener_opened
  - macos_sshd_inbound_private_ip
references:
  - title: "1Password: Technical analysis of the November 2026 security incident"
    url: "https://1password.com/blog/security-incident-technical-analysis-nov-2026"
  - title: "1Password: Root cause and remediation"
    url: "https://1password.com/blog/security-incident-root-cause-remediation-nov-2026"
  - title: "GitHub: Audit log events for your organization"
    url: "https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/audit-log-events-for-your-organization"
  - title: "GitHub: Streaming the audit log for your enterprise"
    url: "https://docs.github.com/en/enterprise-cloud@latest/admin/monitoring-activity-in-your-enterprise/reviewing-audit-logs-for-your-enterprise/streaming-the-audit-log-for-your-enterprise"
---

<div class="callout">
<strong>Lab Validation Pending</strong>
The facts here come from 1Password's public reports. The analysis is mine. The SSH rules have been checked against sample events, not against live EDR telemetry. The GitHub section is ideas only while I do more research.
</div>

## The short version

A fake recruiter got a 1Password developer to run a coding challenge on a personal computer. The threat actor used an SSH connection to move to the developer's corporate Linux device, stole a GitHub CLI token, and used that token to put unreviewed code into production.

The production release gets the attention. For detection, I think the SSH session and the first hours of token use matter more. By the time the release tag was pushed, defenders had about six minutes left.

## Timeline

All times are UTC and come from 1Password's technical analysis.

| Time | Event |
| --- | --- |
| 14 November | The developer runs the coding challenge on a personal computer. |
| 14 to 17 November | The threat actor moves over SSH to the corporate Linux device and steals the GitHub CLI token. |
| 17 November, 20:35:39 | First use of the stolen token, from `45[.]155[.]39[.]82`. |
| 17 November, 20:43:32 | First repository clones. |
| 19 November, 04:23:14 | An AWS key found in a cloned repository is tested. |
| 19 November, 13:27 to 13:31 | Repository secret names and rulesets are read. |
| 19 November, 13:40:28 | A workflow is overwritten on a new branch and prints encoded secrets to its log. |
| 19 November, 13:40:41 | The tag `release/2026.11.19.dump-git` is pushed. |
| 19 November, 13:46:49 | The malicious build is live in production. |
| 19 November, 14:11 | Responders roll the service back. |

There were about 41 hours between the first use of the token and the release tag. There were 6 minutes and 8 seconds between the tag and production. A detection on the token has time for a person to respond. A detection on the tag needs an automated block behind it.

## The SSH hop is the part I keep coming back to

1Password names two endpoint gaps. Its controls did not stop other devices from opening remote sessions on corporate laptops. The Linux device also did not run the full security tooling stack, but it could still reach company resources.

The report does not say which port was open, where the connection came from, how it authenticated, or what ran in the session. My assumption is that a personal computer reaching a work device is likely to come from the same home network or an overlay VPN. That traffic has a private source address and never crosses the corporate perimeter. If you only alert on SSH from the internet, you would miss it.

That leads to two questions any team can ask today:

1. Which workstations have an SSH server listening on something other than loopback?
2. Which of them accepted a connection from a private address that is not an approved bastion?

For most workstation fleets I would expect both answers to be "none". That makes them good detections, because any match is a policy question even when it is not an attack.

### Two rules to start with

The affected device ran Linux. I wrote each rule for Linux and for macOS, because the same behavior applies to any fleet of developer Macs. All four are in the [detections repository](https://github.com/TarellKing/detections/tree/main/1password-nov-2026).

- **A listener opens.** `linux_ssh_listener_opened` and `macos_ssh_listener_opened` match the commands that turn on SSH, and an sshd process that starts as a server. The macOS rule does not see someone turning on Remote Login in System Settings, so check that state separately.
- **A private address connects.** `linux_sshd_inbound_private_ip` and `macos_sshd_inbound_private_ip` match a workstation accepting SSH from a private, link-local, or carrier-grade NAT address.

There is a catch. The affected device had partial tooling. A rule on an EDR agent does nothing on a host without the agent, so the first detection is an inventory check: which devices reach company resources without reporting telemetry?

## GitHub OAuth token abuse

The stolen token had the `gist`, `read:org`, `read:packages`, `repo`, and `workflow` scopes. 1Password notes that it worked from any network once copied. The developer last used it legitimately on 16 November, and the threat actor first used it on 17 November from different infrastructure.

### Ideas I am still researching

- **One token, many repositories.** Count the private repositories that one token clones in a short window.
- **A token used from a new network.** I think this is the strongest signal in the whole incident. It needs source IP addresses in the audit log and a baseline for each token.
- **Reads of secret names and rulesets.** The threat actor read rulesets to find branches and tags that were not protected. Few people do that across many repositories.

Check your collection first. GitHub does not show Git events in the audit log web interface, and API request events are off until an enterprise owner enables them.

## The release tag

The deployment workflow trusted any tag that matched the release pattern. Write access to the repository was enough to create one, so the review step on `main` never applied.

An alert here is a backstop, because there were only six minutes to work with. The fix is the one 1Password made: an organization rule that lets only release automation create `release/` tags.

## What I would do first

1. Find every workstation with an SSH server listening on a non-loopback address.
2. Find every device that reaches GitHub and does not report to your EDR.
3. Restrict who can create the tags that start a deployment.
4. Turn on GitHub audit log streaming, and confirm that `git.clone` events arrive.
5. Baseline how many private repositories one token clones in an hour.

## Still open

- **GitHub token and release tag rules.** I want to confirm which fields GitHub records before I publish these.
- **AWS key testing.** The threat actor ran `sts:GetCallerIdentity` followed by a run of denied inventory calls. That pattern should work well in CloudTrail, but I have not written it.
- **Workflow secrets on unreviewed branches.** GitHub's `workflows.prepared_workflow_job` event lists the secrets passed to a job. Joining it to the run's branch could show secrets reaching a new branch.
- **Lab runs for the four SSH rules.** Each one stays experimental until it fires on real telemetry.
