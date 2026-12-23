# detection-research

Detection engineering research, live-telemetry attack writeups, and open-source Sigma rules by Tarell King.

Live site: [https://tarellking.github.io/detection-research/](https://tarellking.github.io/detection-research/)

## Add a writeup

1. Copy `templates/writeup-template.md` to `src/content/writeups/<slug>.md`.
2. Fill in the frontmatter: `title`, `date`, `status` (`published`, `draft`, or `planned`), `summary`, `threatActor` (optional), `logSources`, `mitreTechniques`, `detectionGroup`, `sections` (`research`, `detections`, `ai`, `about`), `relatedRules`, and `references`.
3. Set `detectionGroup` to the folder name in [TarellKing/detections](https://github.com/TarellKing/detections). The writeup will link to `https://github.com/TarellKing/detections` and `https://github.com/TarellKing/detections/tree/main/<detectionGroup>`.
4. Keep unvalidated work marked `draft` or `planned`. Do not add fabricated telemetry or metrics.
5. To keep a writeup off the public site, set `hidden: true`. The production build leaves it out of the pages, lists, and search. `npm run dev` still shows it. The file is still public in this repository.
6. Commit and push to `main`.

## Add a Sigma rule

1. Copy `templates/sigma-rule-template.yml` to `rules/<detection-group>/<rule_name>.yml`.
2. Use the same detection group name as the writeup `detectionGroup`, for example `rules/1password-nov-2026/`.
3. Keep new research rules at `status: experimental` until they have been validated against live lab telemetry.
4. Commit and push to `main`. Keep a copy of the rules in this repo for now. The site links detections to [TarellKing/detections](https://github.com/TarellKing/detections), with one folder per detection group.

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
