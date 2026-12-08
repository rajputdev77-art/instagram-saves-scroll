# instagram-saves-scroll

Get to the bottom of your Instagram **Saved** posts in one click.

Instagram's Saved grid loads about a dozen posts at a time, so reaching your
oldest saves by hand means a lot of scrolling. This project gets you there two
ways:

- **IG Saves List** (fast, recommended). Reads your whole saved list straight
  from Instagram, the same data its Saved page loads, without drawing the grid.
  About 8 saves a second, however long your list is. When it finishes, a
  panel shows your **oldest saves first**, with links, and you can download
  the whole list as a CSV file.
- **IG Saves** (scroll). Opens your saved posts and scrolls Instagram's own
  grid to the very bottom. Works on one collection too. Fine for short lists,
  but Instagram's page slows down past about 1,500 saves and can stop loading
  before the true end on very long lists.

Both are **read-only**. They never like, comment, unsave or open a post, never
touch your password, and send nothing anywhere: they only ask Instagram for
your own saves, from your own signed-in browser.

You can use them as **one-click bookmark buttons**, or as a **Claude skill**,
so you can just ask Claude.

## One-click buttons

**Install page: https://rajputdev77-art.github.io/instagram-saves-scroll/**

1. Open the install page and drag the **IG Saves List** button (and the
   **IG Saves** button, if you want it) onto your bookmarks bar. Press
   `Ctrl+Shift+B` (`Cmd+Shift+B` on a Mac) if the bar is hidden.
2. Go to [instagram.com](https://www.instagram.com/) on your computer, signed in.
3. Click **IG Saves List**. A badge at the top counts as it reads. When it's
   done, the oldest-saves panel opens: #1 is the very bottom of your Saved
   list. Click **Download list** for every saved post as a CSV file.

The buttons' code is in [`dist/bookmarklet-list.txt`](dist/bookmarklet-list.txt)
and [`dist/bookmarklet.txt`](dist/bookmarklet.txt), built from
[`scripts/saves-list.js`](scripts/saves-list.js) and
[`scripts/scroll-saves.js`](scripts/scroll-saves.js) by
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

- "Take me to the bottom of my Instagram saves."
- "How many posts have I saved on Instagram?"
- "Export my Instagram saved posts to a file."
- "Find the pasta recipe I saved on Instagram ages ago."

If you ask for a list, Claude writes a tab-separated file:

| column | meaning |
|---|---|
| `n` | position in your saves (1 = most recently saved; the last row is the oldest) |
| `url` | link to the post |
| `type` | post, reel, carousel or video |
| `owner` | the account that posted it |
| `posted` | when it was posted (Instagram doesn't share when you saved it) |
| `caption` | the caption, up to 300 characters, useful for searching |

## From the browser console

Paste all of [`scripts/saves-list.js`](scripts/saves-list.js) into the
DevTools console (F12) on any instagram.com page. It does the same as the
button, and adds these commands:

| command | does |
|---|---|
| `igSavesList.status()` | progress: status, saves found, pages, seconds |
| `igSavesList.stop()` / `igSavesList.start()` | stop early / carry on from where it stopped |
| `igSavesList.show()` | open the oldest-saves panel again |
| `igSavesList.tsv(0, 300)` / `igSavesList.items(0, 300)` | the list, 300 at a time |
| `igSavesList.csv()` | the whole list as CSV text |
| `igSavesList.download('csv')` | save the list as a file (also `'json'`) |

Optional settings, set before running it:

```js
window.IG_SAVES_LIST_CONFIG = {
  delayMs: 0,       // pause between pages (0 = as fast as Instagram answers)
  maxPages: 2000,   // safety stop, about 40,000 saves
  panel: true       // open the oldest-saves panel when done
};
```

The scroll version, [`scripts/scroll-saves.js`](scripts/scroll-saves.js), works
the same way with `igSaves.status()`, `igSaves.stop()`, `igSaves.start()`,
`igSaves.tsv(0, 300)`, `igSaves.csv()` and `igSaves.download('csv')`. Its list
has the columns `n url type alt` (`alt` is Instagram's image description). Its
settings:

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

## How they work

**IG Saves List** asks Instagram for your saved posts the same way Instagram's
own Saved page does, one page of about 21 at a time, each page pointing to the
next, until Instagram says there are no more. Nothing is drawn while it reads,
so it stays fast however long the list is. It covers all saved posts, not a
single collection.

**IG Saves** jumps to the bottom of the Saved grid again and again, the moment
Instagram adds the next batch, collecting post links. When a jump brings
nothing for 2 seconds and Instagram's loading spinner isn't showing, it nudges
the loader and tries once more; a second empty try means it's the bottom.

Both stop with status `blocked` if Instagram says "try again later", instead
of pushing on.

## Measured speeds

Tested in December 2026 on desktop Chrome for Windows, on an account with
11,283 saves:

- **IG Saves List** read all 11,283 in 23 minutes 45 seconds (538 pages),
  about 8 saves a second from start to finish. Instagram takes 1.5 to 3
  seconds to answer each page of 21, so that is the limit. Instagram's home
  page sometimes freezes the tab for a few seconds, which pauses it briefly.
- **IG Saves** reached the grid in about 10 seconds, then loaded about 10 saves
  a second at first. Past about 1,500 saves, Instagram's own page spent most of
  its time redrawing the grid and it slowed to about 2 a second, and at 1,890
  Instagram's grid stopped loading altogether: 17% of the real list.

## Notes and limits

- Desktop Instagram in a browser only. They don't work in the phone app.
- IG Saves (scroll) needs the tab and browser window visible: Chrome treats a
  background tab or a minimized or covered window as hidden, and Instagram
  stops loading posts there. The script pauses until the tab is visible.
- With thousands of saves, Instagram may say "try again later"; the scripts
  then stop. Wait a while and click again, or add a pause:
  `window.IG_SAVES_LIST_CONFIG = { delayMs: 1500 }`.
- Instagram changes its site often; if something stops working, open an issue.
- Automated browsing may conflict with Instagram's terms of use. These only
  read your own saves, but whether to run them is your call.

## License

MIT, see [LICENSE](LICENSE).
