/*
 * Instagram Saves: fast list v1.0.0
 * https://github.com/rajputdev77-art/instagram-saves-scroll
 *
 * Reads your whole Instagram "Saved" list straight from Instagram, the same
 * data its own Saved page loads, without drawing the grid. Much faster than
 * scrolling on big lists, and it doesn't slow down as the list grows. When it
 * finishes, a panel shows your OLDEST saves first (the bottom of the list),
 * with links, and a button to download everything as a CSV file.
 *
 * Read-only: it only asks Instagram for your saved list, one page after
 * another, as your signed-in browser. It never likes, unsaves or opens a post,
 * and sends nothing anywhere else. It covers all saved posts (not a single
 * collection; use the scroll button for that).
 *
 * Run it on any instagram.com page while signed in: the bookmark button,
 * the DevTools console, or an AI agent's browser JavaScript tool.
 * It returns at once and keeps going in the background. Then:
 *   igSavesList.status()          progress: status, found, pages, seconds
 *   igSavesList.stop()            stop early
 *   igSavesList.start()           resume after a stop, block or error
 *   igSavesList.show()            open the oldest-saves panel again
 *   igSavesList.tsv(0, 300)       saved posts 0..299 as tab-separated lines
 *   igSavesList.items(0, 300)     the same as objects (n 1 = newest save)
 *   igSavesList.csv()             everything as CSV text
 *   igSavesList.download('csv')   save a file (also 'json')
 *
 * Optional settings, set BEFORE running:
 *   window.IG_SAVES_LIST_CONFIG = { delayMs: 0, maxPages: 2000, panel: true };
 */
(() => {
  'use strict';

  const VERSION = '1.0.0';
  const prev = window.igSavesList;
  if (prev && prev.state && prev.state.status === 'running') {
    return prev.status();
  }

  const cfg = Object.assign(
    {
      delayMs: 0, // pause between pages; 0 = as fast as Instagram answers
      maxPages: 2000, // safety stop (about 40,000 saves)
      panel: true, // show the oldest-saves panel when done
    },
    window.IG_SAVES_LIST_CONFIG || {}
  );

  const state = {
    version: VERSION,
    status: 'idle',
    reason: '',
    pages: 0,
    cursor: null,
    more: true,
    startedAt: null,
    endedAt: null,
  };
  const found = new Map();

  const appId = () => {
    const html = [...document.scripts].map((s) => s.textContent).join('\n');
    return (html.match(/"APP_ID":"(\d+)"/) || html.match(/"appId":"(\d+)"/) || [])[1] || '936619743392459';
  };
  const APP_ID = appId();
  const cookie = (name) => (document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)')) || [])[1] || '';

  // ---------- reading the list ----------
  // One page after another; each answer names the next page. (Instagram's
  // security policy blocks script-made workers, so this runs in the page.)
  function reader() {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let stopped = false;

    const pick = (iv) => {
      const c = (iv && iv.candidates) || [];
      const small = c.filter((x) => x.width >= 150).sort((a, b) => a.width - b.width)[0];
      return (small || c[c.length - 1] || {}).url || '';
    };
    const slim = (m) =>
      m && m.code
        ? {
            code: m.code,
            reel: m.product_type === 'clips',
            mediaType: m.media_type,
            owner: (m.user && m.user.username) || '',
            takenAt: m.taken_at || 0,
            caption: ((m.caption && m.caption.text) || '').replace(/\s+/g, ' ').trim().slice(0, 300),
            thumb:
              pick(m.image_versions2) ||
              (m.carousel_media && m.carousel_media[0] && pick(m.carousel_media[0].image_versions2)) ||
              '',
          }
        : null;

    async function getPage(o, cursor) {
      const url = o.base + '/api/v1/feed/saved/posts/' + (cursor ? `?max_id=${encodeURIComponent(cursor)}` : '');
      for (let attempt = 1; ; attempt++) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 30000);
        try {
          const r = await fetch(url, {
            credentials: 'include',
            signal: ctrl.signal,
            headers: { 'X-IG-App-ID': o.appId, 'X-Requested-With': 'XMLHttpRequest', 'X-CSRFToken': o.csrf },
          });
          let j = null;
          try {
            j = await r.json();
          } catch (e) {
            j = null;
          }
          if (r.status === 429 || (j && /wait a few minutes|try again later/i.test(j.message || ''))) {
            return { blocked: (j && j.message) || `HTTP ${r.status}` };
          }
          if (r.status === 401 || r.status === 403 || (j && j.require_login)) {
            return { error: 'Instagram says you are not signed in here. Sign in and run it again.' };
          }
          if (!r.ok || !j || j.status !== 'ok') throw new Error((j && j.message) || `HTTP ${r.status}`);
          return { data: j };
        } catch (e) {
          if (stopped) return { error: 'stopped' };
          if (attempt >= 3) return { error: String((e && e.message) || e) };
          await sleep(2000 * attempt);
        } finally {
          clearTimeout(timer);
        }
      }
    }

    async function loop(o, post) {
      let cursor = o.cursor;
      let pages = o.pages;
      while (!stopped) {
        if (pages >= o.maxPages) return post({ type: 'end', status: 'stopped', reason: `page limit of ${o.maxPages} reached` });
        const res = await getPage(o, cursor);
        if (stopped) return;
        if (res.blocked) return post({ type: 'end', status: 'blocked', reason: `Instagram says: ${res.blocked}` });
        if (res.error) return post({ type: 'end', status: 'error', reason: res.error });
        const j = res.data;
        const more = !!(j.more_available && j.next_max_id);
        cursor = j.next_max_id || null;
        pages++;
        post({ type: 'page', items: (j.items || []).map((it) => slim(it.media)).filter(Boolean), more, cursor, pages });
        if (!more) return post({ type: 'end', status: 'done', reason: 'read the whole saved list' });
        if (o.delayMs) await sleep(o.delayMs);
      }
    }

    return {
      loop,
      stop() {
        stopped = true;
      },
    };
  }

  let current = null; // the reader in progress, if any

  function add(x) {
    if (!x || found.has(x.code)) return;
    found.set(x.code, {
      n: found.size + 1,
      url: `https://www.instagram.com/${x.reel ? 'reel' : 'p'}/${x.code}/`,
      type: x.reel ? 'reel' : x.mediaType === 8 ? 'carousel' : x.mediaType === 2 ? 'video' : 'post',
      owner: x.owner,
      posted: x.takenAt ? new Date(x.takenAt * 1000).toISOString().slice(0, 10) : '',
      caption: x.caption,
      thumb: x.thumb,
    });
  }

  function onMessage(m) {
    if (state.status !== 'running') return;
    if (m.type === 'page') {
      m.items.forEach(add);
      state.pages = m.pages;
      state.more = m.more;
      state.cursor = m.cursor;
      renderBadge();
    } else if (m.type === 'end') {
      halt();
      finish(m.status, m.reason);
    }
  }

  function halt() {
    if (current) current.stop();
    current = null;
  }

  function startReading() {
    const r = reader();
    current = r;
    const opts = {
      base: location.origin,
      cursor: state.cursor,
      pages: state.pages,
      maxPages: cfg.maxPages,
      delayMs: cfg.delayMs,
      appId: APP_ID,
      csrf: cookie('csrftoken'),
    };
    const post = (m) => {
      if (current === r) onMessage(m);
    };
    r.loop(opts, post).catch((e) => post({ type: 'end', status: 'error', reason: String((e && e.message) || e) }));
  }

  function finish(status, reason) {
    state.status = status;
    state.reason = reason;
    state.endedAt = Date.now();
    console.log(`[igSavesList] ${status}: ${reason}. ${found.size} saved posts.`);
    renderBadge();
    if (status === 'done' && cfg.panel) api.show();
  }

  // ---------- badge and panel (DOM calls only, no HTML strings) ----------

  const BADGE_ID = 'ig-saves-list-badge';
  const PANEL_ID = 'ig-saves-list-panel';
  let badgeClosed = false;

  function el(tag, css, text) {
    const e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }

  function button(label, onClick, dark) {
    const b = el(
      'button',
      'all:unset;cursor:pointer;padding:5px 10px;border-radius:6px;font-weight:600;font-size:12px;' +
        (dark ? 'background:#111;color:#fff' : 'background:#fff;color:#111;border:1px solid #ccc')
    );
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    return b;
  }

  const secs = () => Math.round(((state.endedAt || Date.now()) - (state.startedAt || Date.now())) / 1000);
  const fmt = (n) => n.toLocaleString();

  function renderBadge() {
    if (badgeClosed || !document.body) return;
    let b = document.getElementById(BADGE_ID);
    if (!b) {
      b = el(
        'div',
        'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483647;display:flex;gap:10px;' +
          'align-items:center;max-width:420px;padding:10px 12px;border-radius:10px;background:#111;color:#fff;' +
          'font:13px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.35)'
      );
      b.id = BADGE_ID;
      b.setAttribute('role', 'status');
      document.body.appendChild(b);
    }
    const n = fmt(found.size);
    const texts = {
      running: `Reading your saved list… ${n} so far`,
      done: `All ${n} saved posts read in ${secs()} s`,
      stopped: `Stopped at ${n} saved posts`,
      blocked: `Instagram asked to slow down. ${n} read; try again later`,
      error: `Stopped at ${n}: ${state.reason}`,
    };
    const parts = [el('span', '', texts[state.status] || state.status)];
    const light = (label, fn) => {
      const x = button(label, fn, false);
      x.style.border = 'none';
      return x;
    };
    if (state.status === 'running') {
      parts.push(light('Stop', () => api.stop()));
    } else {
      if (found.size) parts.push(light('Oldest saves', () => api.show()));
      if (found.size) parts.push(light('Download list', () => api.download('csv')));
      if (state.more && found.size) parts.push(light('Resume', () => api.start()));
      parts.push(
        light('×', () => {
          badgeClosed = true;
          b.remove();
        })
      );
    }
    b.replaceChildren(...parts);
  }

  function showPanel() {
    let p = document.getElementById(PANEL_ID);
    if (p) p.remove();
    const all = [...found.values()];
    const oldestFirst = all.slice().reverse();
    let shown = 0;

    p = el(
      'div',
      'position:fixed;top:70px;right:16px;z-index:2147483646;width:400px;max-width:calc(100vw - 32px);' +
        'max-height:calc(100vh - 90px);overflow:auto;background:#fff;color:#111;border-radius:12px;' +
        'box-shadow:0 10px 40px rgba(0,0,0,.35);font:13px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:14px'
    );
    p.id = PANEL_ID;

    const head = el('div', 'display:flex;align-items:center;gap:8px;margin-bottom:4px');
    head.append(el('strong', 'font-size:15px;flex:1', 'Your oldest saves'), button('×', () => p.remove(), false));
    const sub = el(
      'div',
      'color:#666;margin-bottom:10px',
      `${fmt(all.length)} saved posts. The bottom of your list comes first here: #1 is the oldest.`
    );
    const actions = el('div', 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px');
    actions.append(button('Download list (CSV)', () => api.download('csv'), true));
    if (oldestFirst[0]) {
      actions.append(button('Open the oldest save', () => window.open(oldestFirst[0].url, '_blank', 'noopener'), false));
    }
    const grid = el('div', 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px');
    const more = button('Show 60 more (newer)', () => addTiles(60), false);
    more.style.marginTop = '12px';

    function addTiles(k) {
      const next = oldestFirst.slice(shown, shown + k);
      next.forEach((x, i) => {
        const a = el('a', 'display:block;min-width:0;color:#111;text-decoration:none');
        a.href = x.url;
        a.target = '_blank';
        a.rel = 'noopener';
        a.title = x.caption || x.url;
        const box = el('div', 'position:relative;aspect-ratio:1/1;background:#eee;border-radius:6px;overflow:hidden');
        if (x.thumb) {
          const img = el('img', 'width:100%;height:100%;object-fit:cover;display:block');
          img.loading = 'lazy';
          img.alt = x.caption ? x.caption.slice(0, 80) : `${x.type} by ${x.owner}`;
          img.src = x.thumb;
          box.append(img);
        }
        box.append(
          el(
            'span',
            'position:absolute;left:4px;top:4px;background:rgba(0,0,0,.65);color:#fff;font-size:11px;padding:1px 5px;border-radius:4px',
            `#${shown + i + 1}`
          )
        );
        a.append(
          box,
          el(
            'div',
            'font-size:11px;color:#555;margin-top:2px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis',
            `@${x.owner} · ${x.posted}`
          )
        );
        grid.append(a);
      });
      shown += next.length;
      if (shown >= oldestFirst.length) more.remove();
    }

    p.append(head, sub, actions, grid);
    addTiles(60);
    if (shown < oldestFirst.length) p.append(more);
    document.body.appendChild(p);
  }

  // ---------- API ----------

  const slice = (start = 0, count = 300) => [...found.values()].slice(start, start + count);
  const clean = (s) => String(s).replace(/[\t\r\n]+/g, ' ');
  const COLS = ['n', 'url', 'type', 'owner', 'posted', 'caption'];

  const api = {
    version: VERSION,
    state,
    config: cfg,
    status() {
      return {
        status: state.status,
        reason: state.reason,
        found: found.size,
        pages: state.pages,
        more: state.more,
        seconds: secs(),
      };
    },
    start() {
      if (state.status === 'running') return api.status();
      if (!/(^|\.)instagram\.com$/.test(location.hostname)) {
        return { error: 'Run this on instagram.com while signed in.' };
      }
      state.status = 'running';
      state.reason = '';
      state.endedAt = null;
      if (!state.startedAt || !found.size) state.startedAt = Date.now();
      badgeClosed = false;
      renderBadge();
      startReading();
      return api.status();
    },
    stop() {
      if (state.status === 'running') {
        halt();
        finish('stopped', 'stopped by request');
      }
      return api.status();
    },
    show() {
      if (found.size) showPanel();
      return found.size;
    },
    items: (start, count) => slice(start, count).map(({ thumb, ...x }) => x),
    tsv(start = 0, count = 300) {
      return slice(start, count)
        .map((x) => COLS.map((c) => clean(x[c])).join('\t'))
        .join('\n');
    },
    csv() {
      const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
      return [COLS.join(',')]
        .concat(slice(0, found.size).map((x) => COLS.map((c) => (c === 'n' ? x.n : q(x[c]))).join(',')))
        .join('\n');
    },
    download(format = 'csv') {
      const isJson = format === 'json';
      const body = isJson ? JSON.stringify(api.items(0, found.size), null, 2) : api.csv();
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

  window.igSavesList = api;
  if (!/(^|\.)instagram\.com$/.test(location.hostname)) {
    location.href = 'https://www.instagram.com/';
    return { status: 'opening instagram.com; run it again there' };
  }
  return api.start();
})();
