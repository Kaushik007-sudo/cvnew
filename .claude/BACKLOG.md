# Known problems

Found by running the site on 2026-12-23, at 375 and 1280 px. The agent that fixes one deletes its line; `site-reviewer` adds new ones. Check that a problem still exists before starting on it.

## Needs an answer from the owner or Kaushik

The site and the CV that visitors download from it disagree. Nobody may pick a side without an answer.

| Fact | Site | CV (`cv_kaushik_pm.pdf`) |
|---|---|---|
| Experience | "12+ years" (`App.jsx`), "10+ years" (`frontend/index.html`) | 6+ years leading software delivery |
| Team | 15 developers (`App.jsx`, `LuxePage.jsx`) | 12 members |
| Projects at once | 8 | 2 |
| Budgets | $2M+ | Not mentioned |
| Role title | Product Manager (home heading), IT Project Manager (page title) | Software Project Manager |
| BCA | "Appeared" | "In Progress" |

Also: teaching at Chakdaha (Jul 2015 to Mar 2020) overlaps both hotel jobs (Jun 2019 to Mar 2020), which were in other states, and `/edtech` says "5 years". An employer will ask.

## Visitors see it

- `/luxe`: the name "KAUSHIK DAS" in the header, two `lx-overline` lines and the section labels show as solid colour bars. Also live. In `luxe.css`, later `background:` shorthands reset `background-clip:text`. Use `background-image`, or repeat the clip. → `ui-designer`
- `/edtech`: classroom slides are cut off on the right, on phones most of the slide. The slide is drawn 960 px wide and never scaled to its box. → `site-builder`
- `/` on phones: the hero text and photo touch the screen edge. `.hero` padding overrides `.container`. On desktop the hero sits 24 px left of the header. → `ui-designer`
- `/luxe`: "Download CV" buttons have larger, lighter text than the buttons beside them (`.luxe-page button{font:inherit}` wins), and the hero heading touches the paragraph below. → `ui-designer`
- `/`: four projects share one picture (`work-8.jpg`), and seven project links go nowhere (`href="#"`). Needs real images and links, or remove the arrows. → `content-editor`, then `site-builder`
- `/`: 14 links have no name for screen readers, the three form labels are not tied to their fields, there is no `<main>`, and the menu button cannot be used from a keyboard. → `site-builder`
- `/my-projects`, `/edtech`, `/luxe`: much text is between 6 and 11 px. → `ui-designer`

## Search, sharing and speed

- Every page downloads the 1.2 MB `hero.png`, because it is also the browser tab icon. → `seo-speed-expert`
- All pages are sent with the home page's title, description and sharing picture; the others are set by script, which link previews on WhatsApp and LinkedIn do not run. → `seo-speed-expert`
- `robots.txt` and `sitemap.xml` do not exist: the live site answers with the home page. Unknown addresses also show the home page. → `seo-speed-expert`
- The sharing picture on `/luxe` (`/images/hero.png`) and the CV link in the chatbot's knowledge (`/images/cv_kaushik_pm.pdf`) both return a web page, not the file. → `seo-speed-expert`, `chatbot-engineer`
- Every page loads the code for all pages in one file (139 KB compressed). → `seo-speed-expert`

## Chatbot

- `index_knowledge.py` would replace the website text with nearly nothing. See `backend/CLAUDE.md`. → `chatbot-engineer`
- The knowledge base text is from an older home page: no `/my-projects`, `/edtech`, `/luxe` or games. It also holds both sets of numbers above, so answers may contradict each other. → `chatbot-engineer`, after the owner's answer
- `RAGService.answer()` calls a method that does not exist. Nothing uses it. → `chatbot-engineer`
