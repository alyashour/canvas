# Canvas — UI Guidelines for Agents

When designing, updating mockups, or building UI for **Startup Research Canvas**, follow these principles alongside [design/splashboard.html](design/splashboard.html), [design/system.md](design/system.md), and [design/views-inventory.md](design/views-inventory.md).

## Layout & Surface

- **Embrace whitespace over decoration.** Let the Warm Linen (`#F6F5F0`) canvas and Pine Charcoal (`#1B241E` / `#2B362F`) ink carry the page.
- **Make the editor *be* the page.** Do not nest a bordered editor card or duplicate title inside an editing view (such as Explore). Write directly onto the page canvas.
- **Keep headers clean.** Do not stack eyebrow kickers, breadcrumbs, or tip subtitles above or below page or section headers.
- **No pills.** Avoid pill-shaped badges, chips, and rounded-pill navigation bars. Use crisp `8px` / `6px` Editorial Vector framing (`1.2px solid #1B241E` for primary frames/bars, `1px solid #C6CCC2` for secondary cards).

## Typography & Copy

- **Follow the splashboard’s typesetting.** Use regular-weight (`400`) `Newsreader` serif for titles and prose, `Inter` for UI controls, and `JetBrains Mono` quietly for timestamps, counts, and keyboard shortcuts.
- **No all-caps.** Keep headings, labels, metadata, and menu headers in normal sentence or title case.
- **Don’t spam italicized or highlighted green text.** Use Forest Emerald (`#1F6E58`) and Mint highlight (`#CFE8DF`) sparingly so they retain emphasis.
- **No item numbering.** Do not prefix items with synthetic numbers like `Idea 01` or `Criterion 01`.
- **Don’t instruct users on basic interactions.** Never tell the user how to use their right-click button or add hints like *"Right-click for actions"* or *"Drag to reorder"*.

## Status & Affordances

- **No status indicators.** Do not clutter cards or reading sections with status pills or labels (`Exploring`, `New`, `Done`, `In Progress`).
- **Use a pin icon/logo for pinned items** instead of a text label or badge.
- **Use the splashboard’s tactile vector details** where they fit naturally: the slim ink-thread scroller, right-click Vector Ink Context Menu, ink-underline annotations with margin notes, and `⌘S` save flow.
