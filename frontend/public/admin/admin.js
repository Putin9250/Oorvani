/* Oorvani admin: sign-in, menu, search, pop-ups and shared helpers. The sections live in the admin-*.js files.
   The session is an HttpOnly cookie, so no script on the page can read it. */
(function () {
  'use strict';
  var A = window.A = { S: { tab: 'dashboard', open: {} }, D: {}, V: {}, me: null }, S = A.S, root = document.getElementById('adm');
  var $ = A.$ = function (id) { return document.getElementById(id) }, all = A.all = function (q, r) { return [].slice.call((r || document).querySelectorAll(q)) };
  var esc = A.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) };
  A.inr = function (n) { return '\u20B9' + Number(n || 0).toLocaleString('en-IN') };
  A.slugify = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') };
  A.imgSrc = function (u) { u = String(u || ''); var c = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?![a-z]{1,3}_)(.+)$/i.exec(u); return c ? c[1] + 'f_auto,q_auto,c_limit,w_240/' + c[2] : /^https?:/.test(u) ? u.replace(/-1200\.(webp|jpg)$/, '-480.$1') : encodeURI('/' + u.replace(/^\//, '')) };
  A.dt = function (d) { return d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-' };
  A.day = function (d) { return d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '-' };
  A.ago = function (d) { var s = (Date.now() - new Date(d)) / 1000; return s < 3600 ? Math.max(1, Math.round(s / 60)) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : A.day(d) };
  A.pill = function (t, c) { return '<span class="pill ' + (c || '') + '">' + esc(t) + '</span>' };
  A.download = function (name, text, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/csv' })); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href) }, 5000) };
  A.csv = function (rows) { return '\ufeff' + rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); if (/^[=+@\t\r]/.test(v) || /^-\D/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v }).join(',') }).join('\r\n') };
  A.store = { get: function (k) { try { return JSON.parse(localStorage.getItem(k)) } catch (e) { return null } }, set: function (k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } } };
  try { sessionStorage.removeItem('oorvani_admin'); sessionStorage.removeItem('oorvani_admin_me') } catch (e) { } /* older versions kept the session here */

  A.toast = function (m, bad) { var t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.setAttribute('role', bad ? 'alert' : 'status'); t.textContent = m; var last = all('.toast').pop(), box = all('dialog[open]').pop() || root; box.appendChild(t); var low = box === root || box.classList.contains('page'); if (last && last.parentNode === box) t.style[low ? 'bottom' : 'top'] = (low ? innerHeight - last.getBoundingClientRect().top : last.getBoundingClientRect().bottom) + 8 + 'px'; setTimeout(function () { t.remove() }, bad ? 6000 : 3200) };
  var api = A.api = function (path, method, body) {
    return fetch('/api/admin' + path, { method: method || 'GET', headers: { 'Content-Type': 'application/json', 'x-oorvani-admin': '1' }, cache: 'no-store', body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {} }).then(function (j) { if (r.ok) return j; var e = new Error(j.error || (r.status >= 500 ? 'The server is not answering. It may be starting up, so try again in a minute.' : 'That did not work. Please try again.')); e.status = r.status; e.code = j.code; e.errors = j.errors; if (r.status === 401 && path !== '/login') { A.me = null; closeAll(); login('Your session has ended. Please sign in again.') } throw e }) },
        function () { throw new Error('Cannot reach the server. Check your connection and try again.') });
  };
  A.fail = function (e) { if (e.status !== 401) A.toast(e.message, true) };
  /* Tells the website to drop its saved pages, so a change shows at the next page load. */
  A.publish = function () { return fetch('/api/revalidate', { method: 'POST', headers: { 'x-oorvani-admin': '1' } }).catch(function () { }) };

  /* ---------- shared data: loaded when a section needs it, kept until it changes ---------- */
  var SRC = {
    products: function () { return api('/products').then(function (r) { return r.items.map(function (p) { ['images', 'colours', 'sizes', 'variants', 'sizePrices', 'collections', 'imageMeta', 'tags'].forEach(function (k) { p[k] = p[k] || [] }); p.attrs = p.attrs || {}; return p }) }) },
    fields: function () { return api('/fields').then(function (r) { return r.items }) }, posts: function () { return api('/posts').then(function (r) { return r.items }) }, seo: function () { return api('/seo').then(function (r) { return r.items }) },
    settings: function () { return api('/settings') }, collections: function () { return api('/collections').then(function (r) { return r.items }) },
    site: function () { return fetch('/api/site-index').then(function (r) { return r.json() }) }
  }, wait = {};
  A.need = function () { return Promise.all([].map.call(arguments, function (k) { if (A.D[k]) return A.D[k]; if (!wait[k]) wait[k] = SRC[k]().then(function (v) { delete wait[k]; return A.D[k] = v }, function (e) { delete wait[k]; throw e }); return wait[k] })) };
  A.reload = function () { [].forEach.call(arguments, function (k) { delete A.D[k] }); return A.need.apply(null, arguments) };
  var NAMES = { 'new-arrivals': 'New Arrivals', kurtas: 'Kurtas', 'co-ords': 'Co-ords', sarees: 'Sarees', sale: 'Sale' };
  A.cats = function () { var m = {}; Object.keys(NAMES).forEach(function (k) { m[k] = NAMES[k] }); (A.D.products || []).forEach(function (p) { m[p.category] = p.categoryLabel }); (A.D.collections || []).forEach(function (c) { m[c.slug] = c.name }); return m };

  /* ---------- pop-ups: real dialogs, so focus stays inside and returns afterwards ---------- */
  /* Every label is tied to the field that follows it. */
  var lid = 0; A.labels = function (r) { all('label:not([for])', r).forEach(function (l) { if (l.querySelector('input,select,textarea')) return; var f = l.nextElementSibling; while (f && !f.matches('input,select,textarea,.row,[contenteditable]')) f = f.nextElementSibling; if (f && f.classList.contains('row')) f = f.querySelector('input,select,textarea'); if (!f) return; if (f.isContentEditable) { l.id = l.id || 'l' + ++lid; f.setAttribute('aria-labelledby', l.id); f.setAttribute('role', 'textbox'); f.setAttribute('aria-multiline', 'true') } else { f.id = f.id || 'f' + ++lid; l.htmlFor = f.id } }) };
  /* Long forms and orders open as a page beside the menu; short questions open as a small window on top. Both are a <dialog>, so the rest of the code treats them alike. */
  A.modal = function (title, html, o) {
    o = o || {}; var d = document.createElement('dialog'), id = 'dlg' + ++lid, page = !!(o.wide || o.form), h2 = '<h2 id="' + id + '">' + esc(title) + '</h2>', mw = root.querySelector('.mw'); d.className = 'modal' + (page ? ' page' : ''); d.setAttribute('aria-labelledby', id);
    d.innerHTML = page ? '<div class="phead"><button class="btn alt sm" type="button" data-x>\u2190 Back</button>' + h2 + '<div class="row">' + (o.tools || '') + '</div></div><div class="pbody">' + html + '</div>' : '<div class="head">' + h2 + '<button class="btn alt sm" type="button" data-x>Close</button></div>' + html; root.appendChild(d);
    var m = { el: d, dirty: false, touch: function () { m.dirty = true }, close: function () { m.dirty = false; d.close() }, ask: function () { A.leave(null, m) } };
    d.addEventListener('input', function () { if (o.form) m.dirty = true }); d.addEventListener('cancel', function (e) { e.preventDefault(); m.ask() });
    d.addEventListener('close', function () { d.remove(); m.gone = true; if (page) { if (mw) mw.inert = false; if (/\/open$/.test(location.hash)) history.replaceState(null, '', '#/' + S.tab) } if (o.closed) o.closed() }); d.querySelector('[data-x]').onclick = m.ask;
    if (!page) d.addEventListener('mousedown', function (e) { if (e.target === d) m.ask() });
    d._m = m; A.labels(d); if (!page) d.showModal(); else { if (mw) mw.inert = true; if (!/\/open$/.test(location.hash)) history.pushState(null, '', '#/' + S.tab + '/open'); d.show() } return m;
  };
  var openPage = function () { var d = all('dialog.page[open]').pop(); return d && d._m };
  /* Closes the open page, after asking when something was changed, and then goes on. */
  A.leave = function (then, m) {
    m = m || openPage(); var on = function () { if (m) m.close(); else A.unsaved = null; if (then) then() }; if (m ? !m.dirty : !(A.unsaved && A.unsaved())) return on();
    A.confirm('Leave without saving?', 'Your changes here will be lost.', { ok: 'Leave without saving', no: 'Keep editing', danger: true }).then(function (y) { if (y) on() });
  };
  function closeAll() { all('dialog[open]').forEach(function (d) { d.close() }) }
  /* Asks yes or no. With "type", the person has to type a name first, for things that cannot be undone. With "fields", it returns what was filled in. */
  A.confirm = function (title, text, o) {
    o = o || {}; return new Promise(function (res) {
      var d = document.createElement('dialog'), out = null; d.className = 'modal small'; d.setAttribute('aria-label', title);
      d.innerHTML = '<form><h2>' + esc(title) + '</h2>' + (text ? '<p>' + (o.html ? text : esc(text)) + '</p>' : '') + (o.fields || []).map(function (f) { return f.type === 'checkbox' ? '<label class="row chkline"><input type="checkbox" name="' + f.name + '"' + (f.value ? ' checked' : '') + '> ' + esc(f.label) + '</label>' : '<label>' + esc(f.label) + '</label>' + (f.type === 'textarea' ? '<textarea name="' + f.name + '"' + (f.optional ? '' : ' required') + '></textarea>' : f.options ? '<select name="' + f.name + '">' + f.options.map(function (x) { return '<option value="' + esc(x[0]) + '">' + esc(x[1]) + '</option>' }).join('') + '</select>' : '<input type="' + (f.type || 'text') + '" name="' + f.name + '" value="' + esc(f.value) + '"' + (f.optional ? '' : ' required') + (f.attrs ? ' ' + f.attrs : '') + '>') }).join('') +
        (o.type ? '<label>Type <b>' + esc(o.type) + '</b> to confirm</label><input type="text" name="typed" autocomplete="off">' : '') + '<div class="row acts"><button class="btn' + (o.danger ? ' red' : '') + '" type="submit">' + esc(o.ok || 'Yes') + '</button><button class="btn alt" type="button" data-n>' + esc(o.no || 'Cancel') + '</button></div></form>';
      root.appendChild(d); A.labels(d); var f = d.querySelector('form'), y = f.querySelector('[type=submit]'); if (o.type) { y.disabled = true; f.typed.oninput = function () { y.disabled = f.typed.value.trim() !== o.type } }
      f.onsubmit = function (e) { e.preventDefault(); out = true; if (o.fields) { out = {}; o.fields.forEach(function (x) { var i = f.elements[x.name]; out[x.name] = x.type === 'checkbox' ? i.checked : i.value.trim() }) } d.close() }; d.querySelector('[data-n]').onclick = function () { d.close() };
      d.addEventListener('close', function () { d.remove(); res(out) }); d.showModal();
    });
  };
  window.addEventListener('beforeunload', function (e) { if ((A.unsaved && A.unsaved()) || all('dialog[open]').some(function (d) { return d._m && d._m.dirty })) { e.preventDefault(); e.returnValue = '' } });

  /* ---------- icons (Lucide, ISC licence) ---------- */
  var IC = {
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    boxes: '<path d="M3 9h18v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z"/><path d="M5 9V4h14v5"/><path d="M9 14h6"/>', home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z"/><path d="M9 21v-8h6v8"/>',
    dash: '<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>', pkg: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>', bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>', doc: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6"/><path d="M16 13H8M16 17H8"/>', search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/>', up: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>', ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/>', out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>', menu: '<path d="M4 12h16M4 6h16M4 18h16"/>', chev: '<path d="m6 9 6 6 6-6"/>', panel: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>', user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-10 6L2 7"/>', star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2L5.8 21 7 14.2 2 9.3l6.9-1Z"/>', tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4Z"/><circle cx="7.5" cy="7.5" r=".5"/>', grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'
  };
  var ic = A.ic = function (n, c) { return '<svg class="ic ' + (c || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>' };

  /* ---------- menu ---------- */
  var NAV = [
    { id: 'dashboard', l: 'Dashboard', i: 'dash' },
    { g: 'Sales', c: [{ id: 'orders', l: 'Orders', i: 'bag' }, { id: 'returns', l: 'Returns', i: 'undo' }, { id: 'customers', l: 'Customers', i: 'users' }, { id: 'messages', l: 'Messages', i: 'mail' }, { id: 'coupons', l: 'Coupons', i: 'tag' }] },
    { g: 'Catalogue', c: [{ id: 'products', l: 'Products', i: 'pkg' }, { id: 'stock', l: 'Stock', i: 'boxes' }, { id: 'collections', l: 'Collections', i: 'grid' }, { id: 'fields', l: 'Product fields', i: 'sliders' }, { id: 'import', l: 'Import / export', i: 'up' }, { id: 'reviews', l: 'Reviews', i: 'star' }] },
    { g: 'Content', c: [{ id: 'home', l: 'Home page', i: 'home' }, { id: 'posts', l: 'Blog', i: 'doc' }, { id: 'seo', l: 'SEO & metadata', i: 'globe' }, { id: 'subscribers', l: 'Newsletter', i: 'mail' }] }
  ];
  var flat = A.nav = function () { return NAV.reduce(function (o, n) { return o.concat(n.c || [n]) }, []) };
  var fromHash = function () { var t = location.hash.replace(/^#\/?/, '').split('/')[0]; return flat().some(function (x) { return x.id === t }) ? t : '' };

  function login(msg) {
    root.innerHTML = '<form class="login" id="lf"><img src="/assets/logo.webp" alt="Oorvani" width="139" height="34"><h1>Admin sign in</h1><p class="muted">Sign in with your admin email and password.</p><label for="le_m">Email</label><input type="email" id="le_m" autocomplete="username" required><label for="lk">Password</label><input type="password" id="lk" autocomplete="current-password" required><p class="err" id="le" role="alert">' + esc(msg || '') + '</p><button class="btn" type="submit">Sign in</button></form>';
    $('le_m').focus(); $('lf').onsubmit = function (e) {
      e.preventDefault(); var b = this.querySelector('button'); if (b.disabled) return; b.disabled = true; b.textContent = 'Signing in...'; $('le').textContent = '';
      var slow = setTimeout(function () { if ($('le')) $('le').textContent = 'The server is starting up. This can take a minute.' }, 6000);
      api('/login', 'POST', { email: $('le_m').value, password: $('lk').value }).then(start).catch(function (x) { b.disabled = false; b.textContent = 'Sign in'; $('le').textContent = x.message }).then(function () { clearTimeout(slow) });
    };
  }
  function start() { return api('/me').then(function (r) { A.me = r.user; A.env = r; A.D = {}; S.tab = fromHash() || flat()[0].id; shell(); show() }) }

  /* The number of return and exchange requests that need you (new, or pieces received), shown next to Returns in the menu. */
  A.setRetCount = function (c) { var b = root.querySelector('[data-tab="returns"] span'); if (!b) return; var n = (c.requested || 0) + (c.received || 0), x = b.querySelector('.nb'); if (x) x.remove(); if (n) b.insertAdjacentHTML('beforeend', '<b class="nb" aria-label="' + n + ' to do">' + n + '</b>') };
  A.retCount = function () { api('/returns/counts').then(A.setRetCount).catch(function () { }) };
  function shell() {
    var item = function (x) { return '<button class="it" data-tab="' + x.id + '" data-tip="' + esc(x.l) + '">' + ic(x.i) + '<span>' + esc(x.l) + '</span></button>' };
    root.innerHTML = '<div class="shell' + (A.store.get('oorvani_col') ? ' col' : '') + '"><aside class="sb"><div class="sb-top"><a class="logo" href="/" target="_blank" title="View the shop"><img src="/assets/logo-light.webp" width="122" height="30" alt="Oorvani"></a><button class="ib dim" id="cl" aria-label="Collapse the menu">' + ic('panel') + '</button></div><nav class="nv" aria-label="Admin">' +
      NAV.map(function (n) { return n.c ? '<div class="grp"><p class="gh">' + n.g + '</p>' + n.c.map(item).join('') + '</div>' : item(n) }).join('') +
      '</nav><div class="sb-bot"><a class="it" href="/" target="_blank" data-tip="View site">' + ic('ext') + '<span>View site</span></a><button class="it" id="out" data-tip="Sign out">' + ic('out') + '<span>Sign out<small>' + esc(A.me.email) + '</small></span></button></div></aside>' +
      '<div class="mw"><header class="top"><button class="ib mb" id="mb" aria-label="Open the menu">' + ic('menu') + '</button><button class="srch" id="gs" aria-label="Search products, posts, pages, orders... Ctrl K">' + ic('search') + '<span>Search products, posts, pages, orders...</span><kbd>Ctrl K</kbd></button><span class="crumb" id="crumb"></span></header><main id="m" tabindex="-1"></main></div><div class="scrim" id="sc"></div></div>';
    var sh = root.querySelector('.shell');
    $('out').onclick = function () { api('/logout', 'POST').catch(function () { }).then(function () { A.me = null; login('You are signed out.') }) };
    $('cl').onclick = function () { sh.classList.toggle('col'); A.store.set('oorvani_col', sh.classList.contains('col') || null) }; $('mb').onclick = function () { sh.classList.add('open') }; $('sc').onclick = function () { sh.classList.remove('open') };
    A.retCount();
    $('gs').onclick = palette; all('[data-tab]', sh).forEach(function (b) { b.onclick = function () { sh.classList.remove('open'); A.leave(function () { go(b.dataset.tab) }) } });
  }

  /* ---------- opening a section: loading, error with Retry, or the section itself ---------- */
  var turn = 0;
  function show() {
    A.unsaved = null; var v = A.V[S.tab], my = ++turn, x = flat().filter(function (n) { return n.id === S.tab })[0], m = $('m'); if (!v || !x) return;
    if (location.hash !== '#/' + S.tab) location.hash = '#/' + S.tab; $('crumb').textContent = x.l; document.title = x.l + ' | Oorvani Admin';
    all('.it[data-tab]').forEach(function (b) { var on = b.dataset.tab === S.tab; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current') });
    var slow = setTimeout(function () { if (my === turn) m.innerHTML = '<div class="head"><h2>' + esc(x.l) + '</h2></div><div class="acard skel" role="status" aria-label="Loading"><i></i><i></i><i></i><i></i><i></i></div>' }, 120);
    return Promise.resolve().then(v.load || function () { }).then(function (d) { clearTimeout(slow); if (my !== turn) return; v.render(m, d); A.labels(m); cardify(m) }).catch(function (e) {
      clearTimeout(slow); if (my !== turn || !A.me) return; console.error(e); m.innerHTML = '<div class="head"><h2>' + esc(x.l) + '</h2></div><div class="acard sorry" role="alert"><h3>This section could not be loaded</h3><p>' + esc(e.message) + ' Nothing has been lost.</p><button class="btn" id="retry">Try again</button></div>'; $('retry').onclick = show;
    });
  }
  A.show = show;
  /* Copies the column names onto the cells, so a table can turn into cards on a phone. */
  var cardify = A.cardify = function (r) { all('table.cards', r).forEach(function (t) { var h = all('thead th', t).map(function (x) { return x.textContent.trim() }); all('tbody tr', t).forEach(function (tr) { [].forEach.call(tr.children, function (td, i) { if (h[i] && !td.colSpan || h[i] && td.colSpan === 1) td.dataset.l = h[i] }) }) }) };
  var go = A.go = function (tab, after) { S.tab = tab; var p = show(); if (after) p.then(after); return p };
  window.addEventListener('hashchange', function () {
    if (!A.me) return; var t = fromHash() || S.tab, m = openPage(), on = function () { if (t !== S.tab) { S.tab = t; show() } };
    if (!m) { if (t !== S.tab) { if (A.unsaved && A.unsaved()) history.pushState(null, '', '#/' + S.tab); else closeAll(); A.leave(on) } return } if (/\/open$/.test(location.hash)) return;
    if (m.dirty) history.pushState(null, '', '#/' + S.tab + '/open'); /* the browser's Back button must not lose a form */ A.leave(on, m);
  });

  /* ---------- search everything (Ctrl or Cmd + K) ---------- */
  function palette() {
    if ($('pq')) return; var d = document.createElement('dialog'), sel = 0, list = [], idx = [], orders = [], T; d.className = 'pal'; d.setAttribute('aria-label', 'Search the admin'); d.innerHTML = '<div class="pin">' + ic('search') + '<input type="text" id="pq" placeholder="Search products, posts, pages, orders..." autocomplete="off" role="combobox" aria-expanded="true" aria-controls="pl" aria-label="Search"><kbd>Esc</kbd></div><div class="plist" id="pl" role="listbox"></div>';
    root.appendChild(d); d.addEventListener('close', function () { d.remove() }); d.addEventListener('mousedown', function (e) { if (e.target === d) d.close() }); d.showModal(); var q = $('pq');
    function build() {
      idx = []; var a = function (g, l, s, run) { idx.push({ g: g, l: l, s: s || '', run: run }) }; flat().forEach(function (x) { a('Sections', x.l, 'Open', function () { go(x.id) }) });
      a('Actions', 'New product', 'Add a product', function () { go('products', function () { A.editProduct(null) }) }); a('Actions', 'New blog post', 'Write a story', function () { go('posts', function () { A.editPost(null) }) });
      (A.D.products || []).forEach(function (p) { a('Products', p.name, p.categoryLabel + ' \u00B7 ' + A.inr(p.price) + ' \u00B7 ' + p.slug, function () { go('products', function () { A.editProduct(p) }) }) }); (A.D.posts || []).forEach(function (p) { a('Blog posts', p.title, '/blog/' + p.slug, function () { go('posts', function () { A.editPost(p.slug) }) }) });
      ((A.D.site || {}).pages || []).forEach(function (p) { a('Website pages', p.title, p.path, function () { S.sq2 = p.path; S.seoTab = 'pages'; go('seo') }) }); orders.forEach(function (o) { a('Orders', o.orderId + ' \u00B7 ' + (o.address || {}).name, A.inr(o.total) + ' \u00B7 ' + o.status, function () { go('orders', function () { A.openOrder(o.orderId) }) }) }); render();
    }
    function render() {
      var t = q.value.toLowerCase().split(/\s+/).filter(Boolean), gs = {}, ord = []; list = []; idx.forEach(function (x) { var h = (x.l + ' ' + x.s + ' ' + x.g).toLowerCase(); if (t.every(function (w) { return h.indexOf(w) > -1 })) { if (!gs[x.g]) { gs[x.g] = []; ord.push(x.g) } if (gs[x.g].length < (t.length ? 6 : 4)) gs[x.g].push(x) } });
      ord.forEach(function (g) { gs[g].forEach(function (x) { list.push(x) }) }); sel = Math.min(sel, Math.max(0, list.length - 1)); var n = 0;
      $('pl').innerHTML = ord.map(function (g) { return '<div class="pg">' + g + '</div>' + gs[g].map(function (x) { var i = n++; return '<button class="pi' + (i === sel ? ' on' : '') + '" role="option" aria-selected="' + (i === sel) + '" tabindex="-1" data-i="' + i + '"><b>' + esc(x.l) + '</b><small>' + esc(x.s) + '</small>' + ic('arrow') + '</button>' }).join('') }).join('') || '<p class="muted pad">Nothing found for "' + esc(q.value) + '".</p>';
      all('.pi', d).forEach(function (b) { b.onclick = function () { pick(+b.dataset.i) } }); var on = d.querySelector('.pi.on'); if (on) on.scrollIntoView({ block: 'nearest' });
    }
    function pick(i) { var x = list[i]; if (x) { d.close(); A.leave(x.run) } }
    q.oninput = function () { sel = 0; render(); clearTimeout(T); if (q.value.trim().length > 2) T = setTimeout(function () { api('/orders?limit=6&q=' + encodeURIComponent(q.value.trim())).then(function (r) { orders = r.orders; if ($('pq')) build() }).catch(function () { }) }, 300) };
    q.onkeydown = function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(list.length - 1, sel + 1); render() } else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); render() } else if (e.key === 'Enter') { e.preventDefault(); pick(sel) } };
    build(); A.need('products', 'posts', 'site').then(function () { if ($('pq')) build() }).catch(function () { });
  }
  document.addEventListener('keydown', function (e) { if (A.me && (e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('dialog[open]:not(.page)')) palette() } });

  A.pager = function (page, pages, total, word) { return '<div class="row pager"><span class="muted">' + total + ' ' + word + '</span>' + (pages > 1 ? '<button class="btn alt sm" data-pg="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>Previous</button><span>Page ' + page + ' of ' + pages + '</span><button class="btn alt sm" data-pg="' + (page + 1) + '"' + (page >= pages ? ' disabled' : '') + '>Next</button>' : '') + '</div>' };
  A.boot = function () { start().catch(function (e) { if (e.status === 401) return login(''); root.innerHTML = '<div class="login" role="alert"><h1>The admin could not start</h1><p>' + esc(e.message) + '</p><button class="btn" id="again">Try again</button></div>'; $('again').onclick = function () { root.innerHTML = '<p class="login muted" role="status">Connecting...</p>'; A.boot() } }) };
  root.innerHTML = '<p class="login muted" role="status">Loading...</p>';
})();
