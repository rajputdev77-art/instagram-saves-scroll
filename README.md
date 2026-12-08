# instagram-saves-scroll

Get to the bottom of your Instagram **Saved** posts in one click.

Instagram's Saved grid loads about a dozen posts at a time, so reaching your
oldest saves by hand means a lot of scrolling. This project does it for you. It
opens your saved posts, scrolls at a human pace until nothing new loads, shows
a counter while it works, and stops at the very bottom. It can also give you
the full list of saved post links.

It is **read-only**. To reach your saves it follows Instagram's own Profile >
Saved > All posts links, the same ones you would click. It never likes,
comments, unsaves or opens a post, never touches your password, and sends
nothing anywhere.

There are two ways to use it:

- **A one-click bookmark button** for your browser.
- **A Claude skill**, so you can just ask Claude to do it.

## One-click button

**Install page: https://rajputdev77-art.github.io/instagram-saves-scroll/**

1. Open the install page and drag the pink **IG Saves** button onto your
   bookmarks bar. Press `Ctrl+Shift+B` (`Cmd+Shift+B` on a Mac) if the bar is hidden.
2. Go to [instagram.com](https://www.instagram.com/) on your computer, signed in.
3. Click **IG Saves**. A badge at the top of the page shows progress. When it
   says *Reached the bottom*, you're at your oldest save. Click **Download list**
   if you want every saved post as a CSV file.

Click it inside a saved collection and it scrolls that collection instead. If a
click only opens your saved page, click it once more.

The button's code is in [`dist/bookmarklet.txt`](dist/bookmarklet.txt), built
from [`scripts/scroll-saves.js`](scripts/scroll-saves.js) by
`node tools/build-bookmarklet.js`.

## Claude skill

### Claude Code

Clone it into your skills folder:

```bash
git clone https://github.com/rajputdev77-art/instagram-saves-scroll ~/.claude/skills/instagram-saves-scroll
```

On Windows (PowerShell):

```powershell
git clone https://github.com/rajputdev77-art/instagram-saves-scroll "$HOME\.claude\skills\instagram-saves-scroll"
```

Claude needs a browser it can run JavaScript in: the
[Claude in Chrome](https://claude.com/chrome) extension, or the browser pane in
the Claude desktop app. Sign in to Instagram in that browser yourself.

### Claude apps

Zip this folder and upload it as a custom skill in Claude's settings.

### Use

Ask Claude things like:

- "Scroll to the bottom of my Instagram saves."
- "Load all my saved posts and tell me how many there are."
- "Export my Instagram saved posts to a file."
- "Find the pasta recipe I saved on Instagram ages ago."

If you ask for a list, Claude writes a tab-separated file:

| column | meaning |
|---|---|
| `n` | position in the grid (1 = most recently saved) |
| `url` | link to the post |
| `type` | post, reel, carousel or video |
| `alt` | Instagram's image description, useful for searching |

## From the browser console

Paste all of [`scripts/scroll-saves.js`](scripts/scroll-saves.js) into the
DevTools console (F12) on any instagram.com page. It does the same as the
button, and adds these commands:

| command | does |
|---|---|
| `igSaves.status()` | progress: status, posts found, minutes, at bottom |
| `igSaves.stop()` | stop early |
| `igSaves.start()` | resume after a stop, block or time limit (keeps what it found) |
| `igSaves.tsv(0, 300)` / `igSaves.items(0, 300)` | the list, 300 at a time |
| `igSaves.csv()` | the whole list as CSV text |
| `igSaves.download('csv')` | save the list as a file (also `'json'`) |

Optional settings, set before running the script:

```js
window.IG_SAVES_CONFIG = {
  minDelayMs: 900,   // shortest pause between scroll steps
  maxDelayMs: 1800,  // longest pause
  idleRounds: 10,    // steps at the bottom with nothing new before it stops
  stallMinutes: 4,   // stop if no new post appears for this long
  maxMinutes: 90,    // hard stop per run; igSaves.start() continues
  badge: true        // show the progress badge
};
```

## How it knows it's at the bottom

Each step scrolls about one screen, waits a random 0.9 to 1.8 seconds, and
collects any new post links. At the bottom it keeps trying; every third try it
scrolls up a screen and back down to nudge Instagram's loader. It stops when
ten tries in a row bring no new posts and no page growth, while Instagram's
loading spinner is not showing. If Instagram shows a "try again later" dialog
it stops with status `blocked` instead of pushing on.

## Notes and limits

- Keep the tab and browser window visible. Chrome treats a background tab, a
  minimized window or a fully covered window as hidden, and Instagram stops
  loading posts there. The script pauses (it doesn't give up) until the tab is
  visible again.
- Tested in December 2026 on desktop Chrome for Windows: from the Instagram
  home page, one run opened a 16-post Saved page and reached its end in about
  25 seconds; on a large grid it loaded about 380 posts a minute. Instagram
  changes its pages often; if it stops working, open an issue.
- It needs desktop Instagram in a browser. It doesn't work in the phone app.
- Big save lists (thousands of posts) can take a while. Use the default pace:
  faster settings make "try again later" blocks more likely.
- Automated browsing may conflict with Instagram's terms of use. This only
  reads your own saves at a human pace, but whether to run it is your call.

## License

MIT, see [LICENSE](LICENSE).
