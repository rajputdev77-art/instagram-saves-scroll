---
name: instagram-saves-scroll
description: Scrolls an Instagram "Saved" page (All posts or one collection) all the way to the bottom in the user's signed-in browser, so every saved post is loaded, and can export the full list of saved post links. Also gives the user a one-click bookmark button that does the same. Use when the user asks to scroll to the bottom or end of their Instagram saves or saved posts, load all their saved posts or reels, reach their oldest saves, count or list or export their saves, find something they saved long ago, or wants a one-click way to do any of that.
---

# Instagram saves: scroll to the bottom

Instagram's Saved grid loads about a dozen posts at a time as you scroll, so
reaching the oldest saves by hand takes a long time. This skill injects
`scripts/scroll-saves.js` into the signed-in Instagram tab. From any
instagram.com page, the script follows Instagram's own Profile > Saved >
All posts links, jumps to the bottom as fast as Instagram loads each batch
until nothing new comes, records
every saved post on the way, and leaves the page at the very bottom. A badge
at the top of the page shows progress to the user.

It only reads. It never likes, comments, unsaves or opens a post.

## One click, without Claude

If the user wants a button of their own, send them to the install page:
https://rajputdev77-art.github.io/instagram-saves-scroll/ . They drag the
**IG Saves** button to the bookmarks bar once, then click it on instagram.com.
You can open that page in their browser for them, but they have to do the
drag themselves: dragging a link onto the bookmarks bar is outside what the
browser tools can do.

## What you need

- A browser tool that can run JavaScript in a page: Claude in Chrome
  (`javascript_tool`) or the built-in browser pane (`javascript_tool`).
- The user signed in to Instagram in that browser. Never type their password.
  If the page shows a login form, ask them to sign in themselves, then continue.

## Steps

1. **Open Instagram in a new tab** (`https://www.instagram.com/`) and confirm
   the user is signed in (no password field). Wait about 3 seconds.
   For one collection instead of all saves, open
   `https://www.instagram.com/<username>/saved/` and then that collection's
   page (`/<username>/saved/<name>/<id>/`) first.

2. **Inject the script.** Read `scripts/scroll-saves.js` from this skill's
   folder and pass its full text, unchanged, to the JavaScript tool. It returns
   `{status: 'navigating'}` at once and keeps going in the background: it
   finds the username from the sidebar, opens All posts, and starts scrolling.
   To change the pace, run `window.IG_SAVES_CONFIG = {...}` first (see the
   header of the script); the defaults are safe.

3. **Poll until it finishes.** Every 3 to 5 seconds (use the browser's wait
   action between checks), run:

   ```js
   igSaves.status()
   ```

   Give the user a short progress line now and then (found so far, minutes).
   Expect about 10 saves a second at first. Past about 1,500 saves Instagram's
   own page slows down a lot (its redraws block the page for seconds, and the
   JavaScript tool may time out); that is not a script fault. Poll less often
   then (every 30 to 60 seconds), and tell the user the count and that the
   badge's Stop button ends it early.
   While it runs:
   - Don't navigate the tab, open posts, or switch it to the background:
     Instagram only loads more posts in a visible tab. Chrome also counts a
     minimized window, or one fully covered by other windows, as hidden. If
     `tabHidden` is true or `note` says paused, the script waits instead of
     stopping; ask the user to bring the browser window to the front.
   - The script scrolls the page itself. Don't send scroll actions of your own.
   - If `status` stays `navigating` for more than 20 seconds, or the tab
     reloaded onto the saved page (then `igSaves` is undefined), inject the
     script once more on that page.

4. **Read the result** when `status` is no longer `running` or `navigating`:

   | status | meaning | what to do |
   |---|---|---|
   | `done` | reached the bottom (nothing new after repeated tries) | report the count; the page is at the bottom |
   | `blocked` | Instagram showed a "try again later" style dialog | stop; tell the user to wait (an hour or more) and run it again later. Re-running on the same page keeps what was collected |
   | `stopped` | time limit, `igSaves.stop()`, or the page changed | `igSaves.start()` continues if still on the same page |
   | `error` | the script hit an exception, or no username was found | report `reason`; if no username, ask the user for it and open `/<username>/saved/all-posts/` yourself, then inject again |

   Take a screenshot of the bottom of the grid so the user sees their oldest saves.

5. **Export, if the user wants the list.** Pull it in pages of 300 and write it
   to a local file (default name `instagram-saves-YYYY-MM-DD.tsv` in the
   current working folder, with the header `n	url	type	alt`):

   ```js
   igSaves.tsv(0, 300)    // then igSaves.tsv(300, 300), ... until it returns ""
   ```

   `n` is the order on the page (1 = most recently saved), `type` is post,
   reel, carousel or video, and `alt` is Instagram's image description, which
   is handy for searching. Use your file-writing tool, not the badge's
   Download button. The list is the user's private data: keep it local and
   don't publish or send it anywhere unless they ask.

6. **Close the tab** you opened, unless the user wants to keep looking at it.

## Finding something in the saves

After step 5, search the file (or `igSaves.items(0, 100000)` in the page) for
words in `alt`. Alt text is generated by Instagram and is often vague, so
offer the matching links rather than claiming an exact match.

## Changing the script

`dist/bookmarklet.txt` and `docs/index.html` (the install page) are built from
`scripts/scroll-saves.js`. After editing the script, run
`node tools/build-bookmarklet.js` and commit all three.

## Good manners with Instagram

- It runs at full speed by default; the user wants it fast. If Instagram blocks
  it (`blocked`), suggest waiting and retrying, or a gentler pace with
  `window.IG_SAVES_CONFIG = { minDelayMs: 900, maxDelayMs: 1800 }`.
- Run it once per session, not in a loop. The default hard stop is 90 minutes per
  run, and `igSaves.start()` picks up where it stopped.
- Automated browsing may conflict with Instagram's terms; this script only
  reads the user's own saves, but the user decides whether to run it.
