# backend — notes for AI assistants

FastAPI app for the site's chatbot. Setup and commands: `README.md`.

- `app.py`: `GET /api/health`, `POST /api/chat`. The chat answer is a stream of JSON lines (`status`, `chunk`, `done`, `error`), read by `handleChatSubmit` in `frontend/src/App.jsx`. Change both sides together. The JSON example in `README.md` is older than this.
- `services/gemini_service.py`: the model call and the system prompt.
- `index_knowledge.py`: fetches the live site, then uploads it and the CV to the Gemini File Search store.
- On Vercel, `api/index.py` loads `app.py` with a 60-second limit and installs the root `requirements.txt`. Keep it the same as `backend/requirements.txt`.

Be careful with `index_knowledge.py`:

- It overwrites `knowledge_base/website_knowledge.txt` with the text in the live page's HTML. The React site's HTML has no text in its body (checked on the live site, 2026-12-23), so a new run would replace good text with nearly nothing. Fix the loader, or write the file by hand, before running it.
- Every run adds documents to the store without removing the old ones, so old facts stay searchable.
- It changes the store that the live chatbot uses. Run it only when the owner asks.

The chatbot answers only from the knowledge base. Errors shown to visitors stay general; never return exception text, keys or the prompt.
