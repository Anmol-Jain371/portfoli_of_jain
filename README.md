# Anmol Jain P — Portfolio

An explorable orbital collection of AI/ML and full-stack engineering projects. [Live portfolio](https://project-lc0c9.vercel.app/)

The opening follows a sunrise, a satellite scan and panel deployment, then docks the spacecraft in the interactive viewer. Choose **Skip intro**, press Escape, or use **Replay intro** on the homepage. Deep links and reduced-motion visits go directly to the portfolio. The globe uses the October 2015 Suomi NPP VIIRS mosaic from [NASA’s Scientific Visualization Studio](https://science.nasa.gov/svs/blue-marble-2015/), optimized locally as a 2048 × 1024 texture. Its lighting and camera path are artistic.

The renderer and sequence live in `earth-pass.js` and `arrival.js`. Run the local Chrome check with `--opening-art` to rebuild the lightweight Earth plate and social preview.

The VIIRS mosaic has no coverage at the north pole. For the film texture, that area is filled from the [NASA Blue Marble base map credited to Reto Stöckli (NASA/GSFC)](https://svs.gsfc.nasa.gov/2915/), with a blend from 78° N to 73° N. The dated YLD comparisons use their own Sentinel-2 scenes.

![Orbital instrument portfolio](imagery/atlas-cover.jpg)

Drag an instrument or use the arrow keys to turn it. **Orbital map** pulls the camera back to all four stations. Select a station to fly to it, or use the previous and next controls. Fold the solar panels or separate the components of the selected instrument. Project titles open individual case studies, and the work index links directly to all four.

The instrument models are original editorial illustrations. The YLD study contains a separate, attributed comparison of two public Sentinel-2 acquisitions. The other studies include a local privacy-rule example, an illustrated cache trace and an event-driven document pipeline walkthrough.

## Run locally

From the repository root, run `python -m http.server 8000` and visit `http://localhost:8000`. This is a static site with browser ES modules and no dependency installation or build step.

- `index.html`, `atlas.css`, `atlas.js` implement the portfolio and navigation.
- `exhibit.js` contains the WebGL renderer and camera. `instruments.js` constructs the four meshes.
- `resume.html` contains the résumé and source text for each study. For example, `resume.html?study=yld#yld` opens the satellite study.
- `studies.js`, `studies.css`, and `dossier.css` implement study interactions and layout.
- `film.html?film=1` opens the earlier scroll film. Its renderer lives in `script.js` and `orbit.js`.

Touch, narrow-screen, reduced-motion and data-saving visitors see locally rendered WebP views of the instruments. Project switching and case studies work in this mode. Without JavaScript, the archive links lead to the corresponding projects in the résumé.

## Verification

With Python, Pillow, websocket-client and Chrome available, run `python tests/check_atlas.py`. Set `CHROME_BIN` to override the executable path. The script exercises the local site in headless Chrome and captures screenshots in the OS temporary directory. Pass `--url https://project-lc0c9.vercel.app/` to test production. The local-only `--posters` option regenerates the four mobile images and social preview from the renderer.
