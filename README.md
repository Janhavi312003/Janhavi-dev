<p align="center">
  <img src=".github/assets/home.jpg" alt="The portfolio's Home screen: an introduction card on the left and a glass sphere holding a glowing particle hologram on the right, deep in an underwater cave" width="100%">
</p>

# The Abyss

A developer portfolio built as a dive through an underwater cave. You don't scroll a page: you travel. The camera swims from stop to stop, and each stop tells one part of the story.

**Live site:** [janhavisonurkar.dev](https://www.janhavisonurkar.dev/)

## The journey

Six stops, in this order:

| Stop           | What you find there                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------------- |
| **Home**       | The introduction card and a glass sphere with a living hologram inside.                                       |
| **Skills**     | An orbit of skill modules. Hover or focus a module to preview its tools; click to pin it open.                |
| **Projects**   | A network of projects. Hover or focus one for a screenshot and a one-line summary; open it for the full card. |
| **Experience** | Achievement badges and a deck of roles to step through, each with the details behind it.                      |
| **Career**     | The path so far, kept short at first glance. More detail opens on request.                                    |
| **Contact**    | A direct line with a one-tap copy button, profile links and the résumé.                                       |

## Home: the sphere

- A clear glass sphere sits in a pool of light and refracts the cave behind it. The water below reflects its glow.
- Inside, thousands of particles gather into a hologram on the first visit, then morph between ten figures. Among them are a neural web, an atom, an armillary sphere, a lotus, a DNA double helix and a dotted globe.
- Move the pointer into the sphere and the particles respond. Move it away and they settle again.
- A soft trail of light follows the cursor or your finger.

## Projects up close

- Opening a project dives the camera into the network toward that project.
- The card shows what the project is, its key facts, its features, the stack behind it and its links.
- Arrows inside the card move to the next or previous project without closing it.

## Getting around

- **Scroll or swipe** to swim forward and back. Travel always settles on the nearest stop.
- **Keyboard:**
  - the arrow keys, Page Up/Down and Space move one stop;
  - 1–6 jump straight to a stop;
  - Home and End go to the first and last stop.
- **The progress line** at the top shows where you are. It stays out of the way on Home and appears once you start moving.
- **Previous and next buttons** sit at the side, except on portrait phones, where a scroll hint leads the way instead.
- **Every stop has its own address** (`/skills`, `/projects`, `/contact`…). Links can be shared, and the browser's Back and Forward buttons travel between stops.

## Made to work for everyone

- **Real text, not pictures of text.** All content is HTML over the 3D scene. The scene is decoration and is hidden from screen readers.
- **No WebGL? Nothing is lost.** If a device can't run the 3D scene, or it fails to load, the same content shows without it.
- **Reduced motion is respected.** The camera cuts between stops instead of travelling, the hologram holds still, and decorative motion stops.
- **Keyboard and screen readers:**
  - a skip link and a visible focus ring;
  - only the current stop can be reached;
  - project cards are proper dialogs that hand focus back when they close.
- **Phones get the full journey,** with layouts made for portrait and landscape screens.

## Fast to first view

- The text appears first. The 3D scene downloads separately, alongside it.
- On Home, a still of the scene shows straight away until the live scene fades in over it.
- The cave's rock shapes and the hologram's figures are built in background workers, off the main thread.
- A quick capability check picks a high, medium or low quality profile to suit the device.
- The scene pauses when the tab is hidden. It recovers if the graphics context is lost, and falls back to plain HTML if it can't.
- Fonts are self-hosted.

## Built with

- **React 19** and **TypeScript**
- **three.js** through **React Three Fiber**, with custom GLSL shaders for the water, rock, crystals and light
- **Zustand** for state
- **Vite** for development and builds
- **Vitest** and **Testing Library** for unit tests
- **Playwright** and **axe-core** for end-to-end and accessibility tests
- **ESLint** and **Prettier**
- Type set in **Inter**, **Space Grotesk** and **JetBrains Mono**
- Hosted on **Vercel**

## Run it locally

Needs Node 24.15 or later and pnpm.

```bash
pnpm install
pnpm dev          # start the development server
pnpm build        # type-check and build for production
pnpm preview      # serve the production build
pnpm test         # unit tests
pnpm test:e2e     # end-to-end tests
pnpm lint         # lint the code
```
