---
name: instagram-saves-scroll
description: Gets to the bottom of the user's Instagram "Saved" posts in their signed-in browser. Fast list mode reads the whole saved list straight from Instagram (thousands of saves in minutes) and shows the oldest saves first; scroll mode scrolls the Saved grid itself (All posts or one collection) to the bottom. Both can export every saved post link, and the user can get one-click bookmark buttons for both. Use when the user asks to scroll to the bottom or end of their Instagram saves or saved posts, load all their saved posts or reels, reach their oldest saves, count or list or export their saves, find something they saved long ago, or wants a one-click way to do any of that.
---

# Instagram saves: get to the bottom

Instagram's Saved grid loads about a dozen posts at a time as you scroll, so
reaching the oldest saves by hand takes a long time. This skill has two scripts
you inject into the signed-in Instagram tab:

| | `scripts/saves-list.js` (fast list) | `scripts/scroll-saves.js` (scroll) |
|---|---|---|
| How | asks Instagram for the saved list page by page, the same data its Saved page loads, without drawing the grid | follows Profile > Saved > All posts and scrolls the real grid to the bottom |
| Speed | about 8 saves a second, steady however long the list is (11,283 in 24 minutes) | about 10 a second at first, then much slower past about 1,500 saves |
| Long lists | reads to the true end (tested on 11,283 saves) | Instagram's grid can stop loading before the true end on very long lists (it stopped at 1,890 on that same account) |
| Covers | all saved posts (not one collection) | All posts, or the collection page it's started on |
| Shows | a panel of the oldest saves first, with links and thumbnails | the grid itself, left at the bottom |

**Use fast list by default**: for reaching the oldest saves, counting, listing,
exporting or finding something. Use scroll mode when the user wants
Instagram's own grid scrolled down, or one collection.

Both only read. They never like, comment, unsave or open a post.

## One click, without Claude

If the user wants buttons of their own, send them to the install page:
https://rajputdev77-art.github.io/instagram-saves-scroll/ . They drag the
**IG Saves List** (fast) and/or **IG Saves** (scroll) button to the bookmarks
bar once, then click it on instagram.com. You can open that page for them, but
they have to do the drag themselves: dragging a link onto the bookmarks bar is
outside what the browser tools can do.

## What you need

- A browser tool that can run JavaScript in a page: Claude in Chrome
  (`javascript_tool`) or the built-in browser pane (`javascript_tool`).
- The user signed in to Instagram in that browser. Never type their password.
  If the page shows a login form, ask them to sign in themselves, then continue.

## Fast list mode (default)

1. **Open Instagram in a new tab** (`https://www.instagram.com/`) and confirm
   the user is signed in (no password field). Any instagram.com page works.

2. **Inject the script.** Read `scripts/saves-list.js` from this skill's folder
   and pass its full text, unchanged, to the JavaScript tool. It returns its
   status at once and keeps reading in the background. A badge at the top of
   the page shows the count. Settings, if needed, go in
   `window.IG_SAVES_LIST_CONFIG = {...}` before injecting (see the script's
   header; the defaults are fine).

3. **Poll** with `igSavesList.status()`: `status`, `found`, `pages`, `more`,
   `seconds`. Expect about 8 saves a second, so a list of 10,000 takes about
   20 minutes. Poll every 10 seconds at first, then every minute or two
   (batch waits between checks), and give the user a progress line now and
   then. Don't navigate the tab while it runs.

4. **Read the result** when `status` is no longer `running`:

   | status | meaning | what to do |
   |---|---|---|
   | `done` | read the whole list (Instagram said there's no more) | report the count and time; the oldest-saves panel is open on the page |
   | `blocked` | Instagram answered "try again later" or HTTP 429 | stop; tell the user to wait (an hour or more). `igSavesList.start()` later continues from where it stopped, in the same tab |
   | `stopped` | `igSavesList.stop()` or the page limit | `igSavesList.start()` continues |
   | `error` | not signed in, or repeated network failures | report `reason`; if not signed in, ask the user to sign in |

5. **Show the oldest saves.** The panel lists them oldest first (#1 is the
   very bottom of the Saved list) with links. Take a screenshot so the user
   sees it. `igSavesList.show()` opens it again.

6. **Export, if the user wants the list.** Pull it in pages of 300 and write
   it to a local file (default `instagram-saves-YYYY-MM-DD.tsv` in the current
   working folder, header `n	url	type	owner	posted	caption`):

   ```js
   igSavesList.tsv(0, 300)    // then igSavesList.tsv(300, 300), ... until it returns ""
   ```

   `n` 1 is the most recently saved, so the last rows are the oldest. `posted`
   is when the post was published (Instagram doesn't give the save date).
   `caption` is cut to 300 characters. Use your file-writing tool, not the
   badge's Download button. The list is the user's private data: keep it local
   and don't publish or send it anywhere unless they ask.

7. **Close the tab** you opened, unless the user wants to keep looking.

## Scroll mode

1. **Open Instagram in a new tab** as above. For one collection instead of all
   saves, open `https://www.instagram.com/<username>/saved/` and then that
   collection's page (`/<username>/saved/<name>/<id>/`) first.

2. **Inject** `scripts/scroll-saves.js` the same way. It returns
   `{status: 'navigating'}`, finds the username from the sidebar, opens All
   posts, and starts scrolling. Settings go in `window.IG_SAVES_CONFIG`.

3. **Poll** `igSaves.status()` every 3 to 5 seconds. Past about 1,500 saves
   Instagram's own page slows down a lot (its redraws block the page for
   seconds, and the JavaScript tool may time out); that is not a script fault.
   Poll less often then (every 30 to 60 seconds). While it runs:
   - Don't navigate the tab, open posts, or put it in the background:
     Instagram only loads more posts in a visible tab. Chrome also counts a
     minimized or fully covered window as hidden. If `tabHidden` is true or
     `note` says paused, ask the user to bring the browser window to the front.
   - Don't send scroll actions of your own.
   - If `status` stays `navigating` for more than 20 seconds, or the tab
     reloaded onto the saved page (then `igSaves` is undefined), inject the
     script once more on that page.

4. **Read the result**: `done` (no more posts after repeated tries; the page is
   at the bottom), `blocked`, `stopped` (`igSaves.start()` continues on the
   same page) or `error` (report `reason`; if no username was found, ask the
   user for it and open `/<username>/saved/all-posts/` yourself). On a very
   long list, `done` can come early because Instagram's grid stops loading;
   if the count looks low, offer fast list mode.

5. **Export** with `igSaves.tsv(0, 300)` and so on; columns `n url type alt`,
   where `alt` is Instagram's image description.

## Finding something in the saves

Export first, then search the file. In fast list mode search `caption` and
`owner`; in scroll mode, `alt`. Captions and alt text are often vague, so
offer the matching links rather than claiming an exact match.

## Changing the scripts

`dist/bookmarklet.txt`, `dist/bookmarklet-list.txt` and `docs/index.html` (the
install page, from `tools/install-page.html`) are built from the two scripts.
After editing, run `node tools/build-bookmarklet.js` and commit the results.

## Good manners with Instagram

- Both run at full speed by default; the user wants it fast. Fast list mode
  makes one request per 21 or so saves, one after another, never in parallel.
  If Instagram blocks it (`blocked`), suggest waiting and retrying later, or a
  pause between pages: `window.IG_SAVES_LIST_CONFIG = { delayMs: 1500 }`
  (scroll mode: `window.IG_SAVES_CONFIG = { minDelayMs: 900, maxDelayMs: 1800 }`).
- Run it once per session, not in a loop.
- Automated browsing may conflict with Instagram's terms; these scripts only
  read the user's own saves, but the user decides whether to run them.
