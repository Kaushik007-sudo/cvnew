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

Defined in `.claude/agents/`. Give each piece of work to the one that owns it:

| Agent | Owns |
|---|---|
| `site-builder` | Pages, layout, styling, navigation, SEO tags, contact form |
| `content-editor` | Facts and wording about Kaushik, on every page and in both CVs |
| `chatbot-engineer` | `backend/`, `api/`, the chat widget, the knowledge base |
| `games-engineer` | The `/3d-games` page and the games |
| `site-reviewer` | Checks finished work before it is pushed. Changes no files |

Work that crosses areas goes in this order: content, then the builder or engineer, then the reviewer. Two agents never edit the same file at the same time.

## Rules everywhere

- Never invent a fact about Kaushik: no employer, date, number, award, client or testimonial that he or the owner has not given.
- API keys stay in `backend/.env` or Vercel's environment variables. Never in `frontend/`, never committed.
- Work on `subha-dev`, not `main`. Commit, push and deploy only when the owner asks.
- Other sessions may be working in this folder. Run `git status` first; leave changes you did not make alone, and do not stash, reset or switch branches over them.
- There are no automated tests or linter. Before you finish a frontend change, run `npm run build` in `frontend/` and look at the page in a browser at phone and desktop width.
- When behaviour changes, update the matching `CLAUDE.md` or `README.md` in the same change.
