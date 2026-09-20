# Lamar Haye, portfolio

A developer portfolio at cslamar12.github.io. Static HTML, CSS and JavaScript,
no framework, no build step for the page itself. Hosted on GitHub Pages from
this repository.

## The one file that matters

`projects.json` is the source of truth. The grid, the detail panels, the skills
section and the CV are all generated from it. To add or change a project, edit
that file, then rebuild the CV:

```bash
python3 build/build.py     # regenerates Lamar-Haye-CV.pdf, img/og-cover.png, the icons
```

Each project has: a tagline, a category (mobile, web, backend, desktop,
language), a stack list, two summary paragraphs, three to six engineering
bullets, a scale line, links, screenshots, and a `topology` (nodes and edges)
that the page draws as an architecture diagram when there is no screenshot.

The skills section counts how many projects use each technology. It is not
edited by hand.

## Files

```
index.html      the page
styles.css      all styles; dark by default, full light palette
app.js          contour map, project explorer, skills, theme
projects.json   every project
img/            screenshots (optimised) and the social card
build/build.py  generates the CV, social card and icons with headless Chrome
Lamar-Haye-CV.pdf   generated; do not edit by hand
```

## Deploying

Push to `main`. GitHub Pages serves the root. Cache-bust `styles.css?v=` and
`app.js?v=` in `index.html` when either changes.

## Things to keep true

- No em dashes anywhere.
- Every claim about a project comes from reading its code. If a project changes,
  re-read it before changing its entry.
- Private repositories say so; nothing links to a 404.
