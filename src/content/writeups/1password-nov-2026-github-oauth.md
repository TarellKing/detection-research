---
title: "1Password November 2026: from an SSH session to a production release"
date: 2026-12-23
status: draft
summary: "My read of 1Password's technical breakdown: where a defender could have caught it, and starter detections for SSH listeners, local SSH connections, and GitHub OAuth token abuse."
threatActor: "Unattributed (1Password has not named a group)"
logSources:
  - linux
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
  - linux_sshd_listener_started
  - linux_sshd_service_enabled
  - linux_sshd_inbound_private_ip
  - linux_gh_cli_token_read
  - github_oauth_bulk_repo_clone
  - github_oauth_bulk_repo_clone_correlation
  - github_token_recon_user_agents
  - github_unreviewed_release_tag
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
The facts here come from 1Password's public reports. The analysis is mine. The rules have been checked against sample events, not against live EDR or GitHub telemetry.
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

### Detection ideas for SSH

- **A listener opens.** `linux_sshd_listener_started` matches the line that sshd logs when it starts listening. `linux_sshd_service_enabled` matches the process activity when someone enables or starts the service. The second rule also covers `ssh.socket`, where systemd holds the port and sshd may never log a listener.
- **A local address connects.** `linux_sshd_inbound_private_ip` matches sshd accepting a connection from a private, link-local, or carrier-grade NAT address. It keys on the sshd process, so moving SSH off port 22 does not avoid it.
- **A session is followed by a token read.** `linux_gh_cli_token_read` matches `gh auth token` and commands that name the GitHub CLI `hosts.yml` file. On its own it is noisy. Within an hour of an inbound SSH session on the same host, I would page on it.

These are behavior rules, so they are written in Sigma for EDR and SIEM queries. YARA reads files and memory, and it cannot see a connection. I did add one YARA rule for a related file problem. The GitHub CLI falls back to a plain text file when it finds no credential store, and `gh_cli_plaintext_oauth_token.yar` finds those files so you can fix them first.

There is a catch. The affected device had partial tooling. A rule on an EDR agent does nothing on a host without the agent, so the first detection is an inventory check: which devices reach company resources without reporting telemetry?

## GitHub OAuth token abuse

The stolen token had the `gist`, `read:org`, `read:packages`, `repo`, and `workflow` scopes. 1Password notes that it worked from any network once copied. The developer last used it legitimately on 16 November, and the threat actor first used it on 17 November from different infrastructure.

### Detection ideas for the token

- **One token, many repositories.** `github_oauth_bulk_repo_clone_correlation` alerts when one token reaches 10 different private repositories in an hour. 1Password does not say how many were cloned, so 10 is a starting guess to baseline.
- **Known user agents.** `github_token_recon_user_agents` looks for published strings such as `credential-audit/1.0` and `repo-inventory/1.0`. Run it over your history once. Do not rely on it, because changing a user agent costs an attacker nothing.
- **A token used from a new network.** I think this is the strongest signal in the whole incident. It needs source IP addresses in your audit log and a baseline for each `hashed_token`. I have not written this rule yet.
- **Reads of secret names and rulesets.** The threat actor read rulesets to find branches and tags that were not protected. Few people read rulesets across many repositories. Whether those API calls reach the audit stream needs testing, because GitHub streams only some endpoints.

Check your collection before you write any of these. GitHub does not show Git events in the audit log web interface, and API request events are off until an enterprise owner enables them.

## The release tag

The deployment workflow trusted any tag that matched the release pattern. Write access to the repository was enough to create one, so the review step on `main` never applied.

My first version of this rule looked for the tag name on `git.push` events. GitHub's field list for `git.push` has no tag name, so that rule would have stayed silent forever. The new version of `github_unreviewed_release_tag` uses `workflows.created_workflow_run`, which documents `head_branch` and `event`. I still need to confirm that `head_branch` holds the tag name when a tag push starts the run.

With six minutes to work with, this alert is a backstop. The fix is the one 1Password made: an organization rule that lets only release automation create `release/` tags.

## What I would do first

1. Find every workstation with an SSH server listening on a non-loopback address.
2. Find every device that reaches GitHub and does not report to your EDR.
3. Restrict who can create the tags that start a deployment.
4. Turn on GitHub audit log streaming, and confirm that `git.clone` events arrive.
5. Baseline how many private repositories one token clones in an hour.

## Still open

- **New network for a known token.** Needs source IP data and a baseline.
- **AWS key testing.** The threat actor ran `sts:GetCallerIdentity` followed by a run of denied inventory calls. That pattern should work well in CloudTrail, but I have not written it.
- **Workflow secrets on unreviewed branches.** GitHub's `workflows.prepared_workflow_job` event lists the secrets passed to a job. Joining it to the run's branch could show secrets reaching a new branch.
- **Lab runs for every rule in this group.** Each one stays experimental until it fires on real telemetry.
