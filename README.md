# ANMOL JAIN P — Portfolio

A cinematic single-page portfolio for **Anmol Jain P**, an AI/ML and fullstack developer from Bengaluru, India.

The page is a scroll-driven space journey. As you scroll, a small astronaut travels through a starfield and meets chapters about skills, projects, and contact details. A separate résumé page (`resume.html`) holds the full dossier in a clean, printable layout.

![ANMOL JAIN P portfolio preview](og.jpg)

**Live site:** [project-lc0c9.vercel.app](https://project-lc0c9.vercel.app)

---

## Table of contents

- [Features](#features)
- [Site tour](#site-tour)
- [Featured projects](#featured-projects)
- [Résumé page](#résumé-page)
- [Tech stack](#tech-stack)
- [File structure](#file-structure)
- [Run locally](#run-locally)
- [Controls and keyboard shortcuts](#controls-and-keyboard-shortcuts)
- [Editing the site](#editing-the-site)
- [Accessibility and performance](#accessibility-and-performance)
- [Deployment](#deployment)
- [Notes](#notes)
- [Contact](#contact)

---

## Features

- **Scroll-driven film:** the whole page follows one scroll timeline (`t` from `0` to `1`) that drives the canvas scene, camera feel, typography, HUD, and chapter rail together.
- **Hand-drawn astronaut in SVG:** the astronaut floats, tilts, and moves limbs as the story moves forward. Its visor has a moving glint.
- **Canvas space scene:** layered stars, nebulae, planets, a black hole with lensing arcs, shooting stars, wormhole sphere, tesseract tunnel, and an event-horizon flash. Rendered with vanilla Canvas 2D and a soft bloom pass.
- **Kinetic typography:** chapter headings rise word by word out of a mask, captions push in slowly, and the closing name lights up letter by letter.
- **One-click film:** the intro screen has a **Play the film** button that auto-scrolls the full journey in about 96 seconds. You can take over at any time with a scroll, click, or key.
- **Ten chapter stops:** the right-hand rail lets you jump to Drift, Thrust, Anomaly, Transit, Mind, Galaxy, Gravity, Archive, Horizon, and After.
- **Skills orbit:** skill chips circle the astronaut's helmet in two counter-rotating rings with a gentle float.
- **Project cards:** each project card is pulled out of the singularity with a 3D entrance, reacts to the pointer, and has a soft sheen sweep.
- **Sound design (optional):** ambient audio is generated in the browser with the Web Audio API. It is off by default and starts only when you press Sound.
- **Résumé page:** a separate, print-friendly page with experience, project case studies, skills, education, and publication details.
- **Direct PDF download:** a print-ready résumé PDF (`AnmolJain-P-Resume.pdf`) is linked from both pages.
- **Responsive and accessible:** layouts are checked at desktop width (1440 px) and phone width (390 px). Animations respect `prefers-reduced-motion`.

---

## Site tour

The main page is divided into ten chapters. The small HUD at the top shows the current phase, time, speed, distance, and gravity.

| # | Rail label | Chapter | What happens |
|---|---|---|---|
| 01 | Drift | Opening | Mission log title, astronaut intro, "scroll to launch" cue |
| 02 | Thrust | Accelerating | Copy appears while particles streak past |
| 03 | Anomaly | Wormhole | The astronaut spots a wormhole |
| 04 | Transit | Spacetime folding | The wormhole pulls the scene into a tunnel |
| 05 | Mind | Helmet sync | Skill chips orbit the astronaut's helmet |
| 06 | Galaxy | Exit vector | A galaxy that is not ours drifts across the sky |
| 07 | Gravity | Black hole | An event horizon, lensed arcs, and falling particles |
| 08 | Archive | Orbit log | Four project cards appear one by one |
| 09 | Horizon | Event horizon | Identity and contact data appear around the black hole |
| 10 | After | Signal restored | Closing card with résumé download, GitHub, LinkedIn, email, and replay |

At the end of the page you will find:

- **Download résumé** — downloads `AnmolJain-P-Resume.pdf`
- **GitHub** — [github.com/Anmol-Jain371](https://github.com/Anmol-Jain371)
- **LinkedIn** — [linkedin.com/in/anmol-jain08](https://linkedin.com/in/anmol-jain08)
- **Read the full dossier** — opens `resume.html`
- **Email** — anmoljain277353@gmail.com
- **Replay the film** — scrolls back to the start and plays again

---

## Featured projects

Each project card on the home page links to a matching case study on `resume.html`.

| Project | Card anchor | Focus | Highlights |
|---|---|---|---|
| **Spotting YLD from Space** | `resume.html#yld` | Satellite ML | ISRO / NRSC satellite pipeline over Sringeri and Sulya, mapping 37,400+ hectares of arecanut with 10 m Sentinel-2 and radar imagery; red-edge indices with Random Forest, SVM, and AdaBoost reach R² 0.783 |
| **SentinelX** | `resume.html#sentinelx` | Security | Real-time browser DLP extension that catches exposed API keys and credentials; 98% recall, 90.7% precision, 94.2% F1 on the benchmark |
| **VisionGuard** | `resume.html#visionguard` | Computer vision | Generative-AI anomaly and hallucination detector using YOLOv8, MediaPipe landmarks, and MobileNetV3; 95% validation accuracy; MD5 cache cuts repeat scans from 1.5 s to under 5 ms |
| **Portfolio Analyzer** | `resume.html#analyzer` | Cloud | Serverless candidate-screening pipeline on AWS Lambda, SQS, spaCy, and Amazon Bedrock; 85% lower processing latency and 75% less manual screening effort |

---

## Résumé page

`resume.html` is a self-contained page (its CSS is inside the HTML file). It has:

- A short summary and contact row
- Buttons to download the PDF, open GitHub, and open LinkedIn
- **Experience** — Machine Learning Intern at Prinston Smart Engineers, Bengaluru
- **Projects** — the four case studies listed above, with stable anchors for deep links
- **Skills** — languages, frameworks and libraries, cloud and DevOps, databases, ML and deep learning
- **Education** — MCA at RV College of Engineering; BCA at Global Institute of Management Science
- **Publication** — MRICS-1 conference presentation
- A footer link back to the main page

---

## Tech stack

- **HTML5** — semantic structure and static content
- **CSS3** — custom properties, gradients, 3D transforms, keyframe animations, media queries
- **Vanilla JavaScript (ES5-style, no framework)** — scroll timeline, canvas renderer, DOM animation, audio, rail navigation
- **Canvas 2D** — all drawn space scenes and particle effects
- **Web Audio API** — procedural ambient sound and cue sounds
- **Google Fonts** — Jost, Space Grotesk, Instrument Serif, and JetBrains Mono
- **Vercel** — static hosting

There is **no build step** and **no runtime dependency to install**. The browser loads the files directly.

---

## File structure

```
portfolio-site/
├── index.html                 # Main cinematic portfolio page
├── resume.html                # Full résumé / dossier page (styles inline)
├── resume                     # Extensionless copy of resume.html kept for compatibility
├── style.css                  # All styles and animations for index.html
├── script.js                  # Canvas scene, scroll timeline, DOM animation, audio, controls
├── favicon.svg                # Site icon
├── og.jpg                     # Social sharing preview image
├── AnmolJain-P-Resume.pdf     # Downloadable résumé PDF (107,094 bytes)
├── README.md                  # This file
└── .gitignore                 # Ignores local Vercel link folder
```

Notes:

- `.vercel/` may exist locally after linking the folder to Vercel. It is ignored by git and is not part of the source.
- All site links use `resume.html`, not `resume`.

---

## Run locally

The site is pure static files. Any static web server works.

**Option 1 — Python (recommended):**

```bash
cd portfolio-site
python -m http.server 8137 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8137>.

**Option 2 — Node:**

```bash
npx serve portfolio-site
```

**Option 3:** open `index.html` directly in a browser. Most features work, but a local server is better because some browsers limit font or audio behavior on `file://` URLs.

No install command is needed. Fonts load from Google Fonts, so the page needs an internet connection for the intended typography.

---

## Controls and keyboard shortcuts

| Action | Control |
|---|---|
| Move through chapters | Scroll, or click/tap a dot on the right rail |
| Start the auto-playing film | **Play the film** on the intro screen, or **Space** |
| Stop the film | Scroll, tap, press a key, or click a rail dot |
| Previous / next chapter | **Left arrow** / **Right arrow** |
| Toggle ambient sound | **M**, or the **Sound** button |
| Toggle fullscreen | **Full** button |
| Replay the film from the end card | **Replay the film** button |
| Open a case study | **Read the case study** on any project card |

On phones, the rail labels collapse into dots with larger 25 × 23 px tap areas while keeping the same slim look.

---

## Editing the site

- **Text, links, project cards, and contact details:** edit `index.html`. Each section is tagged with `data-range="start,end"`; those ranges control when the section appears along the scroll timeline.
- **Colors, typography, spacing, rail, cards, and hover effects:** edit `style.css`. The design tokens are at the top in `:root` (`--cyan`, `--amber`, `--violet`, fonts, and so on).
- **Scroll story, canvas drawing, particles, chapter rail, audio, and keyboard controls:** edit `script.js`. The `frame()` loop and `drawScene()` function are the main drawing path. The `overlays` system shows and hides sections from the `data-range` values.
- **Résumé content and its styles:** edit `resume.html`. Keep the `id` values (`yld`, `sentinelx`, `visionguard`, `analyzer`) if project links should keep working.
- **Résumé PDF:** replace `AnmolJain-P-Resume.pdf` with a new file of the same name, or update the links in `index.html` and `resume.html`.
- **Chapter jump targets:** the rail buttons in `index.html` use `data-go` values (`0.000` to `0.990`). Change a value to move a chapter stop.

After editing, reload the local server page. If a browser holds an old file, do a hard refresh.

---

## Accessibility and performance

- **Reduced motion:** with `prefers-reduced-motion: reduce`, the intro, glitch text, rail pulse, hover transforms, shooting-star emphasis, and résumé entrance animations are turned off or simplified. The page jumps between scenes instead of easing through them.
- **Keyboard:** Arrow keys move between chapters, Space starts or stops the film, and M toggles audio. All interactive controls are real links or buttons.
- **Print:** `resume.html` has a print stylesheet that removes animation, dark backgrounds, and action buttons so the page prints cleanly.
- **Performance:** the canvas caps device pixel ratio at 2, uses a lower-resolution bloom buffer, and pauses heavy work when sections are not visible. No external JavaScript libraries are loaded.
- **Mobile:** tested at 390 px wide with no horizontal overflow. The rail dots have 25 × 23 px hit areas and the contact panel does not overlap the fixed Sound/Full controls.

---

## Deployment

The site is deployed as a static project on Vercel.

**Manual upload:** drag the `portfolio-site` folder into Vercel Drop, or import this GitHub repository from the Vercel dashboard.

**CLI deploy from this folder:**

```bash
vercel link --project project-jaindude
vercel deploy --prod --yes
```

- Live URL: <https://project-lc0c9.vercel.app>
- Output directory: `.` (the project root)
- Framework preset: Other / no build step
- No environment variables are needed

If you connect this GitHub repository to Vercel, every push to `main` can deploy automatically. Without that connection, run `vercel deploy --prod --yes` after changes.

---

## Notes

- `resume.html` is the page linked from the site. `resume` is an extensionless duplicate kept so older links to `/resume` still return the same document.
- Fonts are loaded from Google Fonts. Without internet, the page falls back to system fonts.
- Sound is generated live and starts only after a click or tap, as browsers require.
- The downloadable résumé PDF is a static file; regenerate it separately if the résumé content changes.
- This repository is the front-end only. There is no backend or database.

---

## Contact

**Anmol Jain P** — AI/ML & Fullstack Developer, Bengaluru, India

- Email: [anmoljain277353@gmail.com](mailto:anmoljain277353@gmail.com)
- GitHub: [github.com/Anmol-Jain371](https://github.com/Anmol-Jain371)
- LinkedIn: [linkedin.com/in/anmol-jain08](https://linkedin.com/in/anmol-jain08)

Written, designed, and built by Anmol Jain P.
