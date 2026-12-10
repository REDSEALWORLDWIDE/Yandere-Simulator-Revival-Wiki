# Dark Pink Wiki

## Put it on GitHub (once)
1. Make a new **public** repository.
2. **Add file > Upload files**, then drag in everything *inside* this folder (not the folder itself). `index.html` must be at the top level.
3. **Settings > Pages > Deploy from a branch > main / (root) > Save.**
4. Wait a minute or two. Your link appears on that same screen.

## Available page templates
The repository includes templates for:

- Character
- Place
- Event
- Mission
- Day
- Game Version
- Game Platform
- Item
- Weapon
- Game Mechanic
- Currency

Additional starter templates for Creature and Faction are also included. The homepage category order is controlled by `roster.order` in `settings.ini`.

## Add a page
1. Open the matching `templates/<kind>/INSERTNAME.ini` and copy it.
2. Save it in `pages/` and rename it to the page name, e.g. `Mira Stone.ini`.
3. Fill in the infobox, then the text under `[content]`.
4. Upload / commit. It joins the roster after GitHub rebuilds (about a minute).

On GitHub's website: open a template, copy all of it, go to `pages`, **Add file > Create new file**, name it, paste, commit.

## Images
Put pictures in `images/` and write `{ file name }`. Capitals and the extension don't matter.
Use different names for different pictures (not `cat.png` and `cat.jpg`).

| Write this | Result |
|---|---|
| `{ name }` | right side (wide pictures are centred) |
| `{ name \| left }` / `right` / `center` | choose the side |
| `{ name \| small }` / `large` / `full` | choose the size |
| `{ name \| A caption }` | adds a caption |
| several on neighbouring lines | gallery |

If the infobox `image` is left as it is, a picture named the same as the page is used automatically.

## Settings
Edit `settings.ini` for the title, text, colors, sizes, font and category order.
A new kind of page is just a new word after `type =`.

## Good to know
- Do not delete `roster.json` or add a `.nojekyll` file. They are how new pages get listed.
- Page names must be unique and should not start with `_`, `.` or `#`.
- The three sample pages and `sample ...` images are examples. Delete them whenever you like.
- Preview on your computer (optional): `python preview.py`, then open http://localhost:8000
