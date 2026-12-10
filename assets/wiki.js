/* Wiki engine. You should not need to edit this: use settings.ini and the pages folder. */
(async function () {
  const app = document.getElementById('app');
  const params = new URLSearchParams(location.search);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const key = s => String(s).normalize('NFC').toLowerCase().replace(/[_\-\s]+/g, ' ').trim();
  const urlPath = p => p.replace(/^\//, '').split('/').map(encodeURIComponent).join('/');
  const fileName = p => p.split('/').pop();
  const noExt = n => n.replace(/\.[^.]+$/, '');
  const pageLink = n => 'page.html?p=' + encodeURIComponent(n);
  const get = async u => {
    const r = await fetch(u, { cache: 'no-cache' });
    if (!r.ok) throw new Error(u + ' (' + r.status + ')');
    return r.text();
  };

  /* ---------- reading .ini files ---------- */
  function parseIni(text) {
    const out = {}; let section = null;
    for (const line of text.replace(/^﻿/, '').split(/\r?\n/)) {
      const t = line.trim();
      const head = t.match(/^\[([a-z_ ]+)\]$/i);
      if (head) { section = head[1].toLowerCase(); out[section] = []; continue; }
      if (!section || t.startsWith(';')) continue;
      out[section].push(line);
    }
    return out;
  }
  const pairs = lines => (lines || []).map(l => {
    const t = l.trim();
    if (t.startsWith('#') && !t.includes('=')) return [null, t.replace(/^#+\s*/, '')];
    const i = t.indexOf('=');
    return i < 1 ? null : [t.slice(0, i).trim(), t.slice(i + 1).trim()];
  }).filter(Boolean);
  const asObject = lines => Object.fromEntries(pairs(lines).filter(p => p[0]).map(p => [p[0].toLowerCase(), p[1]]));

  /* ---------- load everything ---------- */
  let settings = {}, roster, pages = [];
  const images = new Map();
  try {
    const ini = parseIni(await get('settings.ini').catch(() => ''));
    for (const s in ini) settings[s] = asObject(ini[s]);
    const raw = await get('roster.json');
    if (raw.startsWith('---')) throw new Error('roster.json was not built. See the README (GitHub Pages or preview.py).');
    roster = JSON.parse(raw);
    for (const p of roster.images) {
      if (!/\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i.test(p)) continue;
      images.set(key(fileName(p)), urlPath(p));
      images.set(key(noExt(fileName(p))), urlPath(p));
    }
    pages = (await Promise.all(roster.pages.map(async path => {
      try { return readPage(path, await get(urlPath(path))); } catch (e) { console.warn(e); return null; }
    }))).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
  } catch (e) {
    app.innerHTML = '<h1>The wiki could not load</h1><p>' + esc(e.message) + '</p>' +
      (location.protocol === 'file:' ? '<p>Opening the file directly does not work. Run <b>preview.py</b> or upload to GitHub.</p>' : '');
    return;
  }

  function readPage(path, text) {
    const ini = parseIni(text);
    const fields = pairs(ini.infobox);
    const info = asObject(ini.infobox);
    const name = noExt(fileName(path));
    const body = (ini.content || []).join('\n').trim();
    const page = { name, body, fields, type: info.type || 'Other', summary: info.summary || '' };
    page.image = findImage((info.image || '').replace(/[{}]/g, '')) || findImage(name);
    page.imageWanted = (info.image || '').replace(/[{}]/g, '').trim();
    // preview text for search results (infobox answers and the article, without markup)
    page.rest = [...fields.filter(f => f[0] && !['type', 'image', 'summary', 'caption'].includes(f[0].toLowerCase())).map(f => f[1]), body]
      .join(' ').replace(/\{[^}]*\}/g, ' ').replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*]+/g, ' ').replace(/\s+/g, ' ');
    page.text = [name, page.type, page.summary, page.rest].join(' ');
    return page;
  }
  function findImage(name) { return name && images.get(key(name)) || ''; }
  const isPlaceholder = n => !n || key(n) === 'insert image name';

  /* ---------- settings ---------- */
  const wiki = settings.wiki || {}, colors = settings.colors || {}, layout = settings.layout || {};
  const title = wiki.title || 'My Wiki';
  const css = (n, v) => v && document.documentElement.style.setProperty(n, v);
  for (const n in colors) css('--' + (n === 'background' ? 'bg' : n.replace(/_/g, '-')), colors[n]);
  css('--page', layout.page_width && parseInt(layout.page_width) + 'px');
  css('--infobox', layout.infobox_width && parseInt(layout.infobox_width) + 'px');
  css('--bodyimg', layout.body_image_width && parseInt(layout.body_image_width) + 'px');
  css('--font', layout.font);
  const logo = findImage(wiki.logo);
  document.querySelector('.brand').innerHTML = (logo ? `<img src="${logo}" alt="">` : '') + esc(title);
  document.querySelector('footer').textContent = wiki.footer || '';

  /* ---------- text formatting ---------- */
  const byName = new Map(pages.map(p => [key(p.name), p]));
  const IMG = /\{([^{}\n]+)\}/g;

  function inline(s) {
    return esc(s)
      .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, target, label) => {
        const raw = target.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
        const p = byName.get(key(raw));
        return p ? `<a href="${pageLink(p.name)}">${label || target}</a>`
                 : `<a class="new" title="No page with this name yet">${label || target}</a>`;
      })
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  }

  // { name | left/right/center | small/large/full | caption }
  function readTag(inside) {
    const [name, ...rest] = inside.split('|').map(x => x.trim());
    const tag = { name, side: '', size: '', caption: '' };
    for (const part of rest) {
      const w = part.toLowerCase();
      if (['left', 'right', 'center'].includes(w)) tag.side = w;
      else if (['small', 'large', 'full'].includes(w)) tag.size = w;
      else tag.caption = part;
    }
    return tag;
  }
  function figure(tag, cls) {
    const src = findImage(tag.name);
    const cap = tag.caption ? `<figcaption>${inline(tag.caption)}</figcaption>` : '';
    const inner = src ? `<img src="${src}" alt="${esc(tag.caption || tag.name)}">`
                      : `<div class="missing">Image not found:<br>images/${esc(tag.name)}</div>`;
    return `<figure class="${cls}" ${tag.side ? '' : 'data-auto'}>${inner}${cap}</figure>`;
  }
  const single = t => figure(t, `fig ${t.size === 'full' ? 'full' : t.side || 'right'} ${t.size === 'full' ? '' : t.size}`);

  function render(body) {
    let html = '', para = [], list = [], pics = [];
    const heads = [];
    const flushPara = () => { if (para.length) html += `<p>${para.map(inline).join(' ')}</p>`; para = []; };
    const flushList = () => { if (list.length) html += `<ul>${list.map(i => `<li>${inline(i)}</li>`).join('')}</ul>`; list = []; };
    const flushPics = () => {
      if (pics.length === 1) html += single(pics[0]);
      else if (pics.length) html += `<div class="gallery"><div class="row">${pics.map(t => figure({ ...t, side: 'row' }, '')).join('')}</div></div>`;
      pics = [];
    };
    for (const line of body.split('\n')) {
      const found = [...line.matchAll(IMG)].map(m => readTag(m[1])).filter(t => !isPlaceholder(t.name));
      const t = line.replace(IMG, '').trim();
      if (found.length && !t) { flushPara(); flushList(); pics.push(...found); continue; }
      if (!t) { if (line.trim()) continue; flushPara(); flushList(); continue; }
      flushPics();
      const h = t.match(/^(#{2,3})\s+(.*)/);
      const li = t.match(/^[-•]\s+(.*)/);
      if (h) {
        flushPara(); flushList();
        const id = 's' + heads.length;
        heads.push({ id, level: h[1].length, text: h[2] });
        html += `<h${h[1].length} id="${id}">${inline(h[2])}</h${h[1].length}>` + found.map(single).join('');
      } else if (li) {
        flushPara(); html += found.map(single).join(''); list.push(li[1]);
      } else {
        flushList();
        // an image written inside a sentence is placed beside that paragraph
        if (found.length) { flushPara(); html += found.map(single).join(''); }
        para.push(t);
      }
    }
    flushPara(); flushList(); flushPics();
    let toc = '';
    if (heads.length >= 3 && !/^(no|false|off)$/i.test(layout.show_contents || ''))
      toc = `<div class="toc"><ol>${heads.map(h => `<li class="l${h.level}"><a href="#${h.id}">${inline(h.text)}</a></li>`).join('')}</ol></div>`;
    return toc + html;
  }

  /* ---------- views ---------- */
  const thumb = p => `<div class="thumb">${p.image ? `<img src="${p.image}" alt="" loading="lazy">` : esc([...p.name][0].toUpperCase())}</div>`;
  const order = ((settings.roster || {}).order || '').split(',').map(key).filter(Boolean);
  const rank = t => { const i = order.indexOf(key(t)); return i < 0 ? 999 : i; };
  const typeMap = new Map(pages.map(p => [key(p.type), p.type]));
  const types = [...typeMap.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const ofType = k => pages.filter(p => key(p.type) === k);

  const views = {
    index() {
      document.title = title;
      const banner = findImage(wiki.home_banner);
      app.innerHTML = (banner ? `<img class="banner" src="${banner}" alt="">` : '') +
        `<h1>${esc(title)}</h1><p class="muted">${esc(wiki.tagline || '')}</p><p>${inline(wiki.welcome || '')}</p>` +
        (types.map(k => `<h2>${esc(typeMap.get(k))} <span class="muted">(${ofType(k).length})</span></h2><div class="grid">` +
          ofType(k).map(p => `<a class="card" href="${pageLink(p.name)}">${thumb(p)}<div class="info"><strong>${esc(p.name)}</strong><small>${esc(p.summary)}</small></div></a>`).join('') +
          '</div>').join('') || '<p>No pages yet. Add a .ini file to the <b>pages</b> folder.</p>');
    },

    search() {
      document.title = 'Search - ' + title;
      document.querySelector('.quick').style.display = 'none';
      app.innerHTML = `<h1>Search</h1><input type="search" class="search-big" id="q" placeholder="Type a name, place, word…" aria-label="Search">
        <div class="chips"></div><p class="muted" id="count"></p><div id="results"></div>`;
      const q = app.querySelector('#q'), chips = app.querySelector('.chips');
      q.value = params.get('q') || '';
      let filter = '';
      chips.innerHTML = ['', ...types].map(k => `<button class="chip ${k ? '' : 'on'}" data-t="${esc(k)}">${esc(k ? typeMap.get(k) : 'All')}</button>`).join('');
      const run = () => {
        const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
        const hit = s => {
          if (!words.length) return esc(s);
          const re = new RegExp('(' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
          return s.split(re).map((part, i) => i % 2 ? `<mark>${esc(part)}</mark>` : esc(part)).join('');
        };
        const found = pages
          .filter(p => (!filter || key(p.type) === filter) && words.every(w => p.text.toLowerCase().includes(w)))
          .sort((a, b) => score(b) - score(a));
        function score(p) { return words.filter(w => p.name.toLowerCase().includes(w)).length; }
        app.querySelector('#count').textContent = found.length + (found.length === 1 ? ' page' : ' pages');
        app.querySelector('#results').innerHTML = found.map(p => {
          const at = words.length ? p.rest.toLowerCase().indexOf(words[0]) : -1;
          const snip = at >= 0 ? '…' + p.rest.slice(Math.max(0, at - 60), at + 100) + '…' : p.summary;
          return `<a class="result" href="${pageLink(p.name)}">${thumb(p)}<div><strong>${hit(p.name)}</strong><span class="tag">${esc(p.type)}</span><p>${hit(snip)}</p></div></a>`;
        }).join('');
      };
      q.addEventListener('input', run);
      chips.addEventListener('click', e => {
        if (!e.target.dataset || e.target.dataset.t === undefined) return;
        filter = e.target.dataset.t;
        chips.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === e.target));
        run();
      });
      run(); q.focus();
    },

    page() {
      const p = byName.get(key(params.get('p') || ''));
      if (!p) { app.innerHTML = '<h1>Page not found</h1><p><a href="search.html">Search the wiki</a></p>'; return; }
      document.title = p.name + ' - ' + title;
      let rows = '';
      for (const [label, value] of p.fields) {
        if (label === null) { rows += `<tr><th class="section" colspan="2">${esc(value)}</th></tr>`; continue; }
        if (['type', 'image', 'summary', 'caption'].includes(label.toLowerCase()) || !value) continue;
        const tags = [...value.matchAll(IMG)].map(m => readTag(m[1])).filter(t => !isPlaceholder(t.name));
        const text = value.replace(IMG, '').trim();
        if (!text && !tags.length) continue;
        rows += `<tr><th>${esc(label)}</th><td>${inline(text)}${tags.map(t => figure({ ...t, side: 'cell' }, '')).join('')}</td></tr>`;
      }
      // hide section titles that have no filled-in rows under them
      rows = rows.replace(/<tr><th class="section"[^>]*>[^<]*<\/th><\/tr>(?=<tr><th class="section"|$)/g, '');
      const caption = (p.fields.find(f => f[0] && f[0].toLowerCase() === 'caption') || [])[1];
      const portrait = p.image
        ? `<figure class="portrait"><img src="${p.image}" alt="${esc(p.name)}">${caption ? `<figcaption>${inline(caption)}</figcaption>` : ''}</figure>`
        : (isPlaceholder(p.imageWanted) ? '' : `<div class="missing">Image not found:<br>images/${esc(p.imageWanted)}</div>`);
      app.innerHTML = `<h1>${esc(p.name)}</h1><div class="sub">${esc(p.type)}${p.summary ? ' · ' + inline(p.summary) : ''}</div>
        <article class="article"><aside class="infobox"><div class="title">${esc(p.name)}</div>${portrait}<table>${rows}</table></aside>${render(p.body)}</article>`;

      // wide pictures with no position chosen get centred instead of squeezed to the side
      app.querySelectorAll('figure.fig[data-auto] img').forEach(img => {
        const fit = () => {
          const f = img.closest('figure');
          if (img.naturalWidth / img.naturalHeight > 1.45 && !f.classList.contains('full')) f.classList.replace('right', 'center');
        };
        img.complete ? fit() : img.addEventListener('load', fit);
      });
      app.addEventListener('click', e => {
        if (e.target.tagName !== 'IMG') return;
        const z = document.createElement('div');
        z.className = 'zoom';
        z.innerHTML = `<img src="${e.target.getAttribute('src')}" alt="">`;
        z.onclick = () => z.remove();
        document.addEventListener('keydown', k => k.key === 'Escape' && z.remove(), { once: true });
        document.body.append(z);
      });
      if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
  };
  views[document.body.dataset.view]();
})();
