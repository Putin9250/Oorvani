/* Oorvani admin panel (plain JS, no build step). Talks to /api/admin/* with the x-admin-key header. */
(function () {
  var CFG = window.ADMIN_CFG || {}, API = String(CFG.api || '').replace(/\/$/, ''), root = document.getElementById('adm');
  var S = { key: sessionStorage.getItem('oorvani_admin') || '', me: sessionStorage.getItem('oorvani_admin_me') || '', tab: 'dashboard', products: [], orders: [], fields: [], posts: [], seo: [], settings: {}, site: {}, q: '', edit: null, open: {}, og: {}, col: false, drawer: false };
  try { S.col = localStorage.getItem('oorvani_col') === '1' } catch (e) { }
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }) };
  var inr = function (n) { return '\u20B9' + Number(n || 0).toLocaleString('en-IN') };
  var slugify = function (s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') };
  var $ = function (id) { return document.getElementById(id) };
  var imgSrc = function (u) { return /^https?:/.test(u) ? u : encodeURI('/' + String(u || '').replace(/^\//, '')) };

  function toast(m) { var t = document.createElement('div'); t.className = 'toast'; t.textContent = m; root.appendChild(t); setTimeout(function () { t.remove() }, 2600) }
  function api(path, method, body) {
    return fetch(API + '/api/admin' + path, { method: method || 'GET', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + S.key }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return {} }).then(function (j) { if (!r.ok) { var e = new Error(j.error || 'Request failed'); e.status = r.status; throw e } return j }) },
        function () { throw new Error('Cannot reach the API at ' + API + '. Is the backend running?') });
  }
  function fail(e) { if (e.status === 401) { S.key = ''; sessionStorage.removeItem('oorvani_admin'); draw(); return } toast(e.message) }

  /* ---------- login ---------- */
  function loginView() {
    root.innerHTML = '<form class="login" id="lf"><img src="/assets/logo.png" alt="Oorvani" style="height:34px;margin-bottom:14px"><h2>Admin sign in</h2><p class="muted">Sign in with the admin email and password set in the backend .env.</p><label>Email</label><input type="text" id="le_m" autocomplete="username" autofocus style="margin-bottom:10px"><label>Password</label><input type="password" id="lk" autocomplete="current-password"><p class="err" id="le"></p><button class="btn" type="submit">Sign in</button></form>';
    $('lf').onsubmit = function (e) {
      e.preventDefault();
      fetch(API + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('le_m').value, password: $('lk').value }) })
        .then(function (r) { return r.json().catch(function () { return {} }).then(function (j) { if (!r.ok) throw new Error(j.error || 'Sign in failed'); return j }) },
          function () { throw new Error('Cannot reach the API at ' + API + '. Is the backend running?') })
        .then(function (j) { S.key = j.token; S.me = $('le_m').value.trim(); sessionStorage.setItem('oorvani_admin', S.key); sessionStorage.setItem('oorvani_admin_me', S.me); return load().then(draw) })
        .catch(function (er) { $('le').textContent = er.message });
    };
  }

  /* ---------- data ---------- */
  function load() {
    var soft = function (p) { return p.catch(function (e) { if (e.status === 401) throw e; return {} }) };
    return Promise.all([api('/products'), api('/fields'), api('/orders'), soft(api('/posts')), soft(api('/seo')), soft(api('/settings')),
      fetch('/api/site-index').then(function (r) { return r.json() }).catch(function () { return {} })])
      .then(function (r) { S.products = (r[0].items || []).map(function (p) { p.images = p.images || []; p.sizes = normSizes(p.sizes); p.colours = p.colours || []; p.attrs = p.attrs || {}; return p }); S.fields = r[1].items || []; S.orders = (r[2].orders || []).map(function (o) { o.items = o.items || []; o.address = o.address || {}; return o }); S.posts = r[3].items || []; S.seo = r[4].items || []; S.settings = r[5] || {}; S.site = r[6] || {} }).catch(fail);
  }
  function cats() { var m = {}; S.products.forEach(function (p) { m[p.category] = p.categoryLabel }); return m }

  /* ---------- icons (Lucide paths) ---------- */
  var IC = {
    dash: '<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>',
    pkg: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    doc: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    sliders: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
    up: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
    menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
    chev: '<path d="m6 9 6 6 6-6"/>', panel: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>', plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'
  };
  var ic = function (n, c) { return '<svg class="ic ' + (c || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>' };

  /* ---------- shell: sidebar + top bar + search ---------- */
  var NAV = [
    { id: 'dashboard', l: 'Dashboard', i: 'dash' },
    { g: 'Catalogue', i: 'pkg', c: [{ id: 'products', l: 'Products', i: 'pkg' }, { id: 'fields', l: 'Product fields', i: 'sliders' }, { id: 'import', l: 'Import / export', i: 'up' }] },
    { g: 'Sales', i: 'bag', c: [{ id: 'orders', l: 'Orders', i: 'bag' }, { id: 'customers', l: 'Customers', i: 'users' }] },
    { id: 'posts', l: 'Blog', i: 'doc' },
    { id: 'seo', l: 'SEO & metadata', i: 'globe' }
  ];
  var VIEWS = { dashboard: function () { dashView() }, products: function () { productsView() }, orders: function () { ordersView() }, fields: function () { fieldsView() }, import: function () { importView() }, customers: function () { customersView() }, posts: function () { postsView() }, seo: function () { seoView() } };
  var flatNav = function () { var o = []; NAV.forEach(function (n) { (n.c || [n]).forEach(function (x) { o.push(x) }) }); return o };
  var store = { get: function (k) { try { return localStorage.getItem(k) } catch (e) { return null } }, set: function (k, v) { try { localStorage.setItem(k, v) } catch (e) { } } };

  function draw() {
    if (!S.key) return loginView();
    if (!VIEWS[S.tab]) S.tab = 'dashboard';
    if (location.hash !== '#/' + S.tab) location.hash = '#/' + S.tab;
    var col = S.col ? ' col' : '', cur = flatNav().filter(function (x) { return x.id === S.tab })[0] || {};
    root.innerHTML = '<div class="shell' + col + (S.drawer ? ' open' : '') + '"><aside class="sb"><div class="sb-top"><a class="logo" href="/" target="_blank" title="View storefront"><img src="/assets/logo-light.png" alt="Oorvani"></a><button class="ib dim" id="cl" title="Collapse menu">' + ic('panel') + '</button></div><nav class="nv">' +
      NAV.map(function (n) {
        if (!n.c) return item(n);
        var open = S.og[n.g] !== false || n.c.some(function (x) { return x.id === S.tab });
        return '<div class="grp' + (open ? ' open' : '') + '"><button class="gh" data-g="' + n.g + '">' + ic(n.i) + '<span>' + n.g + '</span>' + ic('chev', 'chev') + '</button><div class="gb">' + n.c.map(item).join('') + '</div></div>';
      }).join('') +
      '</nav><div class="sb-bot"><a class="it" href="/" target="_blank" data-tip="View site">' + ic('ext') + '<span>View site</span></a><div class="me">' + ic('user') + '<span><b>Administrator</b><small>' + esc(S.me || 'admin') + '</small></span></div><button class="it" id="out" data-tip="Sign out">' + ic('out') + '<span>Sign out</span></button></div></aside>' +
      '<div class="mw"><header class="top"><button class="ib mb" id="mb">' + ic('menu') + '</button><button class="srch" id="gs">' + ic('search') + '<span>Search menus, products, posts, pages, orders...</span><kbd>Ctrl K</kbd></button><span class="crumb">' + esc(cur.l || '') + '</span></header><main id="m"></main></div><div class="scrim" id="sc"></div></div><div id="md"></div><div id="pal"></div>';
    function item(x) { return '<button class="it' + (S.tab === x.id ? ' on' : '') + '" data-tab="' + x.id + '" data-tip="' + x.l + '">' + ic(x.i) + '<span>' + x.l + '</span></button>' }
    $('out').onclick = function () { S.key = ''; sessionStorage.removeItem('oorvani_admin'); draw() };
    $('cl').onclick = function () { S.col = !S.col; store.set('oorvani_col', S.col ? '1' : ''); draw() };
    $('mb').onclick = function () { S.drawer = true; draw() };
    $('sc').onclick = function () { S.drawer = false; draw() };
    $('gs').onclick = openPalette;
    root.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { if (S.col) { S.col = false; store.set('oorvani_col', ''); } S.og[b.dataset.g] = !(S.og[b.dataset.g] !== false); draw() } });
    root.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { S.tab = b.dataset.tab; S.drawer = false; draw() } });
    VIEWS[S.tab]();
  }
  /* The address bar keeps the open section (#/products), so a refresh or a shared link returns to the same tab. */
  function tabFromHash() { var t = String(location.hash || '').replace(/^#\/?/, '').split('/')[0]; return VIEWS[t] ? t : '' }
  S.tab = tabFromHash() || 'dashboard';
  window.addEventListener('hashchange', function () { var t = tabFromHash(); if (S.key && t && t !== S.tab) { S.tab = t; S.drawer = false; draw() } });
  /* Nothing behind a pop-up, search box or mobile menu scrolls while it is open. */
  function lockScroll() { var on = S.drawer || ($('md') && $('md').children.length) || ($('pal') && $('pal').children.length); document.body.style.overflow = on ? 'hidden' : '' }
  new MutationObserver(lockScroll).observe(root, { childList: true, subtree: true });
  function go(tab, after) { S.tab = tab; S.drawer = false; draw(); if (after) after() }

  /* ---------- global search (Ctrl/Cmd+K), searches real loaded data ---------- */
  function searchIndex() {
    var out = [], a = function (g, label, sub, run) { out.push({ g: g, label: label, sub: sub || '', run: run }) };
    flatNav().forEach(function (x) { a('Menus', x.l, 'Open section', function () { go(x.id) }) });
    a('Actions', 'New product', 'Add a product', function () { go('products', function () { editForm(null) }) });
    a('Actions', 'New blog post', 'Write a story', function () { go('posts', function () { postForm(null) }) });
    a('Actions', 'Site SEO defaults', 'Global description, share image, robots', function () { S.seoTab = 'global'; go('seo') });
    S.products.forEach(function (p) { a('Products', p.name, p.categoryLabel + ' · ' + inr(p.price) + ' · ' + p.slug, function () { go('products', function () { editForm(p) }) }) });
    S.posts.forEach(function (p) { a('Blog posts', p.title, (p.status === 'published' ? 'Published' : 'Draft') + ' · /blog/' + p.slug, function () { go('posts', function () { postForm(p.slug) }) }) });
    (S.site.pages || []).concat(S.site.samplePosts || []).forEach(function (p) { a('Website pages', p.title, p.path, function () { S.sq2 = p.path; S.seoTab = 'pages'; go('seo') }) });
    S.fields.forEach(function (f) { a('Product fields', f.label, f.type, function () { go('fields') }) });
    S.orders.forEach(function (o) { var ad = o.address || {}; a('Orders', o.orderId + ' · ' + (ad.name || ''), (ad.phone || '') + ' · ' + inr(o.total) + ' · ' + o.status, function () { S.oq = o.orderId; S.open[o.orderId] = true; go('orders') }) });
    customers().forEach(function (c) { a('Customers', c.name || c.phone || c.email, [c.phone, c.email].filter(Boolean).join(' · '), function () { S.cq = c.phone || c.email; go('customers') }) });
    return out;
  }
  function openPalette() {
    var idx = searchIndex(), sel = 0, list = [];
    $('pal').innerHTML = '<div class="pal-bg" id="pb2"><div class="pal"><div class="pin">' + ic('search') + '<input type="text" id="pq" placeholder="Search menus, products, blog posts, pages, orders, customers..." autocomplete="off"><kbd>Esc</kbd></div><div class="plist" id="pl"></div></div></div>';
    var q = $('pq'); q.focus();
    function render() {
      var t = q.value.toLowerCase().split(/\s+/).filter(Boolean), groups = {}, order = [];
      list = [];
      idx.forEach(function (x) { var h = (x.label + ' ' + x.sub + ' ' + x.g).toLowerCase(); if (t.every(function (w) { return h.indexOf(w) > -1 })) { if (!groups[x.g]) { groups[x.g] = []; order.push(x.g) } if (groups[x.g].length < (t.length ? 6 : 4)) groups[x.g].push(x) } });
      order.forEach(function (g) { groups[g].forEach(function (x) { list.push(x) }) });
      if (sel >= list.length) sel = Math.max(0, list.length - 1);
      var n = 0;
      $('pl').innerHTML = order.map(function (g) { return '<div class="pg">' + g + '</div>' + groups[g].map(function (x) { var i = n++; return '<button class="pi' + (i === sel ? ' on' : '') + '" data-i="' + i + '"><b>' + esc(x.label) + '</b><small>' + esc(x.sub) + '</small>' + ic('arrow') + '</button>' }).join('') }).join('') || '<p class="muted" style="padding:18px">Nothing found for "' + esc(q.value) + '".</p>';
      $('pl').querySelectorAll('.pi').forEach(function (b) { b.onclick = function () { pick(Number(b.dataset.i)) }; b.onmousemove = function () { var i = Number(b.dataset.i); if (i !== sel) { sel = i; $('pl').querySelectorAll('.pi').forEach(function (e, k) { e.classList.toggle('on', k === sel) }) } } });
      var on = $('pl').querySelector('.pi.on'); if (on) on.scrollIntoView({ block: 'nearest' });
    }
    function pick(i) { var x = list[i]; if (!x) return; closePalette(); x.run() }
    q.oninput = function () { sel = 0; render() };
    q.onkeydown = function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(list.length - 1, sel + 1); render() }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); render() }
      else if (e.key === 'Enter') { e.preventDefault(); pick(sel) }
    };
    $('pb2').onmousedown = function (e) { if (e.target === this) closePalette() };
    render();
  }
  function closePalette() { var p = $('pal'); if (p) p.innerHTML = '' }
  if (!window.__admKeys) {
    window.__admKeys = true;
    document.addEventListener('keydown', function (e) {
      if (!S.key) return;
      if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'k') { e.preventDefault(); $('pal') && ($('pal').innerHTML ? closePalette() : openPalette()) }
      else if (e.key === 'Escape') { if ($('pal') && $('pal').innerHTML) closePalette(); else if ($('md') && $('md').innerHTML) $('md').innerHTML = '' }
    });
  }

  /* ---------- helpers for new modules ---------- */
  function customers() {
    var m = {}, list = [];
    S.orders.forEach(function (o) {
      var a = o.address || {}, k = String(a.phone || a.email || o.orderId || Math.random()).toLowerCase();
      if (!m[k]) { m[k] = { name: a.name, phone: a.phone, email: a.email, orders: 0, spent: 0, last: o.createdAt }; list.push(m[k]) }
      var c = m[k]; c.orders++; if (o.status !== 'cancelled') c.spent += o.total || 0; if (o.createdAt > c.last) c.last = o.createdAt; if (a.name) c.name = a.name; if (a.email) c.email = a.email;
    });
    return list.sort(function (x, y) { return x.last < y.last ? 1 : -1 });
  }
  /* Photos are hosted on Cloudinary: the admin only accepts their links (or a path inside this site). */
  var okImg = function (u) { return /^https:\/\/res\.cloudinary\.com\/[^\s]+$/i.test(u) || /^\/[^\/].*$/.test(u) };
  var IMG_MSG = 'Photos must come from Cloudinary: paste the full image link that starts with https://res.cloudinary.com/';
  var ago = function (d) { var s = (Date.now() - new Date(d)) / 1000; return s < 3600 ? Math.max(1, Math.round(s / 60)) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) };
  function gPreview(p) {
    var host = (location.hostname === 'localhost' ? 'oorvani.com' : location.hostname);
    return '<div class="gp"><div class="gu">' + esc(host + ' \u203A ' + String(p.path || '/').split('/').filter(Boolean).join(' \u203A ')) + '</div><div class="gt">' + esc(p.title || 'Page title') + '</div><div class="gd">' + esc(p.desc || 'The meta description appears here. Aim for 120 to 160 characters.') + '</div></div>';
  }
  function counter(len, lo, hi) { return '<span class="cnt ' + (len === 0 ? '' : len >= lo && len <= hi ? 'ok' : 'warn') + '">' + len + ' chars (aim ' + lo + '-' + hi + ')</span>' }

  /* ---------- products ---------- */
  function stkCell(p) {
    var out = (p.variants || []).filter(function (v) { return v.stock < 1 }).length, t = p.stock <= 5 ? '<b style="color:#A9360A">' + p.stock + '</b>' : p.stock;
    return t + (out && (p.variants || []).length > 1 ? '<div class="muted">' + out + ' of ' + p.variants.length + ' sold out</div>' : '');
  }
  function productsView() {
    var m = $('m');
    m.innerHTML = '<div class="head"><h2>Products (' + S.products.length + ')</h2><div class="row"><input type="text" id="sq" placeholder="Search name or category" style="width:240px" value="' + esc(S.q) + '"><button class="btn" id="np">+ New product</button></div></div><div class="acard"><table><thead><tr><th></th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead><tbody id="pb"></tbody></table></div>';
    function rows() {
      var q = S.q.toLowerCase();
      $('pb').innerHTML = S.products.filter(function (p) { return !q || (p.name + ' ' + p.categoryLabel + ' ' + p.slug).toLowerCase().indexOf(q) > -1 }).map(function (p) {
        return '<tr><td><img src="' + esc(imgSrc((p.images || [])[0])) + '" alt=""></td><td><b>' + esc(p.name) + '</b><div class="muted">' + esc(p.slug) + '</div></td><td>' + esc(p.categoryLabel) + '</td><td>' + inr(p.price) + ' <s class="muted">' + inr(p.mrp) + '</s></td><td>' + stkCell(p) + '</td><td><span class="pill ' + (p.active ? 'ok' : 'off') + '">' + (p.active ? 'Live' : 'Hidden') + '</span></td><td class="row"><button class="btn alt sm" data-e="' + esc(p.slug) + '">Edit</button><button class="btn alt sm" data-t="' + esc(p.slug) + '">' + (p.active ? 'Hide' : 'Show') + '</button><button class="btn red sm" data-d="' + esc(p.slug) + '">Delete</button></td></tr>';
      }).join('') || '<tr><td colspan="7" class="muted">No products yet. Click "New product" or use Import.</td></tr>';
      $('pb').querySelectorAll('[data-e]').forEach(function (b) { b.onclick = function () { editForm(S.products.filter(function (p) { return p.slug === b.dataset.e })[0]) } });
      $('pb').querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { var p = S.products.filter(function (x) { return x.slug === b.dataset.t })[0]; api('/products/' + p.slug, 'PUT', { active: !p.active }).then(function () { p.active = !p.active; productsView(); toast(p.active ? 'Product is live' : 'Product hidden') }).catch(fail) } });
      $('pb').querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { if (!confirm('Delete this product permanently? Use Hide if you only want to take it off the site.')) return; api('/products/' + b.dataset.d + '?hard=1', 'DELETE').then(function () { S.products = S.products.filter(function (p) { return p.slug !== b.dataset.d }); productsView(); toast('Deleted') }).catch(fail) } });
    }
    rows(); $('sq').oninput = function () { S.q = this.value; rows() }; $('np').onclick = function () { editForm(null) };
  }

  function fieldInput(f, v) {
    var id = 'cf_' + f.key;
    if (f.type === 'textarea') return '<textarea id="' + id + '">' + esc(v) + '</textarea>';
    if (f.type === 'number') return '<input type="number" id="' + id + '" value="' + esc(v) + '">';
    if (f.type === 'boolean') return '<label class="row"><input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + '> Yes</label>';
    if (f.type === 'select') return '<select id="' + id + '"><option value="">-</option>' + f.options.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>' }).join('') + '</select>';
    return '<input type="text" id="' + id + '" value="' + esc(v) + '">';
  }

  var SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
  /* Splits run-together sizes ("XSSMLXLXXL3XL" -> XS,S,M,L,XL,XXL,3XL), removes duplicates and puts them in the usual order. */
  function normSizes(a) {
    var out = [];
    (a || []).forEach(function (x) { x = String(x == null ? '' : x).trim().toUpperCase(); if (!x) return; if (/^[SMLX0-9]{4,}$/.test(x)) { var t = x.match(/\dXL|XXL|XL|XS|S|M|L|\d+/g); if (t && t.join('') === x) { out = out.concat(t); return } } out.push(x) });
    out = out.filter(function (v, i) { return out.indexOf(v) === i });
    return out.sort(function (a, b) { var i = SIZES.indexOf(a), j = SIZES.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || (a < b ? -1 : a > b ? 1 : 0) });
  }
  var hex7 = function (h) { h = String(h || '').trim(); if (/^#[0-9a-f]{6}$/i.test(h)) return h; var m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(h); return m ? '#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3] : '#cccccc' };
  function editForm(p) {
    var isNew = !p; p = p || { images: [], colours: [], sizes: [], stock: 50, active: true, attrs: {} };
    var C = cats(); ['new-arrivals', 'kurtas', 'co-ords', 'sarees', 'sale'].forEach(function (k) { if (!C[k]) C[k] = { 'new-arrivals': 'New Arrivals', kurtas: 'Kurtas', 'co-ords': 'Co-ords', sarees: 'Sarees', sale: 'Sale' }[k] });
    var cc = p.category || 'kurtas';
    var st = { images: (p.images || []).slice(), sizes: normSizes(p.sizes), sp: (p.sizePrices || []).slice(), colours: (p.colours || []).map(function (c) { return { name: c.name, hex: hex7(c.hex) } }) };
    st.base = {}; var vs = p.variants || [];
    st.colours.forEach(function (c) { c.stk = {}; vs.forEach(function (v) { if (v.color === c.name) c.stk[v.size] = v.stock }) });
    vs.forEach(function (v) { if (v.color === '') st.base[v.size] = v.stock });
    if (!vs.length && !isNew) { /* older product with one stock number: share it out evenly across today's combinations */
      var cs0 = st.colours.length ? st.colours : [null], zs0 = st.sizes.length ? st.sizes : [''], n0 = cs0.length * zs0.length, per = Math.floor((p.stock || 0) / n0), ex = (p.stock || 0) % n0, i0 = 0;
      cs0.forEach(function (c) { zs0.forEach(function (z) { (c ? c.stk : st.base)[z] = per + (i0++ < ex ? 1 : 0) }) });
    }
    $('md').innerHTML = '<div class="modal"><div class="wide"><div class="head"><h2>' + (isNew ? 'Add a product' : 'Edit product') + '</h2><button class="btn alt sm" id="x" type="button">Close</button></div><form id="pf" class="pform">' +
      '<section><h3><b>1</b> Photos</h3><p class="hint">The first photo is the main one shown in the shop.</p><div class="ph" id="ph"></div><div class="row"><input type="text" id="f_url_in" style="flex:1" placeholder="Paste a Cloudinary image link (https://res.cloudinary.com/...)"><button type="button" class="btn alt" id="f_url">+ Add photo</button></div><p class="hint">Upload photos in your Cloudinary account, then paste each link here.</p></section>' +
      '<section><h3><b>2</b> Name and price</h3><div class="grid"><div class="full"><label>Product name</label><input type="text" id="f_name" required value="' + esc(p.name) + '" placeholder="e.g. Noor Ivory Bloom Kurta"></div>' +
      '<div><label>Collection</label><select id="f_cat">' + Object.keys(C).map(function (k) { return '<option value="' + esc(k) + '"' + (k === cc ? ' selected' : '') + '>' + esc(C[k]) + '</option>' }).join('') + '<option value="__new">+ New collection...</option></select></div>' +
      '<div id="nc" hidden><label>New collection name</label><input type="text" id="f_ncl" placeholder="e.g. Lehengas"></div>' +
      '<div><label>Selling price (\u20B9)</label><input type="number" id="f_price" min="1" required value="' + esc(p.price) + '"></div>' +
      '<div><label>Original price (\u20B9) <span class="hint">optional, shows a discount</span></label><input type="number" id="f_mrp" min="1" value="' + (p.mrp && p.mrp !== p.price ? esc(p.mrp) : '') + '"></div></div><p class="hint" id="disc"></p></section>' +
      '<section><h3><b>3</b> Sizes</h3><p class="hint">Tap the sizes you sell. Leave all unselected for free size.</p><div class="chips" id="szs"></div><div id="szp"></div><div class="row" style="margin-top:8px"><input type="text" id="f_sz" placeholder="Other size, e.g. 28" style="width:160px"><button type="button" class="btn alt sm" id="f_szb">Add</button></div></section>' +
      '<section><h3><b>4</b> Colours</h3><div id="cls"></div><button type="button" class="lnk" id="addc">+ Add a colour</button></section>' +
      '<section><h3><b>5</b> Stock and visibility</h3><p class="hint">Pieces available for each colour and size. A sold-out combination is greyed out in the shop and cannot be ordered.</p><div id="stk"></div><div class="grid" style="margin-top:12px"><div><label>Show on the website</label><label class="row"><input type="checkbox" id="f_active"' + (p.active ? ' checked' : '') + '> Visible to customers</label></div></div></section>' +
      '<section><h3><b>6</b> Description</h3><textarea id="f_desc" placeholder="Fabric, fit, care and what makes it special">' + esc(p.description) + '</textarea></section>' +
      (S.fields.length ? '<section><h3><b>7</b> More details</h3><div class="grid">' + S.fields.map(function (f) { return '<div class="' + (f.type === 'textarea' ? 'full' : '') + '"><label>' + esc(f.label) + '</label>' + fieldInput(f, (p.attrs || {})[f.key]) + '</div>' }).join('') + '</div></section>' : '') +
      '<details class="adv"><summary>Advanced</summary><label style="margin-top:8px">Web address (URL slug)</label><input type="text" id="f_slug" ' + (isNew ? '' : 'readonly ') + 'value="' + esc(p.slug) + '" placeholder="made from the name"><span class="hint">Letters, numbers and hyphens. Cannot be changed after saving.</span></details>' +
      '<p class="err" id="fe"></p><div class="stick"><button class="btn" type="submit" id="f_save">Save product</button><span class="hint">Changes appear on the website within 30 seconds.</span></div></form></div></div>';
    var photos = function () {
      $('ph').innerHTML = st.images.map(function (u, i) { return '<div class="pt"><img src="' + esc(imgSrc(u)) + '" alt="">' + (i === 0 ? '<span class="main">Main</span>' : '<button type="button" class="mk" data-m="' + i + '">Make main</button>') + '<button type="button" class="rm" data-r="' + i + '" title="Remove">\u00D7</button></div>' }).join('') || '<p class="hint">No photos yet.</p>';
      $('ph').querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { st.images.splice(Number(b.dataset.r), 1); photos() } });
      $('ph').querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { var i = Number(b.dataset.m); st.images.unshift(st.images.splice(i, 1)[0]); photos() } });
    };
    var spOf = function (z) { return st.sp.filter(function (x) { return x.size === z })[0] };
    var sizePrices = function () {
      var el = $('szp'); if (!el) return;
      if (!st.sizes.length) { el.innerHTML = ''; return }
      el.innerHTML = '<p class="hint" style="margin-top:12px">Different price for a size? Fill it in. Blank = the selling price above.</p><table class="stkt"><thead><tr><th>Size</th><th>Selling price</th><th>Original price</th></tr></thead><tbody>' + st.sizes.map(function (z) { var o = spOf(z) || {}; return '<tr><th>' + esc(z) + '</th><td><input type="number" min="1" data-sp="' + esc(z) + '" data-k="price" value="' + (o.price || '') + '" placeholder="same"></td><td><input type="number" min="0" data-sp="' + esc(z) + '" data-k="mrp" value="' + (o.mrp || '') + '" placeholder="same"></td></tr>' }).join('') + '</tbody></table>';
      el.querySelectorAll('[data-sp]').forEach(function (i) { i.oninput = function () { var z = i.dataset.sp, o = spOf(z); if (!o) { o = { size: z, price: 0, mrp: 0 }; st.sp.push(o) } o[i.dataset.k] = Math.max(0, Number(i.value) || 0) } });
    };
    var sizes = function () {
      st.sp = st.sp.filter(function (x) { return st.sizes.indexOf(x.size) > -1 });
      setTimeout(sizePrices, 0);
      var all = SIZES.concat(st.sizes.filter(function (s) { return SIZES.indexOf(s) < 0 }));
      $('szs').innerHTML = all.map(function (s) { return '<button type="button" class="chip' + (st.sizes.indexOf(s) > -1 ? ' on' : '') + '" data-s="' + esc(s) + '">' + esc(s) + '</button>' }).join('');
      $('szs').querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { var s = b.dataset.s, i = st.sizes.indexOf(s); i > -1 ? st.sizes.splice(i, 1) : st.sizes.push(s); st.sizes = normSizes(st.sizes); sizes() } });
      stockGrid();
    };
    var colours = function () {
      $('cls').innerHTML = st.colours.map(function (c, i) { return '<div class="crow"><input type="color" value="' + c.hex + '" data-ch="' + i + '"><input type="text" value="' + esc(c.name) + '" placeholder="Colour name" data-cn="' + i + '"><button type="button" class="rm2" data-cr="' + i + '" title="Remove">\u00D7</button></div>' }).join('');
      $('cls').querySelectorAll('[data-ch]').forEach(function (e) { e.oninput = function () { st.colours[e.dataset.ch].hex = e.value } });
      $('cls').querySelectorAll('[data-cn]').forEach(function (e) { e.oninput = function () { st.colours[e.dataset.cn].name = e.value }; e.onchange = function () { stockGrid() } });
      $('cls').querySelectorAll('[data-cr]').forEach(function (e) { e.onclick = function () { st.colours.splice(Number(e.dataset.cr), 1); colours(); stockGrid() } });
    };
    var cellVal = function (c, z) { var o = c ? c.stk : st.base, simple = !st.sizes.length && !st.colours.some(function (x) { return x.name.trim() }); return o[z] !== undefined ? o[z] : (isNew ? (simple ? 50 : 10) : 0) };
    var rowsOf = function () { var cs = st.colours.filter(function (c) { return c.name.trim() }); return cs.length ? cs : [null] };
    function stockVariants() { var out = []; rowsOf().forEach(function (c) { (st.sizes.length ? st.sizes : ['']).forEach(function (z) { out.push({ color: c ? c.name.trim() : '', size: z, stock: Number(cellVal(c, z)) || 0 }) }) }); return out }
    function stockTotal() { return stockVariants().reduce(function (a, v) { return a + v.stock }, 0) }
    function stockGrid() {
      var rows = rowsOf(), zs = st.sizes.length ? st.sizes : [''], total = 0;
      rows.forEach(function (c) { zs.forEach(function (z) { total += Number(cellVal(c, z)) || 0 }) });
      if (rows.length === 1 && !rows[0] && !zs[0]) { $('stk').innerHTML = '<label>Pieces in stock</label><input type="number" min="0" id="stk0" style="max-width:160px" value="' + cellVal(null, '') + '">'; $('stk0').oninput = function () { st.base[''] = Math.max(0, Math.floor(Number(this.value) || 0)) }; st.base[''] = Number(cellVal(null, '')); return }
      $('stk').innerHTML = '<div class="stkw"><table class="stkt"><thead><tr><th>Colour</th>' + zs.map(function (z) { return '<th>' + (z ? esc(z) : 'Pieces') + '</th>' }).join('') + '</tr></thead><tbody>' + rows.map(function (c, i) { return '<tr><th>' + (c ? '<i class="dot" style="background:' + esc(c.hex) + '"></i>' + esc(c.name) : 'All') + '</th>' + zs.map(function (z) { return '<td><input type="number" min="0" data-sk="' + i + '|' + esc(z) + '" value="' + cellVal(c, z) + '"></td>' }).join('') + '</tr>' }).join('') + '</tbody></table></div><p class="hint">Total: <b id="stkt">' + total + '</b> pieces</p>';
      rows.forEach(function (c) { zs.forEach(function (z) { (c ? c.stk : st.base)[z] = Number(cellVal(c, z)) || 0 }) });
      $('stk').querySelectorAll('[data-sk]').forEach(function (e) { e.oninput = function () { var k = e.dataset.sk.split('|'), c = rows[+k[0]], v = Math.max(0, Math.floor(Number(e.value) || 0)); (c ? c.stk : st.base)[k[1]] = v; var t = 0; rows.forEach(function (c2) { zs.forEach(function (z2) { t += Number((c2 ? c2.stk : st.base)[z2]) || 0 }) }); $('stkt').textContent = t } });
    }
    photos(); sizes(); colours(); stockGrid();
    $('x').onclick = function () { $('md').innerHTML = '' };
    $('f_cat').onchange = function () { $('nc').hidden = this.value !== '__new' };
    $('addc').onclick = function () { st.colours.push({ name: '', hex: '#432F81', stk: {} }); colours(); var n = $('cls').querySelectorAll('[data-cn]'); n[n.length - 1].focus() };
    $('f_szb').onclick = function () { var v = $('f_sz').value.trim().toUpperCase(); normSizes([v]).forEach(function (z) { if (st.sizes.indexOf(z) < 0) st.sizes.push(z) }); st.sizes = normSizes(st.sizes); $('f_sz').value = ''; sizes() };
    $('f_sz').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); $('f_szb').click() } };
    function addImg() { var u = $('f_url_in').value.trim(); if (!u) return; if (!okImg(u)) { $('fe').textContent = IMG_MSG; return } $('fe').textContent = ''; if (st.images.indexOf(u) < 0) st.images.push(u); $('f_url_in').value = ''; photos() }
    $('f_url').onclick = addImg; $('f_url_in').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); addImg() } };
    var disc = function () { var pr = Number($('f_price').value), m = Number($('f_mrp').value); $('disc').textContent = m > pr && pr > 0 ? 'Customers will see ' + Math.round((m - pr) / m * 100) + '% off.' : '' }; disc();
    $('f_price').oninput = $('f_mrp').oninput = disc;
    $('pf').onsubmit = function (e) {
      e.preventDefault(); $('fe').textContent = '';
      var cat = $('f_cat').value, label = C[cat], name = $('f_name').value.trim();
      if (cat === '__new') { label = $('f_ncl').value.trim(); cat = slugify(label); if (!cat) { $('fe').textContent = 'Enter a name for the new collection.'; return } }
      var price = Number($('f_price').value), mrp = Number($('f_mrp').value) || price;
      if (mrp < price) { $('fe').textContent = 'The original price should not be lower than the selling price.'; return }
      if (!st.images.length && !confirm('This product has no photos yet. Save anyway?')) return;
      var attrs = {}; S.fields.forEach(function (f) { var el = $('cf_' + f.key); if (!el) return; var v = f.type === 'boolean' ? el.checked : f.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value.trim(); if (v !== '' && v !== false) attrs[f.key] = v });
      var body = { slug: ($('f_slug').value.trim() || slugify(name)), name: name, category: cat, categoryLabel: label, price: price, mrp: mrp, stock: stockTotal(), variants: stockVariants(), sizePrices: st.sp.filter(function (x) { return x.price > 0 }).map(function (x) { return { size: x.size, price: x.price, mrp: x.mrp || 0 } }), active: $('f_active').checked, images: st.images, colours: st.colours.filter(function (c) { return c.name.trim() }).map(function (c) { return { name: c.name.trim(), hex: c.hex } }), sizes: st.sizes, description: $('f_desc').value.trim(), attrs: attrs };
      var b = $('f_save'); b.disabled = true; b.textContent = 'Saving...';
      (isNew ? api('/products', 'POST', body) : api('/products/' + p.slug, 'PUT', body)).then(function () { $('md').innerHTML = ''; return load().then(function () { draw(); toast('Saved. The site updates within 30 seconds.') }) }).catch(function (er) { b.disabled = false; b.textContent = 'Save product'; $('fe').textContent = er.message });
    };
  }

  /* ---------- orders ---------- */
  function ordersView() {
    var m = $('m'), ST = ['placed', 'confirmed', 'shipped', 'delivered', 'cancelled'];
    m.innerHTML = '<div class="head"><h2>Orders (' + S.orders.length + ')</h2><div class="row"><input type="text" id="oq" placeholder="Search order, name or phone" style="width:240px" value="' + esc(S.oq || '') + '"><button class="btn alt" id="rf">Refresh</button></div></div><div class="acard"><table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>' + (S.orders.filter(function (o) { var q = (S.oq || '').toLowerCase(), a = o.address || {}; return !q || (o.orderId + ' ' + a.name + ' ' + a.phone).toLowerCase().indexOf(q) > -1 }).map(function (o) {
      var a = o.address || {};
      return '<tr><td><b>' + esc(o.orderId) + '</b><div class="muted">' + new Date(o.createdAt).toLocaleString('en-GB') + '</div></td><td>' + esc(a.name) + '<div class="muted">' + esc(a.phone) + '</div></td><td><a href="#" data-o="' + esc(o.orderId) + '">' + o.items.length + ' item(s)</a></td><td>' + inr(o.total) + '</td><td>' + esc(o.payMethod) + ' <span class="pill ' + (o.payStatus === 'paid' || o.payStatus === 'cod' ? 'ok' : 'off') + '">' + esc(o.payStatus) + '</span></td><td><select data-s="' + esc(o.orderId) + '">' + ST.map(function (s) { return '<option' + (s === o.status ? ' selected' : '') + '>' + s + '</option>' }).join('') + '</select></td></tr>' +
        (S.open[o.orderId] ? '<tr><td colspan="6" class="muted">' + o.items.map(function (i) { return esc(i.name) + ' x' + i.qty + (i.color || i.size ? ' (' + esc([i.color, i.size].filter(Boolean).join(', ')) + ')' : '') }).join('<br>') + '<br><b>Ship to:</b> ' + esc([a.name, a.line1, a.line2, a.city, a.state, a.pin, a.phone, a.email].filter(Boolean).join(', ')) + '</td></tr>' : '');
    }).join('') || '<tr><td colspan="6" class="muted">No orders yet.</td></tr>') + '</tbody></table></div>';
    $('rf').onclick = function () { load().then(ordersView) };
    $('oq').oninput = function () { S.oq = this.value; ordersView(); var e = $('oq'); e.focus(); e.setSelectionRange(e.value.length, e.value.length) };
    m.querySelectorAll('[data-o]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); S.open[a.dataset.o] = !S.open[a.dataset.o]; ordersView() } });
    m.querySelectorAll('[data-s]').forEach(function (s) { s.onchange = function () {
      var id = s.dataset.s, o = S.orders.filter(function (x) { return x.orderId === id })[0], prev = o ? o.status : 'placed', v = s.value;
      s.disabled = true;
      api('/orders/' + id, 'PATCH', { status: v }).then(function (r) { if (o) { o.status = v; if (r && r.order) { o.payStatus = r.order.payStatus; o.stockReleased = r.order.stockReleased } } toast('Order ' + id + ' is now ' + v + (v === 'cancelled' ? ' - pieces returned to stock' : '')); ordersView() }).catch(function (e) { s.disabled = false; s.value = prev; fail(e) })
    } });
  }

  /* ---------- custom fields (dynamic schema) ---------- */
  function fieldsView() {
    var m = $('m');
    m.innerHTML = '<div class="head"><h2>Product fields</h2></div><p class="muted">Add your own product details (Fabric, Care, Occasion, Pattern...). They appear in the product form and, if ticked, as a section on the product page. Existing products keep working; fill the new field when you edit them.</p><div class="acard" style="margin:14px 0"><table><thead><tr><th>Name</th><th>Type</th><th>Options</th><th>On product page</th><th></th></tr></thead><tbody>' + (S.fields.map(function (f) { return '<tr><td><b>' + esc(f.label) + '</b><div class="muted">' + esc(f.key) + '</div></td><td>' + f.type + '</td><td>' + esc(f.options.join(', ')) + '</td><td>' + (f.showOnPdp ? 'Yes' : 'No') + '</td><td><button class="btn red sm" data-df="' + esc(f.key) + '">Delete</button></td></tr>' }).join('') || '<tr><td colspan="5" class="muted">No custom fields yet.</td></tr>') + '</tbody></table></div><form class="acard" id="ff"><h3 style="font-size:15px;margin-bottom:12px">Add a field</h3><div class="grid"><div><label>Field name</label><input type="text" id="n_l" required placeholder="Fabric"></div><div><label>Type</label><select id="n_t"><option value="text">Short text</option><option value="textarea">Long text</option><option value="number">Number</option><option value="select">Dropdown</option><option value="boolean">Yes / No</option></select></div><div id="n_ow" hidden><label>Dropdown options <span class="hint">comma separated</span></label><input type="text" id="n_o" placeholder="Cotton, Silk, Linen"></div><div><label>Show on product page</label><label class="row"><input type="checkbox" id="n_p" checked> Yes</label></div></div><p class="err" id="fe"></p><button class="btn" type="submit">Add field</button></form>';
    $('n_t').onchange = function () { $('n_ow').hidden = this.value !== 'select' };
    $('ff').onsubmit = function (e) { e.preventDefault(); api('/fields', 'POST', { label: $('n_l').value, type: $('n_t').value, options: $('n_o').value.split(','), showOnPdp: $('n_p').checked }).then(function () { return load().then(function () { fieldsView(); toast('Field added') }) }).catch(function (er) { $('fe').textContent = er.message }) };
    m.querySelectorAll('[data-df]').forEach(function (b) { b.onclick = function () { if (confirm('Delete this field and its values from every product?')) api('/fields/' + b.dataset.df, 'DELETE').then(function () { return load().then(function () { fieldsView(); toast('Field deleted') }) }).catch(fail) } });
  }

  /* ---------- import / export (CSV or JSON) ---------- */
  var BASE = ['slug', 'name', 'category', 'categoryLabel', 'price', 'mrp', 'stock', 'active', 'sizes', 'colours', 'images', 'description', 'stock_by_variant'];
  function parseCSV(t) {
    var rows = [], r = [], c = '', q = false, i;
    for (i = 0; i < t.length; i++) { var ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++ } else q = false } else c += ch }
      else if (ch === '"') q = true; else if (ch === ',') { r.push(c); c = '' } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; r.push(c); c = ''; if (r.some(Boolean)) rows.push(r); r = [] } else c += ch }
    r.push(c); if (r.some(Boolean)) rows.push(r);
    var head = rows.shift().map(function (h) { return h.trim() });
    return rows.map(function (x) { var o = {}; head.forEach(function (h, k) { o[h] = (x[k] || '').trim() }); return o });
  }
  function rowToProduct(o) {
    var p = { attrs: {} }, list = function (s) { return String(s || '').split('|').map(function (x) { return x.trim() }).filter(Boolean) };
    Object.keys(o).forEach(function (k) { var v = o[k]; if (v === '' || v == null) return;
      if (k === 'price' || k === 'mrp' || k === 'stock') p[k] = Number(v);
      else if (k === 'active') p.active = !/^(false|no|0)$/i.test(String(v));
      else if (k === 'sizes') p.sizes = normSizes(list(v).length ? list(v) : String(v).split(',').map(function (x) { return x.trim() }).filter(Boolean));
      else if (k === 'images') p.images = list(v);
      else if (k === 'stock_by_variant') p._sbv = list(v);
      else if (k === 'colours') p.colours = list(v).map(function (x) { var m = x.match(/^(.*?)\s*[:\s]\s*(#[0-9a-fA-F]{3,8})$/); return m ? { name: m[1], hex: m[2] } : null }).filter(Boolean);
      else if (BASE.indexOf(k) > -1) p[k] = v; else p.attrs[slugify(k).replace(/-/g, '_')] = v });
    if (p._sbv) { /* "Ivory-M:3|Sage-L:2" -> one entry per colour and size */
      var cn = (p.colours || []).map(function (c) { return c.name }), sz = p.sizes || [], vv = [];
      p._sbv.forEach(function (t) { var i = t.lastIndexOf(':'), key = t.slice(0, i).trim(), n = Math.max(0, Math.floor(Number(t.slice(i + 1)) || 0)); (cn.length ? cn : ['']).forEach(function (c) { (sz.length ? sz : ['']).forEach(function (z) { if ([c, z].filter(Boolean).join('-') === key) vv.push({ color: c, size: z, stock: n }) }) }) });
      p.variants = vv; delete p._sbv;
    }
    if (!p.slug && p.name) p.slug = slugify(p.name);
    if (!p.categoryLabel && p.category) p.categoryLabel = p.category.replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase() });
    if (p.category) p.category = slugify(p.category);
    return p;
  }
  function xl(cb) { if (window.XLSX) return cb(); var el = document.createElement('script'); el.src = '/admin/xlsx.mini.min.js'; el.onload = cb; el.onerror = function () { toast('Could not load the Excel reader. Refresh and try again.') }; document.head.appendChild(el) }
  function saveXlsx(name, sheets) {
    xl(function () {
      var wb = XLSX.utils.book_new();
      sheets.forEach(function (sh) { var ws = XLSX.utils.aoa_to_sheet(sh.rows); ws['!cols'] = sh.rows[0].map(function (h, i) { return { wch: Math.min(48, Math.max(String(h).length + 2, i === sh.rows[0].length - 1 ? 40 : 14)) } }); XLSX.utils.book_append_sheet(wb, ws, sh.name) });
      var out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = name; a.click();
    });
  }
  function prodRow(p, keys) { return BASE.map(function (k) { return k === 'sizes' || k === 'images' ? (p[k] || []).join('|') : k === 'colours' ? (p.colours || []).map(function (c) { return c.name + ':' + c.hex }).join('|') : k === 'active' ? (p.active === false ? 'no' : 'yes') : k === 'stock_by_variant' ? (p.variants || []).map(function (v) { return [v.color, v.size].filter(Boolean).join('-') + ':' + v.stock }).join('|') : (p[k] == null ? '' : p[k]) }).concat(keys.map(function (k) { return (p.attrs || {})[k] == null ? '' : p.attrs[k] })) }
  function importView() {
    var m = $('m'), keys = S.fields.map(function (f) { return f.key });
    m.innerHTML = '<div class="head"><div><h2>Import / export</h2><p class="muted">Add or update many products from an Excel sheet. Rows are matched by <b>slug</b>: an existing slug is updated, a new one is added.</p></div></div>' +
      '<div class="acard"><h3 style="margin:0 0 8px">1. Get the sheet</h3><div class="row"><button class="btn alt" id="tp">Download Excel template</button><button class="btn alt" id="ex">Export current products (Excel)</button><button class="btn alt" id="ex2">Export (CSV)</button></div>' +
      '<p class="muted" style="margin-top:10px">Fill one row per product. Use <code>|</code> between several values: sizes <code>S|M|L</code>, colours <code>Ivory:#EFE4CE|Sage:#9CAF98</code>, images <code>https://res.cloudinary.com/.../a.jpg|https://.../b.jpg</code> (upload photos to Cloudinary and paste the links). Extra columns become custom values.</p></div>' +
      '<div class="acard"><h3 style="margin:0 0 8px">2. Upload it</h3><input type="file" id="im_f" accept=".xlsx,.xls,.csv,.json,.txt"><details style="margin-top:10px"><summary class="muted" style="cursor:pointer">Or paste CSV / JSON</summary><textarea id="im_t" style="min-height:140px;margin-top:8px" placeholder="slug,name,category,price,mrp,stock,sizes,colours,images,description"></textarea><button class="btn alt sm" id="im_p" style="margin-top:6px">Check pasted data</button></details><p class="err" id="fe"></p><div id="im_pv"></div></div>';
    var head = BASE.concat(keys);
    $('tp').onclick = function () {
      saveXlsx('oorvani-product-template.xlsx', [
        { name: 'Products', rows: [head, ['green-cotton-kurta', 'Green Cotton Kurta', 'kurtas', 'Kurtas', 1499, 1999, 25, 'yes', 'S|M|L|XL', 'Sage:#9CAF98|Ivory:#EFE4CE', 'https://res.cloudinary.com/your-cloud/image/upload/kurta-1.jpg', 'Soft cotton kurta with a relaxed fit.', 'Sage-S:5|Sage-M:8|Sage-L:6|Sage-XL:2|Ivory-S:3|Ivory-M:0|Ivory-L:1|Ivory-XL:0'].concat(keys.map(function () { return '' })), ['sky-co-ord-set', 'Sky Co-ord Set', 'co-ords', 'Co-ords', 2799, 3499, 12, 'yes', 'M|L', 'Sky:#9EC5E6', '', 'Two-piece set in breathable linen.', 'Sky-M:6|Sky-L:6'].concat(keys.map(function () { return '' }))] },
        { name: 'How to fill', rows: [['Column', 'What to enter'], ['slug', 'Unique web address, lowercase with dashes (green-cotton-kurta). Same slug = update that product.'], ['name', 'Product name'], ['category', 'Category address, lowercase with dashes (kurtas, co-ords, sarees)'], ['categoryLabel', 'Category name shown to customers (optional)'], ['price / mrp', 'Selling price and original price in rupees, numbers only. MRP must be the same or higher.'], ['stock', 'Total pieces. Used when stock_by_variant is empty (shared evenly across colours and sizes).'], ['stock_by_variant', 'Pieces per colour and size, written Colour-Size:number and separated by |  (Sage-M:8|Ivory-L:1). Leave a combination out or write 0 for sold out. For a product with only sizes write M:5|L:3; only colours Sage:5|Ivory:3.'], ['active', 'yes = shown on the website, no = hidden'], ['sizes', 'S|M|L|XL (leave empty for free size)'], ['colours', 'Name:#hex separated by | (Sage:#9CAF98|Ivory:#EFE4CE)'], ['images', 'Image links separated by |. The first one is the main photo.'], ['description', 'Plain text description']] }
      ]);
    };
    $('ex').onclick = function () { saveXlsx('oorvani-products.xlsx', [{ name: 'Products', rows: [head].concat(S.products.map(function (p) { return prodRow(p, keys) })) }]) };
    $('ex2').onclick = function () {
      var q = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v };
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[head].concat(S.products.map(function (p) { return prodRow(p, keys) })).map(function (r) { return r.map(q).join(',') }).join('\n')], { type: 'text/csv' })); a.download = 'oorvani-products.csv'; a.click();
    };
    var canon = {}; BASE.forEach(function (k) { canon[k.toLowerCase()] = k });
    function ingest(rows) {
      var exist = {}; S.products.forEach(function (p) { exist[p.slug] = 1 });
      var ok = [], bad = [];
      rows.forEach(function (raw, i) {
        var o = {}; Object.keys(raw).forEach(function (k) { var kk = String(k).trim(); o[canon[kk.toLowerCase()] || kk] = typeof raw[k] === 'string' ? raw[k].trim() : raw[k] });
        if (!Object.keys(o).some(function (k) { return o[k] !== '' && o[k] != null })) return;
        var p = rowToProduct(o), why = [];
        if (!p.name) why.push('name'); if (!p.category) why.push('category'); if (!(p.price > 0)) why.push('price'); if (!(p.mrp > 0)) why.push('mrp');
        if ((p.images || []).some(function (u) { return !okImg(u) })) why.push('images (Cloudinary links only)');
        if (p.mrp > 0 && p.price > 0 && p.mrp < p.price) why.push('mrp is lower than price');
        if (why.length) bad.push({ row: i + 2, name: p.name || p.slug || '(empty)', why: why.join(', ') }); else ok.push(p);
      });
      var dup = {}; ok = ok.filter(function (p) { if (dup[p.slug]) { bad.push({ row: '-', name: p.name, why: 'repeated slug ' + p.slug }); return false } dup[p.slug] = 1; return true });
      var fresh = ok.filter(function (p) { return !exist[p.slug] }).length;
      $('im_pv').innerHTML = '<p style="margin:12px 0"><b>' + rows.length + '</b> row(s) read: <span class="pill ok">' + fresh + ' new</span> <span class="pill sch">' + (ok.length - fresh) + ' update</span> ' + (bad.length ? '<span class="pill off">' + bad.length + ' need fixing</span>' : '') + '</p>' +
        (ok.length ? '<table><thead><tr><th>Slug</th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th></th></tr></thead><tbody>' + ok.slice(0, 8).map(function (p) { return '<tr><td>' + esc(p.slug) + '</td><td>' + esc(p.name) + '</td><td>' + esc(p.categoryLabel) + '</td><td>' + inr(p.price) + '</td><td>' + (p.stock == null ? '-' : p.stock) + '</td><td>' + (exist[p.slug] ? 'update' : 'new') + '</td></tr>' }).join('') + (ok.length > 8 ? '<tr><td colspan="6" class="muted">and ' + (ok.length - 8) + ' more</td></tr>' : '') + '</tbody></table>' : '') +
        (bad.length ? '<p class="err" style="margin-top:10px">These rows will be skipped. Fix them in the sheet and upload again:<br>' + bad.slice(0, 12).map(function (b) { return 'Row ' + b.row + ' (' + esc(b.name) + '): fix ' + esc(b.why) }).join('<br>') + (bad.length > 12 ? '<br>and ' + (bad.length - 12) + ' more' : '') + '</p>' : '') +
        (ok.length ? '<button class="btn" id="im_go" style="margin-top:12px">Import ' + ok.length + ' product(s)</button>' : '');
      if (ok.length) $('im_go').onclick = function () {
        this.disabled = true; this.textContent = 'Importing...';
        api('/products/import', 'POST', { items: ok }).then(function (r) { return load().then(function () { toast('Added ' + r.upserted + ', updated ' + r.modified); S.tab = 'products'; draw() }) }).catch(function (er) { $('fe').textContent = er.message; $('im_go').disabled = false; $('im_go').textContent = 'Try again' });
      };
    }
    function fromText(t) { $('fe').textContent = ''; try { t = t.trim(); ingest(t[0] === '[' ? JSON.parse(t) : parseCSV(t)) } catch (e) { $('fe').textContent = 'Could not read that data: ' + e.message } }
    $('im_p').onclick = function () { fromText($('im_t').value) };
    $('im_f').onchange = function () {
      var f = this.files[0]; if (!f) return; $('fe').textContent = ''; $('im_pv').innerHTML = '';
      if (/\.xlsx?$/i.test(f.name)) f.arrayBuffer().then(function (buf) { xl(function () { try { var wb = XLSX.read(buf, { type: 'array' }), ws = wb.Sheets[wb.SheetNames[0]]; ingest(XLSX.utils.sheet_to_json(ws, { defval: '' })) } catch (e) { $('fe').textContent = 'Could not read that Excel file: ' + e.message } }) });
      else f.text().then(fromText);
    };
  }

  /* ---------- dashboard ---------- */
  function dashView() {
    var m = $('m'), P = S.products, O = S.orders, live = P.filter(function (p) { return p.active }).length, low = P.filter(function (p) { return p.active && p.stock <= 5 });
    var open = O.filter(function (o) { return o.status === 'placed' || o.status === 'confirmed' }).length;
    var paid = O.filter(function (o) { return o.payStatus === 'paid' && o.status !== 'cancelled' }), rev = paid.reduce(function (s, o) { return s + (o.total || 0) }, 0);
    var pubs = S.posts.filter(function (p) { return p.status === 'published' }).length;
    var days = [], i; for (i = 13; i >= 0; i--) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); days.push({ d: d, n: 0 }) }
    O.forEach(function (o) { var t = new Date(o.createdAt); t.setHours(0, 0, 0, 0); days.forEach(function (x) { if (+x.d === +t) x.n++ }) });
    var mx = Math.max.apply(null, days.map(function (x) { return x.n }).concat([1]));
    var stat = function (l, v, s, t) { return '<button class="stat" data-go="' + t + '"><small>' + l + '</small><b>' + v + '</b><span>' + s + '</span></button>' };
    m.innerHTML = '<div class="head"><div><h2>Dashboard</h2><p class="muted">Everything shown here is read from your database.</p></div><div class="row"><button class="btn alt" id="q_p">+ New product</button><button class="btn" id="q_b">+ New blog post</button></div></div>' +
      '<div class="stats">' + stat('Products', P.length, live + ' live · ' + (P.length - live) + ' hidden', 'products') + stat('Orders', O.length, open + ' to process', 'orders') + stat('Paid online', inr(rev), paid.length + ' paid order(s)', 'orders') + stat('Customers', customers().length, 'from order history', 'customers') + stat('Blog posts', S.posts.length, pubs + ' published · ' + (S.posts.length - pubs) + ' draft', 'posts') + stat('Low stock', low.length, '5 or fewer left', 'products') + '</div>' +
      '<div class="two"><div class="acard"><h3 class="ch">Orders, last 14 days</h3><div class="bars">' + days.map(function (x) { return '<div title="' + x.d.toLocaleDateString('en-GB') + ': ' + x.n + ' order(s)"><i style="height:' + Math.round(x.n / mx * 100) + '%"></i><span>' + x.d.getDate() + '</span></div>' }).join('') + '</div></div>' +
      '<div class="acard"><h3 class="ch">Site status</h3><ul class="ul"><li><span class="pill ok">Online</span> Storefront reads live products and posts from the API</li><li>Changes appear on the site within 30 seconds</li><li>' + S.posts.filter(function (p) { return p.status === 'published' && new Date(p.publishedAt) > new Date() }).length + ' scheduled post(s)</li><li>' + (S.seo.length) + ' page(s) with custom SEO</li></ul></div></div>' +
      '<div class="two"><div class="acard"><h3 class="ch">Recent orders</h3>' + (O.slice(0, 5).map(function (o) { var a = o.address || {}; return '<div class="li"><span><b>' + esc(o.orderId) + '</b> <small class="muted">' + esc(a.name || '') + '</small></span><span>' + inr(o.total) + ' <span class="pill ' + (o.payStatus === 'paid' || o.payStatus === 'cod' ? 'ok' : 'off') + '">' + esc(o.status) + '</span></span></div>' }).join('') || '<p class="muted">No orders yet.</p>') + '</div>' +
      '<div class="acard"><h3 class="ch">Recently updated products</h3>' + (P.slice().sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1 }).slice(0, 5).map(function (p) { return '<div class="li"><span><b>' + esc(p.name) + '</b></span><small class="muted">' + ago(p.updatedAt) + '</small></div>' }).join('') || '<p class="muted">No products yet.</p>') + (low.length ? '<h3 class="ch" style="margin-top:14px">Low stock</h3>' + low.slice(0, 4).map(function (p) { return '<div class="li"><span>' + esc(p.name) + '</span><b style="color:#A9360A">' + p.stock + ' left</b></div>' }).join('') : '') + '</div></div>';
    m.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go) } });
    $('q_p').onclick = function () { go('products', function () { editForm(null) }) };
    $('q_b').onclick = function () { go('posts', function () { postForm(null) }) };
  }

  /* ---------- customers (from orders) ---------- */
  function customersView() {
    var m = $('m'), all = customers();
    m.innerHTML = '<div class="head"><h2>Customers (' + all.length + ')</h2><input type="text" id="cq" placeholder="Search name, phone or email" style="width:260px" value="' + esc(S.cq || '') + '"></div><p class="muted" style="margin-bottom:12px">Built from order history (grouped by phone or email). Cancelled orders are not counted in the total.</p><div class="acard"><table><thead><tr><th>Customer</th><th>Phone</th><th>Email</th><th>Orders</th><th>Total spent</th><th>Last order</th></tr></thead><tbody id="cb"></tbody></table></div>';
    function rows() {
      var q = (S.cq || '').toLowerCase();
      $('cb').innerHTML = all.filter(function (c) { return !q || [c.name, c.phone, c.email].join(' ').toLowerCase().indexOf(q) > -1 }).map(function (c) { return '<tr><td><b>' + esc(c.name || '-') + '</b></td><td>' + esc(c.phone || '-') + '</td><td>' + esc(c.email || '-') + '</td><td>' + c.orders + '</td><td>' + inr(c.spent) + '</td><td class="muted">' + new Date(c.last).toLocaleDateString('en-GB') + '</td></tr>' }).join('') || '<tr><td colspan="6" class="muted">No customers yet. They appear after the first order.</td></tr>';
    }
    rows(); $('cq').oninput = function () { S.cq = this.value; rows() };
  }

  /* ---------- blog ---------- */
  function postState(p) { return p.status !== 'published' ? ['Draft', 'off'] : new Date(p.publishedAt) > new Date() ? ['Scheduled', 'sch'] : ['Published', 'ok'] }
  function sampleBanner() {
    var n = (S.site.samplePosts || []).filter(function (x) { return !S.posts.some(function (p) { return '/blog/' + p.slug === x.path }) }).length;
    return n ? '<div class="acard" style="margin-bottom:12px"><b>' + n + ' sample stories are still outside the admin.</b> <span class="muted">Copy them here to edit the text, photo, products, FAQs and SEO. Your own posts are never changed.</span><div style="margin-top:8px"><button class="btn" id="imps">Import the ' + n + ' sample stories</button></div></div>' : '';
  }
  function postsView() {
    var m = $('m');
    m.innerHTML = '<div class="head"><div><h2>Blog (' + S.posts.length + ')</h2><p class="muted">Posts written here appear on /blog and at their own address. Sample posts that shipped with the site are listed under SEO &amp; metadata.</p></div><div class="row"><input type="text" id="bq" placeholder="Search posts" style="width:220px" value="' + esc(S.bq || '') + '"><button class="btn" id="nb">+ New post</button></div></div>'+ sampleBanner() +'<div class="seg" id="bfl" style="margin-bottom:12px">' + [['', 'All'], ['published', 'Published'], ['scheduled', 'Scheduled'], ['draft', 'Drafts']].map(function (x) { var n = S.posts.filter(function (p) { return !x[0] || postState(p)[0].toLowerCase() === x[0] }).length; return '<button data-f="' + x[0] + '" class="' + ((S.bf || '') === x[0] ? 'on' : '') + '">' + x[1] + ' (' + n + ')</button>' }).join('') + '</div><div class="acard"><table><thead><tr><th></th><th>Title</th><th>Category</th><th>Status</th><th>Date</th><th></th></tr></thead><tbody id="bb"></tbody></table></div>';
    function rows() {
      var q = (S.bq || '').toLowerCase();
      $('bb').innerHTML = S.posts.filter(function (p) { return (!q || (p.title + ' ' + p.category + ' ' + (p.tags || []).join(' ')).toLowerCase().indexOf(q) > -1) && (!S.bf || postState(p)[0].toLowerCase() === S.bf) }).map(function (p) {
        var st = postState(p);
        return '<tr><td>' + (p.image ? '<img src="' + esc(imgSrc(p.image)) + '" alt="">' : '') + '</td><td><b>' + esc(p.title) + '</b>' + (p.featured ? ' <span class="pill ok">Featured</span>' : '') + '<div class="muted">/blog/' + esc(p.slug) + '</div></td><td>' + esc(p.category) + '</td><td><span class="pill ' + st[1] + '">' + st[0] + '</span></td><td class="muted">' + (st[0] === 'Scheduled' ? 'Goes live<br><b>' + new Date(p.publishedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</b>' : p.publishedAt ? new Date(p.publishedAt).toLocaleDateString('en-GB') : '-') + '</td><td class="row"><button class="btn alt sm" data-e="' + esc(p.slug) + '">Edit</button><a class="btn alt sm" href="/blog/' + esc(p.slug) + '" target="_blank">View</a><button class="btn red sm" data-d="' + esc(p.slug) + '">Delete</button></td></tr>';
      }).join('') || '<tr><td colspan="6" class="muted">No posts yet. Click "New post" to write your first story.</td></tr>';
      $('bb').querySelectorAll('[data-e]').forEach(function (b) { b.onclick = function () { postForm(b.dataset.e) } });
      $('bb').querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { if (!confirm('Delete this post permanently?')) return; api('/posts/' + b.dataset.d, 'DELETE').then(function () { S.posts = S.posts.filter(function (p) { return p.slug !== b.dataset.d }); postsView(); toast('Deleted') }).catch(fail) } });
    }
    if ($('imps')) $('imps').onclick = function () { this.disabled = true; api('/posts/seed-samples', 'POST', {}).then(function (r) { return load().then(function () { postsView(); toast('Imported ' + r.added + ' stories') }) }).catch(fail) };
    $('bfl').querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { S.bf = b.dataset.f; postsView() } });
    rows(); $('bq').oninput = function () { S.bq = this.value; rows() }; $('nb').onclick = function () { postForm(null) };
  }

  var TB = [['p', 'Paragraph', 'P'], ['h2', 'Heading', 'H2'], ['h3', 'Sub-heading', 'H3'], ['bold', 'Bold', '<b>B</b>'], ['italic', 'Italic', '<i>I</i>'], ['ul', 'Bullet list', '\u2022 List'], ['ol', 'Numbered list', '1. List'], ['quote', 'Quote', '\u201C Quote'], ['link', 'Link', 'Link'], ['img', 'Image', 'Image'], ['clear', 'Clear formatting', 'Clear'], ['src', 'Edit HTML', '&lt;/&gt;']];
  function postForm(slug, tab) {
    var fresh = { status: 'draft', tags: [], seo: {}, author: 'Oorvani', category: 'Styling', content: '' };
    (slug ? api('/posts/' + slug) : Promise.resolve(fresh)).then(function (p) { renderPost(p, !slug, tab || 'content') }).catch(fail);
  }
  function renderPost(p, isNew, tab) {
    var mode = p.status !== 'published' ? 'draft' : new Date(p.publishedAt) > new Date() ? 'schedule' : 'now', kt = (p.takeaways || []).slice(), fq = (p.faqs || []).map(function (f) { return { q: f.q, a: f.a } }), rel = (p.related || []).slice(), prd = (p.products || []).slice();
    var s = p.seo || {}, local = function (d) { if (!d) return ''; var x = new Date(d); return new Date(x - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16) };
    $('md').innerHTML = '<div class="modal"><div class="wide"><div class="head"><h2>' + (isNew ? 'New blog post' : 'Edit blog post') + '</h2><div class="row"><div class="seg"><button type="button" data-pt="content">Content</button><button type="button" data-pt="seo">SEO &amp; sharing</button></div><button class="btn alt sm" id="x">Close</button></div></div><form id="bf">' +
      '<div id="pt_content"><div class="grid"><div class="full"><label>Title</label><input type="text" id="p_t" required value="' + esc(p.title) + '" placeholder="How to style a kurta for work"></div>' +
      '<div><label>URL slug</label><input type="text" id="p_s" required ' + (isNew ? '' : 'readonly ') + 'value="' + esc(p.slug) + '"><span class="hint">/blog/<span id="p_su">' + esc(p.slug || '') + '</span></span></div>' +
      '<div><label>Publishing</label><select id="p_st"><option value="draft"' + (mode === 'draft' ? ' selected' : '') + '>Draft (not on the site)</option><option value="now"' + (mode === 'now' ? ' selected' : '') + '>Published</option><option value="schedule"' + (mode === 'schedule' ? ' selected' : '') + '>Schedule for later</option></select></div>' +
      '<div id="p_dw"' + (mode === 'schedule' ? '' : ' hidden') + '><label>Go-live date and time</label><input type="datetime-local" id="p_dt" value="' + (mode === 'schedule' ? local(p.publishedAt) : '') + '"><span class="hint">Your local time. The story appears by itself within 30 seconds of this time.</span></div>' +
      '<div><label>Featured</label><label class="row"><input type="checkbox" id="p_f"' + (p.featured ? ' checked' : '') + '> Featured story</label></div>' +
      '<div><label>Category</label><input type="text" id="p_c" list="p_cl" value="' + esc(p.category) + '"><datalist id="p_cl"><option>Styling<option>Care<option>Sarees<option>Co-ords<option>Festive</datalist></div>' +
      '<div><label>Author</label><input type="text" id="p_a" value="' + esc(p.author) + '"></div>' +
      '<div class="full"><label>Tags <span class="hint">comma separated</span></label><input type="text" id="p_tg" value="' + esc((p.tags || []).join(', ')) + '"></div>' +
      '<div class="full"><label>Short excerpt <span class="hint">shown on the blog page and used as the default description</span></label><textarea id="p_ex" style="min-height:64px">' + esc(p.excerpt) + '</textarea></div>' +
      '<div class="full"><label>Key takeaways <span class="hint">2 to 4 short bullet points shown in a box above the story</span></label><div id="p_kt"></div><button type="button" class="btn alt sm" id="p_kta">+ Add point</button></div>' +
      '<div class="full"><label>Cover image link <span class="hint">from Cloudinary</span></label><div class="row"><input type="text" id="p_im" style="flex:1" value="' + esc(p.image) + '" placeholder="https://res.cloudinary.com/..."></div><div class="thumbs" id="p_th"></div></div>' +
      '<div class="full"><label>Cover image alt text</label><input type="text" id="p_ia" value="' + esc(p.imageAlt) + '" placeholder="Describe the picture for screen readers and search"></div>' +
      '<div class="full"><label>Story <span class="hint" id="p_wc"></span> <button type="button" class="btn alt sm" id="p_tpl" style="margin-left:8px">Start from outline</button></label><div class="tb">' + TB.map(function (t) { return '<button type="button" data-c="' + t[0] + '" title="' + t[1] + '">' + t[2] + '</button>' }).join('') + '</div><div id="p_ed" class="ed prose" contenteditable="true">' + (p.content || '<p></p>') + '</div><textarea id="p_src" class="src" hidden></textarea></div>' +
      '<div class="full"><label>FAQs <span class="hint">3 to 6 real questions readers ask. Shown under the story and added as FAQ schema for search and AI answers</span></label><div id="p_fq"></div><button type="button" class="btn alt sm" id="p_fqa">+ Add question</button></div>' +
      '<div class="full"><label>Shop this story <span class="hint">products shown under the story (up to 8). <b id="p_pc"></b></span></label><input type="text" id="p_pq" placeholder="Search products to add" style="margin-bottom:8px"><div id="p_pl" class="plist2"></div></div>' +
      '<div class="full"><label>Keep reading <span class="hint">pick up to 3 related stories (empty = latest stories)</span></label><div id="p_rl" class="row" style="flex-wrap:wrap"></div></div>' +
      '<div class="full"><div id="p_ck" class="acard" style="margin:0"></div></div></div></div>' +
      '<div id="pt_seo" hidden><div class="grid"><div class="full"><div id="p_gp"></div></div>' +
      '<div class="full"><label>SEO title <span id="c_t"></span></label><input type="text" id="s_t" value="' + esc(s.title) + '" placeholder="Leave empty to use: post title | Oorvani"></div>' +
      '<div class="full"><label>Meta description <span id="c_d"></span></label><textarea id="s_d" style="min-height:64px" placeholder="Leave empty to use the excerpt">' + esc(s.description) + '</textarea></div>' +
      '<div class="full"><label>Canonical URL <span class="hint">only if this story was first published elsewhere</span></label><input type="text" id="s_c" value="' + esc(s.canonical) + '"></div>' +
      '<div><label>Open Graph title</label><input type="text" id="s_ot" value="' + esc(s.ogTitle) + '"></div><div><label>Open Graph image URL <span class="hint">social sharing image</span></label><input type="text" id="s_oi" value="' + esc(s.ogImage) + '" placeholder="Empty = cover image"></div>' +
      '<div class="full"><label>Open Graph description</label><textarea id="s_od" style="min-height:54px">' + esc(s.ogDescription) + '</textarea></div>' +
      '<div class="full"><label class="row"><input type="checkbox" id="s_n"' + (s.noindex ? ' checked' : '') + '> Hide this post from search engines (noindex, also removed from the sitemap)</label></div></div></div>' +
      '<p class="err" id="fe"></p><div class="row" style="margin-top:12px"><button class="btn" type="submit">Save post</button><span class="hint">Structured data (Article schema) is added automatically.</span></div></form></div></div>';
    var ed = $('p_ed'), srcOn = false;
    function listKt() { $('p_kt').innerHTML = kt.map(function (t, i) { return '<div class="row" style="margin-bottom:6px"><input type="text" style="flex:1" data-k="' + i + '" value="' + esc(t) + '" placeholder="One clear takeaway"><button type="button" class="btn alt sm" data-kx="' + i + '">Remove</button></div>' }).join(''); $('p_kt').querySelectorAll('[data-k]').forEach(function (e) { e.oninput = function () { kt[+e.dataset.k] = e.value; check() } }); $('p_kt').querySelectorAll('[data-kx]').forEach(function (b) { b.onclick = function () { kt.splice(+b.dataset.kx, 1); listKt(); check() } }) }
    function listFq() { $('p_fq').innerHTML = fq.map(function (f, i) { return '<div style="border:1px solid #e4dccd;border-radius:10px;padding:10px;margin-bottom:8px"><input type="text" data-q="' + i + '" value="' + esc(f.q) + '" placeholder="Question, e.g. How do I wash a silk kurta?"><textarea data-a="' + i + '" style="min-height:60px;margin-top:6px" placeholder="Answer in 1 to 3 plain sentences">' + esc(f.a) + '</textarea><button type="button" class="btn alt sm" data-fx="' + i + '" style="margin-top:6px">Remove</button></div>' }).join(''); $('p_fq').querySelectorAll('[data-q]').forEach(function (e) { e.oninput = function () { fq[+e.dataset.q].q = e.value; check() } }); $('p_fq').querySelectorAll('[data-a]').forEach(function (e) { e.oninput = function () { fq[+e.dataset.a].a = e.value; check() } }); $('p_fq').querySelectorAll('[data-fx]').forEach(function (b) { b.onclick = function () { fq.splice(+b.dataset.fx, 1); listFq(); check() } }) }
    function listRl() { var o = S.posts.filter(function (x) { return x.slug !== p.slug }); $('p_rl').innerHTML = o.length ? o.map(function (x) { return '<label class="row" style="margin-right:14px"><input type="checkbox" data-r="' + esc(x.slug) + '"' + (rel.indexOf(x.slug) > -1 ? ' checked' : '') + '> ' + esc(x.title) + '</label>' }).join('') : '<span class="muted">Publish more stories to link them here.</span>'; $('p_rl').querySelectorAll('[data-r]').forEach(function (e) { e.onchange = function () { rel = rel.filter(function (x) { return x !== e.dataset.r }); if (e.checked) { if (rel.length >= 3) { e.checked = false; toast('Pick up to 3'); return } rel.push(e.dataset.r) } } }) }
    function listPr() {
      var q = ($('p_pq').value || '').toLowerCase(), all = S.products.filter(function (x) { return prd.indexOf(x.slug) > -1 || !q || (x.name + ' ' + x.categoryLabel).toLowerCase().indexOf(q) > -1 });
      all.sort(function (a, b) { return (prd.indexOf(b.slug) > -1) - (prd.indexOf(a.slug) > -1) });
      $('p_pc').textContent = prd.length + ' selected';
      $('p_pl').innerHTML = all.slice(0, 40).map(function (x) { return '<label class="prow"><input type="checkbox" data-pr="' + esc(x.slug) + '"' + (prd.indexOf(x.slug) > -1 ? ' checked' : '') + '><img src="' + esc(imgSrc((x.images || [])[0])) + '" alt=""><span>' + esc(x.name) + '<small class="muted"> ' + inr(x.price) + '</small></span></label>' }).join('') || '<span class="muted">No products match.</span>';
      $('p_pl').querySelectorAll('[data-pr]').forEach(function (e) { e.onchange = function () { prd = prd.filter(function (z) { return z !== e.dataset.pr }); if (e.checked) { if (prd.length >= 8) { e.checked = false; toast('Pick up to 8'); return } prd.push(e.dataset.pr) } listPr() } });
    }
    $('p_pq').oninput = listPr;
    $('p_kta').onclick = function () { if (kt.length < 6) { kt.push(''); listKt() } }; $('p_fqa').onclick = function () { if (fq.length < 10) { fq.push({ q: '', a: '' }); listFq() } };
    $('p_st').onchange = function () { $('p_dw').hidden = this.value !== 'schedule'; check() };
    function check() {
      var h = html(), txt = h.replace(/<[^>]+>/g, ' '), words = txt.split(/\s+/).filter(Boolean).length, h2 = (h.match(/<h2[\s>]/gi) || []).length, okf = fq.filter(function (f) { return f.q.trim() && f.a.trim() }).length, ml = $('s_d').value.length || $('p_ex').value.length;
      $('p_wc').textContent = words + ' words, about ' + Math.max(1, Math.round(words / 200)) + ' min read';
      var L = [[$('p_t').value.length >= 20 && $('p_t').value.length <= 65, 'Title is 20 to 65 characters'], [ml >= 110 && ml <= 160, 'Description (excerpt or meta) is 110 to 160 characters'], [!!$('p_im').value.trim() && !!$('p_ia').value.trim(), 'Cover image with alt text'], [words >= 600, 'At least 600 words'], [h2 >= 3, 'At least 3 H2 headings'], [kt.filter(Boolean).length >= 2, '2 or more key takeaways'], [okf >= 3, '3 or more complete FAQs'], [/<a\s/i.test(h), 'At least one link in the story']];
      $('p_ck').innerHTML = '<b>Before you publish</b> <span class="muted">(' + L.filter(function (x) { return x[0] }).length + '/' + L.length + ')</span><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:4px 16px;margin-top:8px">' + L.map(function (x) { return '<span style="color:' + (x[0] ? '#1FA855' : '#8a7f6e') + '">' + (x[0] ? '\u2714' : '\u25CB') + ' ' + x[1] + '</span>' }).join('') + '</div>';
    }
    $('p_tpl').onclick = function () { if (srcOn) return; if (ed.textContent.trim() && !confirm('Replace what you have written with an empty outline?')) return; ed.innerHTML = '<p>Open with two or three sentences that answer what the reader came for.</p><h2>What to know first</h2><p></p><h2>How to choose</h2><p></p><h2>Styling ideas</h2><p></p><h2>Fabric and care</h2><p></p><h2>Final thoughts</h2><p></p>'; check() };
    ['p_t', 'p_ex', 'p_im', 'p_ia', 's_d'].forEach(function (id) { $(id).addEventListener('input', check) }); ed.addEventListener('input', check); $('p_src').addEventListener('input', check);
    listKt(); listFq(); listRl(); listPr();
    var showTab = function (t) { $('pt_content').hidden = t !== 'content'; $('pt_seo').hidden = t !== 'seo'; $('md').querySelectorAll('[data-pt]').forEach(function (b) { b.classList.toggle('on', b.dataset.pt === t) }); if (t === 'seo') prev() };
    $('md').querySelectorAll('[data-pt]').forEach(function (b) { b.onclick = function () { showTab(b.dataset.pt) } });
    function prev() {
      var t = $('s_t').value || ($('p_t').value + ' | Oorvani'), d = $('s_d').value || $('p_ex').value;
      $('p_gp').innerHTML = gPreview({ path: '/blog/' + $('p_s').value, title: t, desc: d });
      $('c_t').innerHTML = counter($('s_t').value.length, 30, 60); $('c_d').innerHTML = counter($('s_d').value.length, 120, 160);
    }
    ['s_t', 's_d', 'p_t', 'p_ex', 'p_s'].forEach(function (id) { $(id).addEventListener('input', prev) });
    $('x').onclick = function () { $('md').innerHTML = '' };
    var thumbs = function () { var u = $('p_im').value.trim(); $('p_th').innerHTML = u ? '<img src="' + esc(imgSrc(u)) + '" alt="">' : '' }; thumbs(); $('p_im').oninput = thumbs;
    $('p_s').oninput = function () { $('p_su').textContent = this.value };
    if (isNew) $('p_t').oninput = function () { $('p_s').value = slugify(this.value); $('p_su').textContent = $('p_s').value };
    function html() { return srcOn ? $('p_src').value : ed.innerHTML }
    $('md').querySelectorAll('[data-c]').forEach(function (b) {
      b.onmousedown = function (e) { e.preventDefault() };
      b.onclick = function () {
        var c = b.dataset.c, x = function (a, v) { document.execCommand(a, false, v) };
        if (c === 'src') { srcOn = !srcOn; if (srcOn) { $('p_src').value = ed.innerHTML; ed.hidden = true; $('p_src').hidden = false } else { ed.innerHTML = $('p_src').value; ed.hidden = false; $('p_src').hidden = true } return }
        if (srcOn) return; ed.focus();
        if (c === 'p' || c === 'h2' || c === 'h3') x('formatBlock', c); else if (c === 'bold') x('bold'); else if (c === 'italic') x('italic');
        else if (c === 'ul') x('insertUnorderedList'); else if (c === 'ol') x('insertOrderedList'); else if (c === 'quote') x('formatBlock', 'blockquote'); else if (c === 'clear') { x('removeFormat'); x('formatBlock', 'p') }
        else if (c === 'link') { var u = prompt('Link address (https://...)'); if (u) x('createLink', u) }
        else if (c === 'img') { var iu = prompt('Image address (https://... or /path/photo.jpg)'); if (iu) x('insertImage', iu) }
      };
    });
    function pubAt() {
      var v = $('p_st').value, old = p.publishedAt && new Date(p.publishedAt) <= new Date() ? p.publishedAt : null;
      if (v === 'schedule') { var d = new Date($('p_dt').value); return d > new Date() ? d.toISOString() : new Date().toISOString() }
      return v === 'now' ? (old || new Date().toISOString()) : (p.publishedAt || null);
    }
    $('bf').onsubmit = function (e) {
      e.preventDefault();
      var body = {
        title: $('p_t').value.trim(), slug: $('p_s').value.trim(), status: $('p_st').value === 'draft' ? 'draft' : 'published', takeaways: kt.filter(Boolean), faqs: fq, related: rel, products: prd, featured: $('p_f').checked, category: $('p_c').value, author: $('p_a').value, tags: $('p_tg').value, excerpt: $('p_ex').value, image: $('p_im').value.trim(), imageAlt: $('p_ia').value, content: html(),
        publishedAt: pubAt(),
        seo: { title: $('s_t').value, description: $('s_d').value, canonical: $('s_c').value, ogTitle: $('s_ot').value, ogImage: $('s_oi').value, ogDescription: $('s_od').value, noindex: $('s_n').checked }
      };
      if (!body.title) { $('fe').textContent = 'Please enter a title.'; return }
      if (body.image && body.image !== p.image && !okImg(body.image)) { $('fe').textContent = IMG_MSG; return }
      if ($('p_st').value === 'schedule' && !$('p_dt').value) { $('fe').textContent = 'Pick the date and time this story should go live.'; return }
      (isNew ? api('/posts', 'POST', body) : api('/posts/' + p.slug, 'PUT', body)).then(function () { $('md').innerHTML = ''; return load().then(function () { postsView(); toast(body.status !== 'published' ? 'Saved as draft' : new Date(body.publishedAt) > new Date() ? 'Scheduled for ' + new Date(body.publishedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Saved. Live on the site within 30 seconds.') }) }).catch(function (er) { $('fe').textContent = er.message });
    };
    check(); showTab(tab);
  }

  /* ---------- SEO & metadata ---------- */
  function seoRows() {
    var rows = [], map = {}; S.seo.forEach(function (o) { map[o.path] = o });
    (S.site.pages || []).forEach(function (p) { rows.push({ type: 'Page', path: p.path, title: p.title, desc: p.description, noindex: p.noindex }) });
    (S.site.samplePosts || []).forEach(function (p) { if (!S.posts.some(function (x) { return '/blog/' + x.slug === p.path })) rows.push({ type: 'Blog (sample)', path: p.path, title: p.title, desc: p.description, noindex: false }) });
    S.posts.forEach(function (p) { var s = p.seo || {}; rows.push({ type: 'Blog', path: '/blog/' + p.slug, title: s.title || p.title + ' | Oorvani', desc: s.description || p.excerpt, noindex: !!s.noindex, post: p.slug, custom: !!(s.title || s.description || s.canonical || s.ogImage || s.noindex) }) });
    S.products.forEach(function (p) { rows.push({ type: 'Product', path: '/product/' + p.slug, title: p.name + ' | Oorvani', desc: String(p.description || '').slice(0, 155), noindex: !p.active }) });
    rows.forEach(function (r) { var o = map[r.path]; if (o && !r.post) { r.custom = true; r.over = o; if (o.title) r.title = o.title; if (o.description) r.desc = o.description; if (o.noindex) r.noindex = true } });
    return rows;
  }
  function seoView() {
    var m = $('m'), t = S.seoTab || 'pages';
    m.innerHTML = '<div class="head"><div><h2>SEO &amp; metadata</h2><p class="muted">Titles, descriptions, canonical links, social images and indexing for every page.</p></div><div class="seg"><button data-t="pages" class="' + (t === 'pages' ? 'on' : '') + '">Pages</button><button data-t="global" class="' + (t === 'global' ? 'on' : '') + '">Site defaults</button></div></div><div id="sv"></div>';
    m.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { S.seoTab = b.dataset.t; seoView() } });
    t === 'global' ? seoGlobal() : seoPages();
  }
  function seoPages() {
    var all = seoRows(), types = ['All'].concat(all.map(function (r) { return r.type }).filter(function (v, i, a) { return a.indexOf(v) === i }));
    $('sv').innerHTML = '<div class="row" style="margin-bottom:12px"><input type="text" id="sq2" placeholder="Search path or title" style="width:260px" value="' + esc(S.sq2 || '') + '"><select id="st2" style="width:170px">' + types.map(function (x) { return '<option' + (x === (S.st2 || 'All') ? ' selected' : '') + '>' + x + '</option>' }).join('') + '</select><label class="row"><input type="checkbox" id="sw2"' + (S.sw2 ? ' checked' : '') + '> Needs attention</label><span class="muted" id="sc2"></span></div><div class="acard"><table><thead><tr><th>Type</th><th>Page</th><th>Title</th><th>Description</th><th>Indexing</th><th></th></tr></thead><tbody id="sb2"></tbody></table></div>';
    var bad = function (r) { return !r.desc || r.desc.length > 165 || r.title.length > 70 };
    function rows() {
      var q = (S.sq2 || '').toLowerCase(), ty = S.st2 || 'All';
      var list = all.filter(function (r) { return (ty === 'All' || r.type === ty) && (!q || (r.path + ' ' + r.title).toLowerCase().indexOf(q) > -1) && (!S.sw2 || bad(r)) });
      $('sc2').textContent = list.length + ' of ' + all.length;
      $('sb2').innerHTML = list.slice(0, 150).map(function (r) {
        return '<tr><td><span class="pill">' + r.type + '</span></td><td><b>' + esc(r.path) + '</b>' + (r.custom ? ' <span class="pill ok">custom</span>' : '') + '</td><td>' + esc(r.title) + (r.title.length > 70 ? ' <span class="cnt warn">long</span>' : '') + '</td><td class="muted">' + (r.desc ? esc(r.desc.slice(0, 80)) + (r.desc.length > 80 ? '...' : '') : '<span class="cnt warn">missing</span>') + '</td><td>' + (r.noindex ? '<span class="pill off">noindex</span>' : '<span class="pill ok">indexed</span>') + '</td><td><button class="btn alt sm" data-i="' + all.indexOf(r) + '">Edit SEO</button></td></tr>';
      }).join('') || '<tr><td colspan="6" class="muted">No pages match.</td></tr>';
      $('sb2').querySelectorAll('[data-i]').forEach(function (b) { b.onclick = function () { seoEdit(all[Number(b.dataset.i)]) } });
    }
    rows(); $('sq2').oninput = function () { S.sq2 = this.value; rows() }; $('st2').onchange = function () { S.st2 = this.value; rows() }; $('sw2').onchange = function () { S.sw2 = this.checked; rows() };
  }
  function seoEdit(r) {
    if (r.post) return postForm(r.post, 'seo');
    var o = r.over || {};
    $('md').innerHTML = '<div class="modal"><div><div class="head"><h2>SEO for ' + esc(r.path) + '</h2><button class="btn alt sm" id="x">Close</button></div><form id="sf"><div class="grid"><div class="full" id="gp2"></div>' +
      '<div class="full"><label>SEO title <span id="c_t"></span></label><input type="text" id="o_t" value="' + esc(o.title) + '" placeholder="Current: ' + esc(r.title) + '"></div>' +
      '<div class="full"><label>Meta description <span id="c_d"></span></label><textarea id="o_d" style="min-height:70px" placeholder="Current: ' + esc(r.desc) + '">' + esc(o.description) + '</textarea></div>' +
      '<div class="full"><label>Canonical URL <span class="hint">leave empty to use this page</span></label><input type="text" id="o_c" value="' + esc(o.canonical) + '"></div>' +
      '<div class="full"><label>Social sharing image URL (Open Graph)</label><input type="text" id="o_i" value="' + esc(o.ogImage) + '"></div>' +
      '<div class="full"><label class="row"><input type="checkbox" id="o_n"' + (o.noindex ? ' checked' : '') + '> Hide from search engines (noindex, removed from the sitemap)</label></div></div><p class="err" id="fe"></p><div class="row" style="margin-top:12px"><button class="btn" type="submit">Save</button>' + (r.over ? '<button class="btn red" type="button" id="rs">Reset to default</button>' : '') + '<span class="hint">Empty fields keep the default shown in grey.</span></div></form></div></div>';
    var prev = function () { $('gp2').innerHTML = gPreview({ path: r.path, title: $('o_t').value || r.title, desc: $('o_d').value || r.desc }); $('c_t').innerHTML = counter($('o_t').value.length, 30, 60); $('c_d').innerHTML = counter($('o_d').value.length, 120, 160) };
    ['o_t', 'o_d'].forEach(function (id) { $(id).addEventListener('input', prev) }); prev();
    $('x').onclick = function () { $('md').innerHTML = '' };
    var done = function (msg) { $('md').innerHTML = ''; return load().then(function () { seoView(); toast(msg) }) };
    $('sf').onsubmit = function (e) { e.preventDefault(); api('/seo', 'PUT', { path: r.path, title: $('o_t').value, description: $('o_d').value, canonical: $('o_c').value, ogImage: $('o_i').value, noindex: $('o_n').checked }).then(function () { return done('SEO saved. Live within 30 seconds.') }).catch(function (er) { $('fe').textContent = er.message }) };
    if ($('rs')) $('rs').onclick = function () { api('/seo?path=' + encodeURIComponent(r.path), 'DELETE').then(function () { return done('Back to default') }).catch(fail) };
  }
  function seoGlobal() {
    var s = S.settings || {};
    $('sv').innerHTML = '<form class="acard" id="gf"><div class="grid"><div><label>Site name <span class="hint">used in social sharing</span></label><input type="text" id="g_n" value="' + esc(s.siteName || 'Oorvani') + '"></div><div><label>Default share image URL</label><input type="text" id="g_i" value="' + esc(s.defaultOgImage) + '" placeholder="Used when a page has no image"></div><div class="full"><label>Default meta description <span class="hint">used for pages that have none</span></label><textarea id="g_d" style="min-height:70px">' + esc(s.defaultDescription) + '</textarea></div><div class="full"><label>Extra paths to block in robots.txt <span class="hint">one per line, e.g. /private</span></label><textarea id="g_r" style="min-height:70px">' + esc((s.robotsDisallow || []).join('\n')) + '</textarea><span class="hint">Always blocked: /admin, /checkout, /account, /invoice, /order-confirmation</span></div></div><p class="err" id="fe"></p><div class="row" style="margin-top:12px"><button class="btn" type="submit">Save defaults</button><a class="btn alt" href="/sitemap.xml" target="_blank">View sitemap.xml</a><a class="btn alt" href="/robots.txt" target="_blank">View robots.txt</a></div><p class="hint" style="margin-top:10px">The sitemap lists only live products and published posts, and leaves out anything marked noindex. Structured data: Product, Article and FAQ schema are generated automatically.</p></form>';
    $('gf').onsubmit = function (e) { e.preventDefault(); api('/settings', 'PUT', { siteName: $('g_n').value, defaultOgImage: $('g_i').value, defaultDescription: $('g_d').value, robotsDisallow: $('g_r').value.split('\n') }).then(function (j) { S.settings = j; toast('Saved. Live within 30 seconds.') }).catch(function (er) { $('fe').textContent = er.message }) };
  }

  if (S.key) load().then(draw); else draw();
})();
