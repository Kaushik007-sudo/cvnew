# thekaushikdas.com — notes for AI assistants

Portfolio site of Kaushik Das: a React site plus a small chatbot API, deployed together on Vercel (`vercel.json`).

| Folder | What | Read first |
|---|---|---|
| `frontend/` | React 19 + Vite site. All pages, styles, images and 3D games. | `frontend/CLAUDE.md` |
| `backend/` | FastAPI chatbot API (Gemini File Search). `api/index.py` only exposes it to Vercel. | `backend/CLAUDE.md`, `backend/README.md` |
| `google-apps-script-backend.gs` | Contact form: saves messages to a Google Sheet. Editing it here changes nothing live; it is pasted into Apps Script and redeployed by hand. | The comment at its top |
| `index.html`, `assets/`, `images/`, `demo/` (root) | Older built copy of the site. Vercel builds from `frontend/`, so do not edit these to change the site. | — |
| `interview/`, `yoga/` | Separate static pages, not part of the Vercel build. | — |

## Agents

Defined in `.claude/agents/`. Each is an expert in one area; give the work to its owner:

| Agent | Expert in |
|---|---|
| `ui-designer` | How it looks: layout, type, colour, motion, phone design |
| `site-builder` | How it works: React, pages, forms, accessibility, bugs |
| `content-editor` | What it says: facts, headlines, project stories, CVs |
| `seo-speed-expert` | How it is found and how fast it loads: search, link previews, images, bundle |
| `chatbot-engineer` | "Ask Kaushik": `backend/`, `api/`, knowledge base, chat widget |
| `games-engineer` | `/3d-games` and the games |
| `site-reviewer` | The final check. Changes no site files |

Order for work that crosses areas: content, design, build, search and speed, review. If the reviewer says "Not ready", the owner of each problem fixes it and the reviewer looks again. Two agents never edit the same file at the same time.

They share:

- `frontend/DESIGN.md`: what "premium" means here, page by page.
- `.claude/BACKLOG.md`: known problems, each with its owner. Start here when asked "what next?".
- `.claude/tools/check-site.mjs`: opens each page at phone and desktop width, measures it and saves screenshots. Needs Chrome and Node 22 or newer.

## Rules everywhere

- Never invent a fact about Kaushik: no employer, date, number, award, client or testimonial that he or the owner has not given.
- API keys stay in `backend/.env` or Vercel's environment variables. Never in `frontend/`, never committed.
- Work on `subha-dev`, not `main`. Commit, push and deploy only when the owner asks.
- Other sessions may be working in this folder. Run `git status` first; leave changes you did not make alone, and do not stash, reset or switch branches over them.
- There are no automated tests or linter. Before you finish a frontend change, run `npm run build` in `frontend/`, run the check tool, and look at the page at phone and desktop width.
- When behaviour changes, update the matching `CLAUDE.md` or `README.md` in the same change.
