# instagram-saves-scroll

A Claude skill that scrolls your Instagram **Saved** page all the way to the
bottom, so every saved post is loaded, and can export the full list of saved
post links.

Instagram's Saved grid loads about a dozen posts at a time. Getting to your
oldest saves by hand means a lot of scrolling. This skill has Claude inject a
small script into your signed-in Instagram tab. The script scrolls at a human
pace until nothing new loads, records every post on the way, and leaves the
page at the very bottom.

It is **read-only**: it never clicks, likes, comments, unsaves or opens a post,
and it never touches your password.

## Install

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

## Use

Ask Claude things like:

- "Scroll to the bottom of my Instagram saves."
- "Load all my saved posts and tell me how many there are."
- "Export my Instagram saved posts to a file."
- "Find the pasta recipe I saved on Instagram ages ago."

Claude opens `instagram.com/<you>/saved/all-posts/` (or a collection you name),
runs the script, checks progress every 15 to 30 seconds, and reports when it
reaches the bottom. If you asked for a list, it writes a tab-separated file:

| column | meaning |
|---|---|
| `n` | position in the grid (1 = most recently saved) |
| `url` | link to the post |
| `type` | post, reel, carousel or video |
| `alt` | Instagram's image description, useful for searching |

## Use it without Claude

1. Open `https://www.instagram.com/<your-username>/saved/all-posts/` in a desktop browser.
2. Open DevTools (F12), go to **Console**, paste all of
   [`scripts/scroll-saves.js`](scripts/scroll-saves.js) and press Enter.
3. Leave the tab in front. Check on it with `igSaves.status()`.
4. When `status` is `done`, run `igSaves.download('csv')` (or `'json'`) to save the list.

| command | does |
|---|---|
| `igSaves.status()` | progress: status, posts found, minutes, at bottom |
| `igSaves.stop()` | stop early |
| `igSaves.start()` | resume after a stop, block or time limit (keeps what it found) |
| `igSaves.tsv(0, 300)` / `igSaves.items(0, 300)` | the list, 300 at a time |
| `igSaves.csv()` | the whole list as CSV text |
| `igSaves.download('csv')` | save the list as a file |

Optional settings, set before pasting the script:

```js
window.IG_SAVES_CONFIG = {
  minDelayMs: 900,   // shortest pause between scroll steps
  maxDelayMs: 1800,  // longest pause
  idleRounds: 10,    // steps at the bottom with nothing new before it stops
  stallMinutes: 4,   // stop if no new post appears for this long
  maxMinutes: 90     // hard stop per run; igSaves.start() continues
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
- Tested in December 2026 on Chrome for Windows: a 16-post Saved page reached
  its end in about 25 seconds, and a large grid loaded about 380 posts a minute.
  Instagram changes its pages often; if the script stops finding posts, open an issue.
- Big save lists (thousands of posts) can take a while. Use the default pace:
  faster settings make "try again later" blocks more likely.
- Automated browsing may conflict with Instagram's terms of use. The script
  only reads your own saves at a human pace, but whether to run it is your call.
- Your list of saves is your own data. The script keeps it in the page; nothing
  is sent anywhere.

## License

MIT, see [LICENSE](LICENSE).
