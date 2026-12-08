# instagram-saves-scroll

Get to the bottom of your Instagram **Saved** posts in one click.

Instagram's Saved grid loads about a dozen posts at a time, so reaching your
oldest saves by hand means a lot of scrolling. This project does it for you. It
opens your saved posts, jumps to the bottom again and again as fast as Instagram
loads the next batch until nothing new comes, shows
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
  waitMs: 2000,      // how long to wait for the next batch before checking for the end
  endChecks: 2,      // empty waits in a row that mean "this is the bottom"
  minDelayMs: 0,     // extra pause after each batch (0 = full speed)
  maxDelayMs: 0,     // with minDelayMs, a random pause in between
  stallMinutes: 4,   // stop if no new post appears for this long
  maxMinutes: 90,    // hard stop per run; igSaves.start() continues
  badge: true        // show the progress badge
};
```

## How it knows it's at the bottom

Each step jumps straight to the bottom of the page and goes again the moment
Instagram adds the next batch (it checks ten times a second), collecting the
new post links. When a jump brings nothing for 2 seconds and Instagram's
loading spinner isn't showing, it scrolls up a screen to nudge the loader and
tries once more; a second empty try means it's the bottom. So the end is
confirmed in about 4 seconds. If Instagram shows a "try again later" dialog it
stops with status `blocked` instead of pushing on.

Instagram hands out saved posts about a dozen at a time, so no tool can show
the very bottom without loading every batch first. This goes as fast as
Instagram serves them.

## Notes and limits

- Keep the tab and browser window visible. Chrome treats a background tab, a
  minimized window or a fully covered window as hidden, and Instagram stops
  loading posts there. The script pauses (it doesn't give up) until the tab is
  visible again.
- Tested in December 2026 on desktop Chrome for Windows, on an account with
  about 2,000 saves. From the home page it reached the saved grid in about 10
  seconds, then loaded about 10 saves a second (Instagram sends about 21 per
  batch and takes 1.5 to 3 seconds to answer each). The script reacts to each
  batch within about 0.2 seconds, so Instagram's server is the limit.
- Very long lists slow down: past about 1,500 saves, Instagram's own page
  spends most of its time redrawing the grid, and each batch takes longer
  (about 2 saves a second at 1,800, then slower). That is Instagram's page,
  not the script; it would be just as slow scrolled by hand. Leave it running
  and use the badge's Stop button if you want to end early. Instagram changes
  its pages often; if it stops working, open an issue.
- It needs desktop Instagram in a browser. It doesn't work in the phone app.
- It runs at full speed by default. With thousands of saves, Instagram may say
  "try again later"; the script then stops. Wait a while and click again, or
  use a gentler pace: `window.IG_SAVES_CONFIG = { minDelayMs: 900, maxDelayMs: 1800 }`.
- Automated browsing may conflict with Instagram's terms of use. This only
  reads your own saves, but whether to run it is your call.

## License

MIT, see [LICENSE](LICENSE).
