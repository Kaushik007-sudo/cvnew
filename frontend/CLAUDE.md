# frontend — notes for AI assistants

React 19 + Vite, plain JSX and hand-written CSS. The games are TypeScript.

Design standard: `DESIGN.md`.

Run: `npm install`, `npm run dev` (http://localhost:5173). Check: `npm run build`. Vite does not check types, and TypeScript is not installed, so a passing build does not prove the types are right.

## Pages

There is no router. `src/main.jsx` picks the page from the path; Vercel sends every path to `index.html`.

| Path | Component | Styles (class prefix) | Look |
|---|---|---|---|
| `/` | `App.jsx` | `styles.css` | Dark, violet / blue / cyan |
| `/my-projects` | `MyProjectsPage.jsx` | `my-projects.css` (`mp-`) | Dark, one accent per product |
| `/3d-games` | `ThreeDGamesPage.jsx` | `three-d-games.css` (`g3d-`) | Same as home |
| `/edtech` | `EdTechPage.jsx` | `edtech.css` (`edtech-`) | Dark like home, cyan accent |
| `/luxe`, and all of `luxe.thekaushikdas.com` | `LuxePage.jsx` | `luxe.css` (`lx-`) | Warm off-white, deep green, gold; Georgia headings |

- A new page needs: the component, its own CSS file and class prefix, a line in `main.jsx`, its own title and meta description, and a nav link only if the owner wants one. `/edtech` is deliberately not in the nav.
- `styles.css` loads on every page. A change to a bare element or a shared class (`.btn`, `.container`, `.reveal`) shows everywhere, so check the other pages.
- The home nav is repeated in `App.jsx` and `ThreeDGamesPage.jsx`. Change both.
- Colours come from CSS variables. In `edtech.css` and `luxe.css` the variables are set more than once; the last set wins, not the one at the top.
- Images are imported from `frontend/images/` so that Vite bundles them. Files fetched by URL go in `public/`.
- Icons are Font Awesome, loaded by the script in `index.html`.

## Things kept in more than one place

- Kaushik's experience, education and contact details: see `.claude/agents/content-editor.md`.
- `ABUSIVE_WORDS`: `src/App.jsx` and `backend/app.py`.
- Slide decks: the site uses `public/demo/`; root `demo/` is an older copy.

## Games

`src/components/games/<game>/` holds the React screens, `src/lib/<game>/` the engine. Each game loads lazily, only after "Start game". Tailwind exists only for the game screens and stays inside each game's scope class; do not use it on the site's pages. The folder `redline-reign` is the game shown as **Violet Velocity**.
