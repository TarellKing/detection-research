---
title: "1Password November 2026: stolen GitHub CLI OAuth token to unreviewed release tags"
date: 2026-12-17
status: draft
summary: "Draft research scaffold of 1Password's public November 2026 incident: a stolen GitHub CLI OAuth token, private repository cloning, AWS credential testing, and unreviewed release tags. Lab validation is pending."
threatActor: "Unattributed (1Password has not named a group)"
logSources:
  - github
  - aws
mitreTechniques:
  - T1528
  - T1078.004
  - T1213.003
  - T1552.001
  - T1677
  - T1072
  - T1550.001
  - T1204.002
detectionGroup: 1password-nov-2026
sections:
  - research
  - detections
relatedRules:
  - github_oauth_bulk_repo_clone
  - github_unreviewed_release_tag
references:
  - title: "Technical analysis of the November 2026 security incident"
    url: "https://1password.com/blog/security-incident-technical-analysis-nov-2026"
  - title: "November 2026 security incident: Root cause and remediation"
    url: "https://1password.com/blog/security-incident-root-cause-remediation-nov-2026"
---

<div class="callout">
<strong>Lab Validation Pending</strong>
This draft summarizes 1Password's public reporting only. It does not include lab telemetry, sample events, hit rates, or coverage metrics. Those artifacts will be added only after isolated-tenant testing.
</div>

## Scope

This note is a detection-research scaffold. It follows the public timeline published by 1Password on 17 December 2026. 1Password has not attributed the incident to a named threat group. Tradecraft that resembles fake-interview lures is noted as context, not as attribution.

The research questions for later lab work are:

- Which GitHub audit events actually record private-repository clones authenticated with a GitHub CLI OAuth token?
- Can a burst of distinct private-repository clones be separated from legitimate developer or backup activity?
- Does the collector expose the tag name on `git.push`, which GitHub's published `git.push` field list does not include?
- Which AWS CloudTrail events appear when a recovered access key is tested with identity and inventory calls?

## Public timeline

All times below are taken from 1Password's technical analysis and are UTC.

| Time | Publicly reported event |
| --- | --- |
| Early November 2026 | A person posing as a recruiter contacted a 1Password developer about a backend role. |
| 14 November | The developer ran a "live coding challenge" on a personal computer. 1Password reports that the download included the threat actor's malicious code. |
| 14–17 November | 1Password reports that the threat actor used an established SSH connection to reach the developer's corporate Linux device and steal a GitHub CLI OAuth token. |
| 17 November, 20:35:39 | First reported use of the stolen token from `45[.]155[.]39[.]82`. |
| 17 November, 20:42–20:43 | Repositories listed, then the first clones. 1Password reports the first clones completed in less than nine minutes from initial token use. |
| 19 November, 04:23:14 | An AWS access key found in a stolen repository was tested. 1Password reports the key could list object names in one non-production bucket and was otherwise denied. |
| 19 November, 09:55:40 | A second round of repository clones. |
| 19 November, 12:31–13:31 | REST reconnaissance, including repository secret names and rulesets. |
| 19 November, 13:40:28 | A workflow was overwritten on a new branch and run in a way that exposed encoded secrets in job logs. |
| 19 November, 13:40:41 | A tag matching the release pattern, release/2026.11.19.dump-git, was pushed. |
| 19 November, 13:46:49 | 1Password reports the malicious version was live in production. |
| 19 November, 14:11 | The service was rolled back 24 minutes after going live. |

1Password states that encrypted vault data was not accessed or downloaded. Account records from a subset of users in the U.S. environment were downloaded. This writeup does not expand on customer-data fields beyond that public statement.

## Stolen GitHub CLI OAuth token

1Password reports that the stolen credential was a GitHub CLI OAuth token with `gist`, `read:org`, `read:packages`, `repo`, and `workflow` scopes. The company also reports that the token could be used from any network once copied, without the original device.

Publicly reported early API activity used descriptive user agents, including `credential-audit/1.0` and `repo-inventory/1.0`, against endpoints such as:

- `GET /user`
- `GET /user/orgs`
- `GET /user/repos?affiliation=owner,collaborator,organization_member`
- `GET /organizations/{org_id}/repos?type=private`

Those user agents are hunt context. They are not treated here as durable detection logic.

## Bulk repository enumeration and cloning

After listing repositories, the threat actor cloned private source. 1Password reports a first clone window on 17 November and a second clone window on 19 November.

GitHub documents `git.clone` as a Git audit event: a repository was cloned. The published fields include `action`, `actor`, `repo`, `repository_public`, `programmatic_access_type`, `hashed_token`, `token_scopes`, and `user_agent`. Git events are not shown in the audit-log web interface and have shorter retention than other audit events.

The starter rule [GitHub Private Repository Clone via OAuth Token](https://github.com/TarellKing/detections/tree/main/1password-nov-2026) matches a single private clone or archive download authenticated with an OAuth token. Bulk collection still needs distinct-repository or volume correlation. That correlation is not claimed here.

<div class="callout">
<strong>Lab Validation Pending</strong>
No clone events have been generated in an isolated GitHub tenant for this repository. Field names, token-type values, and noise from legitimate `gh` usage remain unverified.
</div>

## AWS credential testing

On 19 November, 1Password reports that the threat actor tested an AWS access key that had been hard-coded in a stolen repository. The key did not belong to the compromised developer. Publicly listed API results included a successful `sts:GetCallerIdentity` and a successful `s3:ListObjects` against one bucket, with other inventory and IAM calls denied.

A second AWS access key recovered later from workflow logs was also tested. 1Password reports `sts:AssumeRole` with session name `read-only-inventory` succeeded, while other listed actions were denied.

This repository does not yet include an AWS Sigma rule for that testing pattern. Any future rule should be written against CloudTrail field names observed in the lab, not against reconstructed sample events.

<div class="callout">
<strong>Lab Validation Pending</strong>
No AWS keys have been created or tested for this research. CloudTrail event shapes for the publicly listed API calls still need to be collected in an isolated account.
</div>

## Unreviewed release tags

1Password reports that deployment workflows trusted tags matching a release pattern. Organization rulesets required review before merge to protected branches, but tag protection did not prevent the threat actor from creating `release/2026.11.19.dump-git` on an unreviewed commit. The pipeline built and deployed that tag.

The starter rule [GitHub Release Tag Creation Outside Approved Review Path](https://github.com/TarellKing/detections/tree/main/1password-nov-2026) looks for `git.push` events whose `ref` matches a `release/` tag pattern. GitHub's published `git.push` field list does not include `ref`. If the collector does not enrich the pushed ref, this rule will not fire and a different telemetry source is required.

<div class="callout">
<strong>Lab Validation Pending</strong>
Release-tag creation has not been reproduced in an isolated tenant. The rule remains experimental until the available fields are confirmed.
</div>

## Related public control gaps

1Password's root-cause report names three gaps that matter for detection design:

- Inbound remote access to the corporate Linux device was possible, and that device did not run the full security tooling stack.
- The GitHub CLI token worked after it was copied off the original device.
- Release tags could be created without the review path that protected merges to `main`.

These are control findings from the public report. They are not lab results from this repository.

## Next lab work

1. Enable GitHub audit-log streaming, including Git events, in an isolated organization.
2. Clone private repositories with a GitHub CLI OAuth token and record the raw events.
3. Push a `release/` tag and record whether `ref` or an equivalent field is present.
4. In an isolated AWS account, run the publicly listed identity and inventory calls and retain CloudTrail.
5. Update the starter Sigma rules only after those observations, including false positives from legitimate developer clones and approved release automation.
