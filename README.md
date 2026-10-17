<div align="center" id="top">
  <img src="./docs/images/Einstein.png" width="350" height="160" alt="Albert Einstein">

  <h1>Einstein Tribute Page</h1>

  <p><strong>The life of Albert Einstein, told inside an interactive 3D universe you can explore.</strong></p>

  <p>
    <a href="https://einstein-tribute-page.onrender.com"><img src="https://img.shields.io/badge/Live_Demo-einstein--tribute--page-8B5CF6?style=for-the-badge&logo=render&logoColor=white" alt="Live demo"></a>
    <a href="https://www.behance.net/gallery/236041993/Einstein-Tribute-Landing-Page"><img src="https://img.shields.io/badge/Design-Behance-1769FF?style=for-the-badge&logo=behance&logoColor=white" alt="Design on Behance"></a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19">
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
    <img src="https://img.shields.io/badge/three.js-000000?style=flat-square&logo=threedotjs&logoColor=white" alt="three.js">
    <img src="https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
    <img src="https://img.shields.io/badge/Vite_7-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite">
    <img src="https://img.shields.io/badge/PWA-5A0FC8?style=flat-square&logo=pwa&logoColor=white" alt="PWA">
  </p>

  <p><em>"Life is like riding a bicycle. To keep your balance you must keep moving."</em></p>
</div>

## Table of Contents

- [:bulb: Overview](#bulb-overview)
- [:star2: Highlights](#star2-highlights)
- [:sparkles: UI Preview](#sparkles-ui-preview)
- [:computer: Tech Stack](#computer-tech-stack)
- [:rocket: Getting Started](#rocket-getting-started)
- [:gear: CI / CD](#gear-ci--cd)
- [:handshake: Contributing](#handshake-contributing)
- [:lock: License & Authorship](#lock-license--authorship)
- [:musical_note: Music](#musical_note-music)

## :bulb: Overview

**Einstein Tribute Page** is a landing page about Albert Einstein (1879–1955): his biography, an animated timeline of his life (with the source of every photo), six of his theories with their equations, sources and experimental confirmations, documentaries and his legacy.

The page sits inside a 3D universe. Visitors can look around the sky, click a black hole or a galaxy to zoom into it, or switch to the universe view to explore it without the page in front.

It is a front-end project (no backend), available in six languages and installable as an app.

## :star2: Highlights

|     | Feature                   | Details                                                                                                                      |
| --- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 🕳️  | **Black holes**           | Sgr A\*, M87\*, TON 618 and Cygnus X-1, raytraced with gravitational lensing, accretion disks and jets                       |
| 🌌  | **Explorable galaxies**   | The Milky Way, Andromeda, Whirlpool, Sombrero, Pinwheel, Centaurus A and dozens of spiral, elliptical and irregular galaxies |
| ☁️  | **Nebulae**               | Emission, reflection, supernova remnant and planetary nebulae across the sky                                                 |
| 📜  | **Theories**              | Six exhibits: equation, symbols, publication and confirmation dates, and two sources each                                    |
| 🔭  | **Universe view**         | Hides the page to explore the sky, with zoom buttons, mouse wheel, double click or pinch                                     |
| 🎧  | **Sound**                 | Cosmic dust ambience, music in the universe view and near black holes, sound effects, mute and volume control                |
| 🎮  | **Graphics settings**     | Game-like presets (auto, high, balanced, low) and options for resolution, detail, effects, animations, glass and fps         |
| ✨  | **Scroll animations**     | Star tunnel, content reveals, a comet along the timeline and gravitational waves across the sky                              |
| 🌍  | **Six languages**         | English, Português, Español, Français, Deutsch and Italiano, each with its own URL                                           |
| 📲  | **Installable app (PWA)** | Can be installed on phones and computers; without a connection, a branded offline page opens and reconnects by itself        |

## :sparkles: UI Preview

<div align="center">
  <a href="https://einstein-tribute-page.onrender.com" target="_blank" rel="noopener noreferrer">
    <img src="./docs/images/ui/UI-Screenshot.png" alt="Einstein Tribute Page screenshot" width="800" />
  </a>
  <p><sub>Click the image to open the website · Design on <a href="https://www.behance.net/gallery/236041993/Einstein-Tribute-Landing-Page">Behance</a></sub></p>
</div>

## :computer: Tech Stack

| Area               | Technologies                                                                                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Core**           | [React 19](https://react.dev/) · [TypeScript](https://www.typescriptlang.org/) · [Vite 7](https://vite.dev/)                                                           |
| **3D & audio**     | [three.js](https://threejs.org/) (GLSL shaders) · [Web Audio API](https://developer.mozilla.org/docs/Web/API/Web_Audio_API)                                            |
| **UI & motion**    | [Tailwind CSS 4](https://tailwindcss.com/) · [Motion](https://motion.dev/) · [Lucide](https://lucide.dev/) · [React Icons](https://react-icons.github.io/react-icons/) |
| **Routing & i18n** | [React Router 7](https://reactrouter.com/) · [i18next](https://www.i18next.com/) / [react-i18next](https://react.i18next.com/)                                         |
| **PWA**            | [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) (Workbox)                                                                                                         |
| **Quality**        | [Vitest](https://vitest.dev/) · [Testing Library](https://testing-library.com/) · ESLint · Prettier · Stylelint · HTML-Validate · markdownlint · yamllint              |
| **Deploy**         | [GitHub Actions](https://github.com/features/actions) · [Render](https://render.com/)                                                                                  |

<p align="right"><a href="#top">⬆ Back to top</a></p>

## :rocket: Getting Started

**Requirements:** [Node.js](https://nodejs.org/) 24 (version in `.nvmrc`) and [Git](https://git-scm.com/).

```bash
git clone https://github.com/pedromst2000/Einstein-Tribute-Page.git
cd Einstein-Tribute-Page
nvm use        # optional; on Windows: nvm use $(type .nvmrc)
npm install
npm run dev    # http://localhost:5173
```

| Command                | Description                         |
| ---------------------- | ----------------------------------- |
| `npm run dev`          | Development server                  |
| `npm run build`        | Type check and production build     |
| `npm run preview`      | Serve the production build locally  |
| `npm test`             | Run the tests                       |
| `npm run lint:all`     | Run every linter                    |
| `npm run lint:fix:all` | Fix lint issues and format the code |

## :gear: CI / CD

```text
pull request   ──► CI (only checks the changed files)
push to master ──► CI (lint, tests, build) ──► Render deploys ──► production
```

- **CI** (`.github/workflows/ci.yml`): formatting, linters, tests and build.
- **Deploy**: Render deploys each push to `master` automatically, only after the CI passes.
- **Hosting** (`render.yaml`): static site with security headers.

## :handshake: Contributing

Only collaborators invited by the author can work on the original repository (branches and Pull Requests).
Anyone can still help by [reporting a bug](https://github.com/pedromst2000/Einstein-Tribute-Page/issues/new?labels=bug&template=bug_report.md) or
[suggesting a feature](https://github.com/pedromst2000/Einstein-Tribute-Page/issues/new?labels=enhancement&template=feature_request.md).

Invited collaborators:

1. Create a branch: `git checkout -b <type>/<description>`
2. Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, …)
3. Check that `npm run lint:all`, `npm test` and `npm run build` pass
4. Open a Pull Request (with screenshots for visual changes)

By contributing, you agree that your contribution is shared under the project [license](LICENSE).

## :lock: License & Authorship

© 2026 [Pedro Teixeira](https://github.com/pedromst2000). The official website is **<https://einstein-tribute-page.onrender.com>**.

The code is public so that anyone can learn from it and take part:

| ✅ You can                                                 | ❌ You can't                                          |
| ---------------------------------------------------------- | ----------------------------------------------------- |
| Clone it, run it on your machine and experiment            | Publish the website, or a copy of it, on another site |
| Fork it and contribute through pull requests               | Present it as your own work (portfolio, CV, school…)  |
| Reuse small pieces of code, crediting the original project | Remove the credits or use it commercially             |

Full terms in [LICENSE](LICENSE).

## :musical_note: Music

| When                      | Track                                                                                          | License                                                 |
| ------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Zooming into a black hole | ["Interstellar"](https://pixabay.com/music/instrumental-interstellar-582594/) by QuentinGaming | [Pixabay](https://pixabay.com/service/license-summary/) |
| Universe view             | ["Sci-Fi Ambient"](https://pixabay.com/pt/music/ambiente-sci-fi-ambient-587603/) by AtlasAudio | [Pixabay](https://pixabay.com/service/license-summary/) |
| Background and scroll     | Generated in the browser                                                                       | Part of this project                                    |

The black hole track is an original piece inspired by the film _Interstellar_; the film’s soundtrack by Hans Zimmer is not used.

<div align="center">

---

**Keep moving forward.** 🚀

Designed & developed by [Pedro Teixeira](https://www.linkedin.com/in/pedromst2000)

[⬆ Back to top](#top)

</div>
