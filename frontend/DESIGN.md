# Design standard

What "premium" means on this site. `ui-designer` keeps this file true; `site-reviewer` checks against it.

## Each page and its reader

| Page | Reader, and what they must believe in ten seconds | Look | Main action |
|---|---|---|---|
| `/` | IT employer or client: "He delivers software, reliably." | Near-black `#07070d`, violet to blue gradient, cyan for small labels. Sora headings, Inter text | View work, call |
| `/my-projects` | Client or product team: "He ships real products." | Same family, darker and quieter, larger type. One accent colour per product | Visit product, email |
| `/3d-games` | Curious visitor: "This is fun, and well made." | Same as home. The poster is the hero | Start game |
| `/edtech` | School head: "He can teach my students." | Same dark palette, calmer, squarer corners, cyan accent | Watch lessons, WhatsApp |
| `/luxe` | Hotel manager: "I would trust him with guests." | Warm off-white, deep green, gold. Georgia headings, Inter text. Light and airy, no tech styling | WhatsApp, download CV |

Similar pages should feel like one person's site. `/luxe` stands apart on purpose.

## The standard

- **One idea per screen.** One heading, one main action. The second action looks quieter.
- **Hierarchy from size, weight and space**, before colour, boxes or effects.
- **Alignment.** Heading, text, buttons and header logo share the same left edge. At least 20 px of side space on phones.
- **Spacing steps:** 4, 8, 12, 16, 24, 32, 48, 64, 96. Related things close, sections far apart.
- **Text:** body 16 px or more; nothing a visitor should read below 12 px; lines of 45 to 75 characters; headings balanced, with no single word left on the last line.
- **Contrast:** 4.5:1 for text, 3:1 for large text and control edges, including over gradients and photos.
- **Controls:** 44 px high on phones. Buttons in one group share font, height and corners. Hover, focus, pressed, disabled and loading states all designed.
- **Motion:** 150 to 300 ms for controls, up to 700 ms for entrances, using only `transform` and `opacity`. It explains or guides; it never delays reading. Off under `prefers-reduced-motion`.
- **Images:** real product screens and real photos, consistent crop and light, never stretched. One image never stands for two different projects.
- **Restraint:** one gradient or glow per view. If removing an effect loses nothing, remove it.

Signs of cheap work: emoji as icons, a card around everything, several accents competing, tiny spaced-out capitals everywhere, decoration numbers such as "01 / 03" that count nothing, stock phrases, effects stacked on effects.
