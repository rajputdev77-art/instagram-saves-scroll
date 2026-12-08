/*
 * Instagram Saves Scroller v1.1.0
 * https://github.com/rajputdev77-art/instagram-saves-scroll
 *
 * One click: opens your Instagram "Saved" posts and scrolls them to the very
 * bottom, collecting every saved post link on the way. Read-only: it never
 * likes, unsaves or opens a post. A small badge in the corner shows progress.
 *
 * Run it on any instagram.com page while signed in. From the home page it
 * walks Profile > Saved > All posts by itself. On a saved collection
 * (/<username>/saved/<name>/<id>/) it scrolls that collection instead.
 *
 * Ways to run it:
 *   - the bookmark button (see README / install page), one click
 *   - paste this whole file into the browser DevTools console
 *   - an AI agent injects it with a browser JavaScript tool
 *
 * It returns at once and keeps going in the background. Then:
 *   igSaves.status()          progress: status, found, minutes, atBottom ...
 *   igSaves.stop()            stop early
 *   igSaves.start()           resume after stop / block / time limit
 *   igSaves.tsv(0, 300)       saved posts 0..299 as tab-separated lines
 *   igSaves.items(0, 300)     the same as objects
 *   igSaves.csv()             everything as CSV text
 *   igSaves.download('csv')   save a file (also 'json')
 *
 * Optional settings, set BEFORE running:
 *   window.IG_SAVES_CONFIG = { minDelayMs: 900, maxDelayMs: 1800, idleRounds: 10,
 *                              stallMinutes: 4, maxMinutes: 90, badge: true };
 */
(() => {
  'use strict';

  const VERSION = '1.1.0';
  const prev = window.igSaves;
  if (prev && prev.state && /^(running|navigating)$/.test(prev.state.status)) {
    if (prev.showBadge) prev.showBadge();
    return prev.status();
  }

  const cfg = Object.assign(
    {
      minDelayMs: 900, // shortest pause between scroll steps
      maxDelayMs: 1800, // longest pause (random in between, to keep a human pace)
      stepViewport: 0.9, // how far one step scrolls, as a share of the window height
      idleRounds: 10, // steps at the bottom with nothing new before it calls it done
      stallMinutes: 4, // give up if no new post shows up for this long
      maxMinutes: 90, // hard stop for one run (resume with igSaves.start())
      badge: true, // show the progress badge in the corner
    },
    window.IG_SAVES_CONFIG || {}
  );

  const POST_RE = /\/(p|reel|tv)\/([A-Za-z0-9_-]+)/;
  const USER_LINK_RE = /^\/([A-Za-z0-9._]+)\/$/;
  const SAVED_GRID_RE = /^\/([A-Za-z0-9._]+)\/saved\/.+/; // all-posts or one collection

  let found = new Map();
  const state = {
    version: VERSION,
    status: 'idle',
    reason: '',
    path: location.pathname,
    startedAt: Date.now(),
    endedAt: null,
    steps: 0,
    idle: 0,
    note: '',
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pause = () => cfg.minDelayMs + Math.random() * (cfg.maxDelayMs - cfg.minDelayMs);
  const page = () => document.scrollingElement || document.documentElement;
  const atBottom = () => {
    const el = page();
    return el.scrollTop + el.clientHeight >= el.scrollHeight - 4;
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  async function waitFor(fn, ms = 10000) {
    const t = Date.now();
    while (Date.now() - t < ms) {
      const v = fn();
      if (v) return v;
      await sleep(250);
    }
    return null;
  }

  // ---------- getting to the saved posts ----------

  function myUsername() {
    const m = location.pathname.match(/^\/([A-Za-z0-9._]+)\/saved\//);
    if (m) return m[1];
    const links = [...document.querySelectorAll('a[href]')].filter(
      (a) => USER_LINK_RE.test(a.getAttribute('href') || '') && a.querySelector('img') && visible(a)
    );
    const byText = links.find((a) => /^profile$/i.test(a.innerText.trim()));
    // The sidebar (left on desktop, bottom on narrow screens) holds your own profile picture.
    const inNav = links.find((a) => {
      const r = a.getBoundingClientRect();
      return r.width < 300 && (r.left < 150 || r.top > window.innerHeight - 120);
    });
    const a = byText || inNav;
    return a ? a.getAttribute('href').match(USER_LINK_RE)[1] : null;
  }

  // Clicking Instagram's own links changes pages without a reload, so this script keeps running.
  async function follow(selector, isThere) {
    const link = await waitFor(() => [...document.querySelectorAll(selector)].find(visible));
    if (!link) return false;
    link.click();
    return !!(await waitFor(() => isThere(location.pathname)));
  }

  async function goToSaves(user) {
    const p = () => location.pathname;
    if (p() !== `/${user}/` && !p().startsWith(`/${user}/saved/`)) {
      if (!(await follow(`a[href="/${user}/"]`, (x) => x === `/${user}/`))) return false;
    }
    if (p() === `/${user}/`) {
      if (!(await follow(`a[href="/${user}/saved/"]`, (x) => x.startsWith(`/${user}/saved/`)))) return false;
    }
    if (p() === `/${user}/saved/`) {
      if (!(await follow(`a[href="/${user}/saved/all-posts/"]`, (x) => SAVED_GRID_RE.test(x)))) return false;
    }
    return SAVED_GRID_RE.test(p());
  }

  // ---------- scrolling and collecting ----------

  function collect() {
    let added = 0;
    const root = document.querySelector('main') || document;
    for (const a of root.querySelectorAll('a[href]')) {
      const m = (a.getAttribute('href') || '').match(POST_RE);
      if (!m || found.has(m[2])) continue;
      const icons = [...a.querySelectorAll('svg[aria-label]')]
        .map((s) => s.getAttribute('aria-label'))
        .join(' ');
      let type = m[1] === 'p' ? 'post' : m[1];
      if (/clip|reel/i.test(icons)) type = 'reel';
      else if (/carousel/i.test(icons)) type = 'carousel';
      else if (/video/i.test(icons)) type = 'video';
      const img = a.querySelector('img');
      found.set(m[2], {
        n: found.size + 1,
        url: `https://www.instagram.com/${m[1]}/${m[2]}/`,
        type,
        alt: ((img && img.alt) || '').replace(/\s+/g, ' ').trim().slice(0, 300),
      });
      added++;
    }
    return added;
  }

  function loading() {
    return !!document.querySelector(
      'main [role="progressbar"], main svg[aria-label^="Loading"], main [data-visualcompletion="loading-state"]'
    );
  }

  function blockedText() {
    for (const d of document.querySelectorAll('[role="dialog"], [role="alertdialog"]')) {
      const t = (d.innerText || '').replace(/\s+/g, ' ').trim();
      if (/try again later|wait a few minutes|restrict certain activity|something went wrong/i.test(t)) {
        return t.slice(0, 200);
      }
    }
    return '';
  }

  function finish(status, reason) {
    state.status = status;
    state.reason = reason;
    state.endedAt = Date.now();
    state.note = '';
    if (status === 'done') window.scrollTo(0, page().scrollHeight);
    console.log(`[igSaves] ${status}: ${reason}. ${found.size} saved posts collected.`);
    renderBadge();
  }

  async function run() {
    const runStart = Date.now();
    let lastNewAt = Date.now();
    collect();
    renderBadge();
    while (state.status === 'running') {
      if (location.pathname !== state.path) return finish('stopped', `page changed to ${location.pathname}`);
      const blocked = blockedText();
      if (blocked) return finish('blocked', `Instagram says: ${blocked}`);
      if (Date.now() - runStart > cfg.maxMinutes * 60000) {
        return finish('stopped', `time limit of ${cfg.maxMinutes} minutes (run igSaves.start() to continue)`);
      }
      if (document.hidden) {
        // Hidden tabs do not load more posts, so wait instead of counting idle steps.
        state.note = 'paused: the tab is in the background; bring it to the front';
        lastNewAt = Date.now();
        await sleep(1000);
        continue;
      }
      state.note = '';

      const el = page();
      const heightBefore = el.scrollHeight;
      const topBefore = el.scrollTop;
      window.scrollBy(0, Math.round(window.innerHeight * cfg.stepViewport));
      state.steps++;
      await sleep(pause());

      const added = collect();
      const grew = page().scrollHeight > heightBefore;
      const moved = page().scrollTop !== topBefore;
      if (added) lastNewAt = Date.now();

      if (added || grew) {
        state.idle = 0;
      } else if ((atBottom() || !moved) && !loading()) {
        state.idle++;
        if (state.idle % 3 === 0) {
          // Nudge: step back up and down again so Instagram notices the bottom.
          window.scrollBy(0, -window.innerHeight);
          await sleep(500);
          window.scrollTo(0, page().scrollHeight);
          await sleep(pause());
          if (collect()) {
            state.idle = 0;
            lastNewAt = Date.now();
          }
        }
      }
      renderBadge();

      if (state.idle >= cfg.idleRounds) return finish('done', 'reached the bottom of the saved posts');
      if (Date.now() - lastNewAt > cfg.stallMinutes * 60000) {
        return finish('done', `no new posts for ${cfg.stallMinutes} minutes; treated as the bottom`);
      }
    }
  }

  // ---------- the corner badge (built with DOM calls only, no HTML strings) ----------

  const BADGE_ID = 'ig-saves-scroller-badge';
  let badgeClosed = false;

  function button(label, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText =
      'all:unset;cursor:pointer;padding:4px 9px;border-radius:6px;background:#fff;color:#111;font-weight:600;font-size:12px';
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    return b;
  }

  function renderBadge() {
    if (!cfg.badge || badgeClosed || !document.body) return;
    let el = document.getElementById(BADGE_ID);
    if (!el) {
      el = document.createElement('div');
      el.id = BADGE_ID;
      el.setAttribute('role', 'status');
      el.style.cssText =
        'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483647;display:flex;gap:10px;align-items:center;' +
        'max-width:360px;padding:10px 12px;border-radius:10px;background:#111;color:#fff;' +
        'font:13px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.35)';
      document.body.appendChild(el);
    }
    const n = found.size;
    const texts = {
      idle: 'Instagram saves: ready',
      navigating: 'Opening your saved posts…',
      running: state.note
        ? `Paused at ${n} saved posts: keep this tab in front`
        : `Scrolling to the bottom… ${n} saved posts loaded`,
      done: `Reached the bottom: ${n} saved posts`,
      stopped: `Stopped at ${n} saved posts`,
      blocked: `Instagram asked to slow down. ${n} loaded; try again later`,
      error: `Something went wrong: ${state.reason}`,
    };
    const text = document.createElement('span');
    text.textContent = texts[state.status] || state.status;
    const parts = [text];
    if (state.status === 'running' || state.status === 'navigating') {
      parts.push(button('Stop', () => api.stop()));
    } else {
      if (n) parts.push(button('Download list', () => api.download('csv')));
      if (state.status === 'stopped' && SAVED_GRID_RE.test(location.pathname)) {
        parts.push(button('Resume', () => api.start()));
      }
      parts.push(
        button('×', () => {
          badgeClosed = true;
          el.remove();
        })
      );
    }
    el.replaceChildren(...parts);
  }

  // ---------- main ----------

  async function begin() {
    state.status = 'navigating';
    renderBadge();
    if (!SAVED_GRID_RE.test(location.pathname)) {
      const user = myUsername();
      if (!user) {
        return finish('error', 'could not find your username; open your saved posts and run it again');
      }
      const ok = await goToSaves(user);
      if (state.status !== 'navigating') return; // stopped while on the way
      if (!ok) {
        // Fallback: a normal page load. The script stops here; run it once more on the saved page.
        state.status = 'idle';
        location.assign(`/${user}/saved/all-posts/`);
        return;
      }
    }
    await waitFor(() => document.querySelector('main a[href*="/p/"], main a[href*="/reel/"]'), 10000);
    if (state.status !== 'navigating') return;
    state.status = 'idle';
    api.start();
  }

  const slice = (start = 0, count = 300) => [...found.values()].slice(start, start + count);
  const clean = (s) => String(s).replace(/[\t\r\n]+/g, ' ');

  const api = {
    version: VERSION,
    state,
    config: cfg,
    get _found() {
      return found;
    },
    status() {
      const el = page();
      return {
        status: state.status,
        reason: state.reason,
        note: state.note,
        found: found.size,
        steps: state.steps,
        idle: state.idle,
        minutes: Math.round(((state.endedAt || Date.now()) - state.startedAt) / 6000) / 10,
        atBottom: atBottom(),
        pageHeight: el.scrollHeight,
        tabHidden: document.hidden,
        path: location.pathname,
      };
    },
    start() {
      if (state.status === 'running') return api.status();
      if (state.status !== 'idle' && location.pathname !== state.path) {
        return { error: `Open ${state.path} again, or run the script fresh on this page.` };
      }
      // Re-running on the same saved page keeps what was already collected.
      if (prev && prev._found instanceof Map && prev.state && prev.state.path === location.pathname && !found.size) {
        found = prev._found;
      }
      state.path = location.pathname;
      state.status = 'running';
      state.reason = '';
      state.endedAt = null;
      state.idle = 0;
      run().catch((e) => finish('error', String((e && e.message) || e)));
      return api.status();
    },
    stop() {
      if (/^(running|navigating)$/.test(state.status)) finish('stopped', 'stopped by request');
      return api.status();
    },
    showBadge() {
      badgeClosed = false;
      renderBadge();
    },
    items: slice,
    tsv(start = 0, count = 300) {
      return slice(start, count)
        .map((x) => [x.n, x.url, x.type, clean(x.alt)].join('\t'))
        .join('\n');
    },
    csv() {
      const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
      return ['n,url,type,alt']
        .concat(slice(0, found.size).map((x) => [x.n, q(x.url), x.type, q(x.alt)].join(',')))
        .join('\n');
    },
    download(format = 'csv') {
      const isJson = format === 'json';
      const body = isJson ? JSON.stringify(slice(0, found.size), null, 2) : api.csv();
      const blob = new Blob([body], { type: isJson ? 'application/json' : 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `instagram-saves-${new Date().toISOString().slice(0, 10)}.${isJson ? 'json' : 'csv'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return `${found.size} saved posts written to ${a.download}`;
    },
  };

  window.igSaves = api;

  if (!/(^|\.)instagram\.com$/.test(location.hostname)) {
    location.href = 'https://www.instagram.com/';
    return { status: 'opening instagram.com; run it again there' };
  }
  begin().catch((e) => finish('error', String((e && e.message) || e)));
  return { status: 'navigating', note: 'started; check igSaves.status()' };
})();
