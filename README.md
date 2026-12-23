# detection-research

Detection engineering research, live-telemetry attack writeups, and open-source Sigma rules by Tarell King.

Live site: [https://tarellking.github.io/detection-research/](https://tarellking.github.io/detection-research/)

## Add a writeup

1. Copy `templates/writeup-template.md` to `src/content/writeups/<slug>.md`.
2. Fill in the frontmatter: `title`, `date`, `status` (`published`, `draft`, or `planned`), `summary`, `threatActor`, `logSources`, `mitreTechniques`, `relatedRules`, and `references`.
3. Keep unvalidated work marked `draft` or `planned`. Do not add fabricated telemetry or metrics.
4. Commit and push to `main`.

## Add a Sigma rule

1. Copy `templates/sigma-rule-template.yml` to `rules/<category>/<rule_name>.yml`.
2. Use a category folder such as `github`, `okta`, `aws`, or `endpoint`.
3. Keep new research rules at `status: experimental` until they have been validated against live lab telemetry.
4. Commit and push to `main`. The site parses every `rules/**/*.yml` and `rules/**/*.yaml` file at build time and publishes `/detections` plus `/detections/<slug>`.

## Local development

```bash
npm ci
npm run dev
```

The dev server and production build both use the GitHub Pages base path `/detection-research`.

```bash
npm run build
npm run preview
```

Then open `http://127.0.0.1:4321/detection-research/`.

## Deploy

Pushes to `main` run `.github/workflows/deploy.yml`, which builds the Astro site and publishes it to GitHub Pages. You can also start the workflow manually with **workflow_dispatch**.

In the repository settings, set **Pages → Source** to **GitHub Actions**.
