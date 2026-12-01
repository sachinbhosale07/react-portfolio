# Sachin Bhosale — Portfolio

Personal portfolio built with React and Tailwind CSS, with a custom interactive
WebGL portrait and a layout adapted from the supplied Living Portrait reference.

Live site: https://sachinbhosale07.github.io/

The primary source repository is now
[sachinbhosale07.github.io](https://github.com/sachinbhosale07/sachinbhosale07.github.io).
Make future portfolio changes there. This repository retains the original history
and keeps the previous `/react-portfolio/` address forwarding to the new site.

## Development

```bash
npm ci
npm start       # dev server at http://localhost:3000
npm test -- --watchAll=false --runInBand
npm run check:assets
npm run build   # production build in ./build
```

## Deployment

Every push to `main` builds the app and deploys it to GitHub Pages via
`.github/workflows/deploy.yml`. The workflow replaces the entry page with a
redirect after building; shared files such as the resume stay available.
The redirect preserves query strings and section anchors. In the repository settings, set
**Pages → Build and deployment → Source** to **GitHub Actions**.

Pull requests and `redesign/**` branches run asset validation, behavior tests,
and the production build. Relative asset URLs preserve the project subpath.

## Updating content

- Profile, jobs, work sites, projects and skills: `src/data/portfolio.js`
- New page layout and section copy: `src/components/Portfolio.jsx`
- Visual tokens and responsive layout: `src/index.css`
- Screenshots: `src/asset/work/` (company sites) and `src/asset/projects/`
- Resume: edit `resume/resume.html`, then run `node resume/build-pdf.js` to
  regenerate `public/Sachin-Bhosale-Resume.pdf`

## Portrait and motion

The portrait uses 59 whole-face WebP states, including sixteen gaze directions.
`src/portrait/manifest.json` is the asset inventory. `states.js` defines facial
hit regions and action sequences; `mesh.js` implements bounded deformation;
`engine.js` handles loading, animation, pointer capture and resource cleanup.

Move the pointer to wake the portrait and follow its gaze. Tap facial regions
for reactions, tap the headwrap to change its accent, or drag gently to stretch.
When focused, Enter changes color, Space plays an expression and Escape resets.
Idle expressions run after 30–45 seconds without input. Contact links trigger
a friendly reaction. Touch scroll gestures are preserved.

The Motion toggle persists locally. Device reduced-motion preference takes
priority. WebGL failure shows the static portrait; rendering pauses when the
portrait is offscreen or the document is hidden. Text and navigation do not
depend on the animation engine.

## Generated media

`public/portrait/*.webp` and `public/art/*.webp` are the production media.
Whole portrait frames were generated with built-in Imagegen from the user's
existing photo. Prompt records are in `asset-sources/`. Independently generated
frames can vary slightly; alpha-bound registration reduces crop and size jumps.

Full-resolution PNG masters are retained locally under `asset-sources/masters/`
and excluded from Git and the public build. They are not needed to build or
deploy the site. With masters present, `npm run prepare:assets` normalizes the
portrait canvas and produces compressed WebP siblings. `npm run build:brand`
rebuilds the initials icons and 1200×630 social preview from the prepared master.

## Contact

The form retains the existing Getform endpoint. It prevents duplicate pending
submissions, reports success only after a successful response, preserves drafts
on errors and provides direct email as a fallback. Automated tests mock requests
and never send a real message. Verify actual endpoint delivery separately.
