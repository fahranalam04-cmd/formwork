# The first version, and the workshop

The finished site is in [`../web`](../web). This folder is older. It stays because the finished site still depends on parts of it:

| Folder | What it is for now |
|---|---|
| `studio/` | The page as plain JavaScript, written to find the look quickly. It was moved to TypeScript in `web/` once the look was settled, and is left as it was |
| `studio/check/` | The browser checks. They open Chrome, use the page and measure. `PAGE=web/dist` points them at the finished site |
| `studio/sound/` | Where the sounds are cut, filtered and layered, and [where each recording is from](studio/sound/raw/SOURCES.md) |
| `explorer/content.json` | The list of muscles, lifts and sports with a source for each claim. `npm run data` in `web/` reads it |
| `storyboard/render/` | The browser driver the checks use |

To run the checks, install that driver once:

```bash
cd prototypes/storyboard/render && npm install
```

The body checks and some of the browser checks also need the raw recordings, which are not in this repository.
