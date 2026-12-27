/* Oorvani storefront: bag, wishlist, search, product options, checkout, account, invoice and shop filters.
   The page itself comes ready from the server. Prices shown here are for display only: the backend sets every price again. */
/* The product list is one file shared by every page (see app/catalog.json). The rest of the script starts once it is here; the browser keeps it, so later pages start at once. */
(function (start) {
  var c = window.OORVANI || {}; if (window.OORVANI_PRODUCTS || !c.catalog) return start();
  fetch(c.catalog).then(function (r) { if (!r.ok) throw 0; return r.json() }).then(function (l) { window.OORVANI_PRODUCTS = l }, function () { window.OORVANI_PRODUCTS = [] }).then(start);
})(function () {
  'use strict';
  var body = document.body, CFG = window.OORVANI || {}, API = String(CFG.api || '').replace(/\/$/, ''), F = CFG.f || {}, PRODUCTS = window.OORVANI_PRODUCTS || [], BY = {};
  PRODUCTS.forEach(function (p) { BY[p.id] = p });
  var $ = function (id) { return document.getElementById(id) }, all = function (q, r) { return [].slice.call((r || document).querySelectorAll(q)) };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] }) };
  var inr = function (n) { return '\u20B9' + Number(n || 0).toLocaleString('en-IN') };
  var day = function (d) { return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) };
  var ARROW = '<svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z"/></svg>';
  var BAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>';
  var opts = function (it) { return [it.color, it.size ? 'Size ' + it.size : ''].filter(Boolean).join(' \u00B7 ') || 'Free size' };
  /* A small copy of a photo saved on an order (Cloudinary resizes by itself, photos on this site have ready-made copies). */
  function small(u) {
    u = String(u || ''); if (!u) return '';
    var c = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?![a-z]{1,3}_[^/]*w_)(.+)$/i.exec(u); if (c) return c[1] + 'f_auto,q_auto,c_limit,w_220/' + c[2];
    if (/^https:/i.test(u)) return u.replace(/-1200\.(webp|jpg)$/, '-480.$1');
    var m = /^\/?(?:Prouct Image|product-images)\/(.+?)\.(jpe?g|png)$/i.exec(u); return m ? encodeURI('/product-images/' + m[1] + (m[2] === 'png' ? '-png' : '') + '-220.webp') : encodeURI('/' + u.replace(/^\//, ''));
  }

  /* ---------- storage ---------- */
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v } catch (e) { return d } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } }
  function drop() { [].forEach.call(arguments, function (k) { try { localStorage.removeItem(k) } catch (e) { } }) }
  drop('oorvani_orders', 'oorvani_last_order', 'oorvani_address'); /* older versions kept names and addresses in the browser */
  var cart = load('oorvani_cart', []), wish = load('oorvani_wish', []);
  if (!Array.isArray(cart)) cart = []; if (!Array.isArray(wish)) wish = [];

  /* ---------- sign-in (Clerk) and backend ---------- */
  /* Calls the backend directly. When a browser or an ad blocker stops that, the same call goes through this site's own address, and so do all later ones.
     Repeating is safe: an order carries a key, so the backend returns the first one instead of creating a second. */
  function net(path, o) { var used = API; return fetch(used + path, o).catch(function (e) { if (!used) throw e; return fetch(path, o).then(function (r) { API = ''; return r }) }) }
  var clerkP = null;
  /* Right after loading, the sign-in service can say "nobody" for a moment before it finds the session. When somebody was signed in on this device, give it up to three seconds before believing that. */
  function settle(c, res) {
    if (c.user || !(load('oorvani_uid', null) || /__client_uat[^=;]*=[1-9]/.test(document.cookie))) return res(c); var off, t, over = false, done = function () { if (over) return; over = true; clearTimeout(t); if (off) off(); res(c) };
    t = setTimeout(done, 3000); off = c.addListener(function (x) { if (x.user) setTimeout(done, 0) });
  }
  function loadClerk() {
    if (!CFG.clerkKey) return Promise.resolve(null);
    if (!clerkP) clerkP = new Promise(function (res) {
      var host; try { host = atob(CFG.clerkKey.split('_')[2]).replace(/\$$/, '') } catch (e) { res(null); return }
      var s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous'; s.setAttribute('data-clerk-publishable-key', CFG.clerkKey);
      s.src = 'https://' + host + '/npm/@clerk/clerk-js@5/dist/clerk.browser.js';
      s.onload = function () { window.Clerk.load().then(function () { settle(window.Clerk, res) }).catch(function () { res(null) }) };
      s.onerror = function () { res(null) }; document.head.appendChild(s);
    });
    return clerkP;
  }
  function signIn(to) { loadClerk().then(function (c) { if (c) c.openSignIn({ forceRedirectUrl: to || location.href, signUpForceRedirectUrl: to || location.href }); else note('Sign-in could not be loaded. Check your connection and refresh the page.') }) }
  function api(path, method, data) {
    return loadClerk().then(function (c) { return c && c.session ? c.session.getToken() : null }).catch(function () { return null }).then(function (t) {
      var h = { 'Content-Type': 'application/json' }; if (t) h.Authorization = 'Bearer ' + t;
      return net(path, { cache: 'no-store', method: method || 'GET', headers: h, body: data ? JSON.stringify(data) : undefined });
    }).then(function (r) { return r.json().catch(function () { return {} }).then(function (j) { if (!r.ok) { var e = new Error(j.error || (r.status >= 500 ? 'The server is not answering. It may be starting up, so please try again in a minute.' : 'Something went wrong. Please try again.')); e.code = j.code; e.total = j.total; e.status = r.status; throw e } return j }) },
      function () { throw new Error('Could not reach the server. Please try again in a moment.') });
  }
  function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s) }) }

  /* The customer's picture in the header. It is remembered, so it does not blink in on every page. */
  var acct = document.querySelector('.icons a[href="/account"]');
  function face(url) { if (!acct) return; var g = acct.querySelector('.avatar'); if (!url) { if (g) g.remove(); return } if (g && g.src === url) return; if (!g) { g = new Image(); g.className = 'avatar'; g.alt = ''; acct.insertBefore(g, acct.firstChild) } g.src = url }
  /* Signing out leaves nothing personal behind on a shared computer. */
  function forget() { drop('oorvani_cart', 'oorvani_wish', 'oorvani_uid', 'oorvani_me', 'oorvani_dirty', 'oorvani_recent'); face(''); try { sessionStorage.clear() } catch (e) { } cart = []; wish = []; renderBag(); renderWish(); syncHearts() }
  if (CFG.clerkKey) {
    if (acct) acct.addEventListener('click', function (e) { var c = window.Clerk && window.Clerk.loaded ? window.Clerk : null; if (c && !c.user) { e.preventDefault(); signIn(location.origin + '/account') } });
    var hello = function (c) { var u = c.user; if (uid === u.id) return; face(u.imageUrl); save('oorvani_me', { n: u.fullName || u.firstName || '', e: (u.primaryEmailAddress && u.primaryEmailAddress.emailAddress) || '', i: u.imageUrl || '' }); if ($('cd-signin')) $('cd-signin').hidden = true; syncAccount(u.id) };
    loadClerk().then(function (c) {
      if (!c) return; var gone; if (c.user) hello(c); else if (load('oorvani_uid', null)) forget(); /* the session ended somewhere else */
      /* A short gap while the session is renewed is not a sign-out. */
      c.addListener(function (x) { clearTimeout(gone); if (x.user) return setTimeout(function () { if (c.user) hello(c) }, 0); if (load('oorvani_uid', null)) gone = setTimeout(function () { if (!c.user && load('oorvani_uid', null)) forget() }, 3000) });
    });
  } else if ($('cd-signin')) $('cd-signin').hidden = true;

  /* Bag and wishlist follow the customer to every device. The first time they are joined; after that the account's copy counts, unless this device has newer changes. */
  var pushT, uid = null;
  function push() { return api('/api/me', 'PUT', { cart: cart, wish: wish }).then(function () { drop('oorvani_dirty') }).catch(function () { }) }
  function changed() { save('oorvani_cart', cart); save('oorvani_wish', wish); if (!uid) return; save('oorvani_dirty', 1); clearTimeout(pushT); pushT = setTimeout(push, 700) }
  function syncAccount(id) {
    uid = id;
    var before = load('oorvani_uid', null), dirty = load('oorvani_dirty', 0);
    if (before && before !== id) { cart = []; wish = [] }
    if (before === id && dirty) return push();
    api('/api/me').then(function (me) {
      if (before === id) { if (load('oorvani_dirty', 0)) return; cart = me.cart; wish = me.wish }
      else { me.cart.forEach(function (s) { var f = cart.filter(function (x) { return key(x) === key(s) })[0]; if (f) f.qty = Math.max(f.qty, s.qty); else cart.push(s) }); me.wish.forEach(function (w) { if (wish.indexOf(w) < 0) wish.push(w) }) }
      save('oorvani_uid', id); tidy(true); save('oorvani_cart', cart); save('oorvani_wish', wish); if (before !== id) push();
      renderBag(); renderWish(); syncHearts(); document.dispatchEvent(new Event('oorvani:bag'));
    }).catch(function () { });
  }

  /* ---------- prices and stock ---------- */
  function px(p, size) { var s = p && (p.sp || []).filter(function (x) { return x[0] === size })[0]; return s && s[1] > 0 ? { p: s[1], m: Math.max(s[2] || p.m, s[1]) } : { p: p ? p.p : 0, m: p ? p.m : 0 } }
  function priceHtml(p, m) { return '<span class="now">' + inr(p) + '</span>' + (m > p ? ' <s><span class="sr">Original price </span>' + inr(m) + '</s> <span class="off">' + Math.round((1 - p / m) * 100) + '% off</span>' : '') }
  function avail(id, color, size) { var p = BY[id]; if (!p) return 0; if (p.v.length) { var n = 0; p.v.forEach(function (v) { if (v[0] === (color || '') && v[1] === (size || '')) n = v[2] }); return n } return p.st }
  /* Gets today's price and stock, because a cached page can be a little behind. Resolves true when something changed. */
  function fresh(ids) {
    ids = ids.filter(function (x, i) { return BY[x] && ids.indexOf(x) === i }); if (!ids.length) return Promise.resolve(false);
    return net('/api/products/live?ids=' + ids.map(encodeURIComponent).join(','), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json() }).then(function (j) {
      var got = {}, diff = false;
      j.items.forEach(function (x) { var p = BY[x.id]; got[x.id] = 1; if (JSON.stringify([p.p, p.m, p.sp, p.st, p.v]) !== JSON.stringify([x.p, x.m, x.sp, x.st, x.v])) { p.p = x.p; p.m = x.m; p.sp = x.sp; p.st = x.st; p.v = x.v; diff = true } });
      ids.forEach(function (i) { if (!got[i]) { BY[i].st = 0; BY[i].v = []; diff = true } });
      return diff;
    }).catch(function () { return false });
  }
  var noteT; function note(m) { var e = $('stock-note'); if (!e) { e = document.createElement('div'); e.id = 'stock-note'; e.setAttribute('role', 'status'); body.appendChild(e) } setTimeout(function () { e.textContent = m; e.classList.add('show') }, 20); clearTimeout(noteT); noteT = setTimeout(function () { e.classList.remove('show') }, 4200) }

  /* ---------- panels: menu, search, bag, wishlist ---------- */
  var panels = { menu: $('drawer'), search: $('search-panel'), cart: $('cart-drawer'), wish: $('wish-drawer') }, burger = $('burger'), current = null, lastFocus = null;
  function setPanel(name) {
    if (name === current) name = null; if (name && !current) lastFocus = document.activeElement;
    current = name;
    Object.keys(panels).forEach(function (k) { var on = k === name; body.classList.toggle('panel-' + k, on); panels[k].setAttribute('aria-hidden', !on); panels[k].inert = !on });
    burger.setAttribute('aria-expanded', name === 'menu'); burger.setAttribute('aria-label', name === 'menu' ? 'Close menu' : 'Open menu');
    if (name === 'search') { renderSearch($('sp-input').value); setTimeout(function () { $('sp-input').focus() }, 60) }
    else if (name && name !== 'menu') setTimeout(function () { var b = panels[name].querySelector('.cd-close'); if (b) b.focus({ preventScroll: true }) }, 60);
    if (!name && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  burger.addEventListener('click', function () { setPanel('menu') });
  [['open-search', 'search'], ['open-cart', 'cart'], ['open-wish', 'wish']].forEach(function (x) { $(x[0]).addEventListener('click', function () { setPanel(x[1]) }) });
  ['close-search', 'close-cart', 'close-wish', 'overlay'].forEach(function (id) { $(id).addEventListener('click', function () { setPanel(null) }) });
  document.addEventListener('keydown', function (e) {
    if (!current) return;
    if (e.key === 'Escape') return setPanel(null);
    if (e.key !== 'Tab') return;
    var f = (current === 'menu' ? [burger] : []).concat(all('a[href],button:not([disabled]),input,select,textarea', panels[current])).filter(function (x) { return x.offsetParent !== null }), i = f.indexOf(document.activeElement);
    if (!f.length) return; if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus() } else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus() }
  });
  document.addEventListener('click', function (e) { if (current && e.target.closest('#drawer a,[data-close]')) setPanel(null) });
  window.addEventListener('resize', function () { if (current === 'menu' && window.innerWidth > 900) setPanel(null) });

  /* ---------- search: every word may match, in any order, with other names and small typing mistakes ---------- */
  var SAME = [['red', 'maroon', 'wine', 'burgundy', 'crimson', 'scarlet'], ['pink', 'magenta', 'rani', 'fuchsia', 'rose'], ['purple', 'plum', 'violet', 'lavender', 'lilac'], ['green', 'olive', 'sage', 'mint', 'emerald'], ['blue', 'navy', 'indigo', 'sky', 'teal'], ['yellow', 'mustard', 'gold', 'haldi'], ['orange', 'rust'], ['white', 'ivory', 'cream', 'offwhite'], ['saree', 'sari', 'saris', 'sarees', 'sarees'], ['kurta', 'kurti', 'kurtas', 'kurtis'], ['coord', 'coords', 'set', 'sets', 'coordset'], ['banarasi', 'banarsi', 'benarasi'], ['trouser', 'trousers', 'pant', 'pants', 'palazzo'], ['festive', 'festival', 'wedding', 'party', 'silk', 'zari']];
  var WIDE = ['red', 'pink', 'purple', 'green', 'blue', 'yellow', 'orange', 'white', 'saree', 'sari', 'saris', 'sarees', 'kurta', 'kurti', 'kurtas', 'kurtis', 'coord', 'coords', 'coordset', 'banarasi', 'banarsi', 'benarasi', 'festive', 'festival', 'wedding', 'party', 'trouser', 'trousers', 'pant', 'pants'];
  var SKIP = { for: 1, a: 1, the: 1, and: 1, with: 1, in: 1, of: 1, women: 1, womens: 1, ladies: 1, wear: 1 };
  var words = function (s) { return String(s).toLowerCase().replace(/co-?\s?ords?/g, 'coord').replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim().split(' ').filter(Boolean) };
  function near(a, b) { /* true when a and b differ by one small mistake (two for long words) */
    var max = a.length > 7 ? 2 : a.length > 3 ? 1 : 0; if (!max || Math.abs(a.length - b.length) > max || a[0] !== b[0]) return false;
    var prev = [], i, j; for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) { var row = [i]; for (j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = row }
    if (prev[b.length] <= max) return true;
    for (i = 0; i < a.length - 1; i++) if (a.slice(0, i) + a[i + 1] + a[i] + a.slice(i + 2) === b) return true; /* two letters swapped: purpel */
    return false;
  }
  function find(q) {
    var ws = words(q).filter(function (w) { return !SKIP[w] }); if (!ws.length) return PRODUCTS.slice();
    return PRODUCTS.map(function (p, i) {
      var name = p._n = p._n || words(p.n), rest = p._r = p._r || words(p.c + ' ' + p.cs.join(' ') + ' ' + p.k), score = 0;
      for (var k = 0; k < ws.length; k++) {
        var w = ws[k], hit = 0, has = function (list, t, pts) { if (hit < pts && list.some(function (x) { return x === t || (t.length > 2 && x.indexOf(t) === 0) })) hit = pts };
        has(name, w, 10); has(rest, w, 6);
        if (WIDE.indexOf(w) > -1) SAME.forEach(function (g) { if (g.indexOf(w) > -1) g.forEach(function (t) { has(name, t, 5); has(rest, t, 3) }) });
        if (!hit && name.concat(rest).some(function (x) { return near(w, x) })) hit = 2;
        if (!hit) return null; score += hit;
      }
      return { p: p, s: score, i: i };
    }).filter(Boolean).sort(function (a, b) { return b.s - a.s || a.i - b.i }).map(function (x) { return x.p });
  }
  var missT; function missed(q) { clearTimeout(missT); missT = setTimeout(function () { net('/api/search-miss', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ term: q }) }).catch(function () { }) }, 1800) }
  var list = $('sp-list'), label = $('sp-label'), input = $('sp-input');
  function renderSearch(q) {
    q = (q || '').trim(); clearTimeout(missT);
    var res = q ? find(q) : PRODUCTS.slice(0, 4), none = q && !res.length; if (none) { missed(q); res = PRODUCTS.slice(0, 4) }
    label.textContent = !q ? 'Popular right now' : none ? 'Nothing matched "' + q + '". You may like these' : res.length + ' result' + (res.length > 1 ? 's' : '');
    list.innerHTML = res.slice(0, 8).map(function (p) { return '<a class="sp-item" href="/product/' + esc(p.id) + '"><img src="' + esc(p.t) + '" width="52" height="64" alt=""><span><strong>' + esc(p.n) + '</strong><small>' + esc(p.c) + ' \u00B7 ' + inr(p.p) + '</small></span>' + ARROW + '</a>' }).join('') + (q && !none && res.length > 8 ? '<a class="sp-item" href="/shop?q=' + encodeURIComponent(q) + '"><span><strong>See all ' + res.length + ' results</strong></span>' + ARROW + '</a>' : '');
  }
  input.addEventListener('input', function () { renderSearch(input.value) });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && input.value.trim()) location.href = '/shop?q=' + encodeURIComponent(input.value.trim()) });
  all('.sp-chips button').forEach(function (b) { b.addEventListener('click', function () { input.value = b.dataset.q; renderSearch(b.dataset.q); input.focus() }) });

  /* ---------- wishlist ---------- */
  function syncHearts() {
    all('[data-wish]').forEach(function (b) {
      var on = wish.indexOf(b.dataset.wish) > -1, p = BY[b.dataset.wish], t = b.querySelector('.wl-text'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      if (t) t.textContent = on ? 'Saved to wishlist' : 'Add to wishlist'; else b.setAttribute('aria-label', (on ? 'Remove ' : 'Add ') + (p ? p.n : 'this') + (on ? ' from wishlist' : ' to wishlist'));
    });
    var c = $('wish-count'); c.textContent = wish.length; c.hidden = !wish.length;
  }
  function toggleWish(id) { var i = wish.indexOf(id); if (i > -1) wish.splice(i, 1); else wish.push(id); changed(); syncHearts(); renderWish() }
  function empty(icon, h, p) { return '<div class="cd-empty"><i>' + icon + '</i><h3>' + h + '</h3><p>' + p + '</p><a class="btn" href="/shop">Explore the collection ' + ARROW + '</a></div>' }
  function renderWish() {
    $('wd-body').innerHTML = !wish.length ? empty(HEART, 'Your wishlist is empty', 'Tap the heart on any piece you love and it will wait for you here.') : wish.map(function (id) {
      var p = BY[id]; if (!p) return ''; var u = '/product/' + esc(p.id);
      return '<div class="cd-item"><a href="' + u + '" tabindex="-1" aria-hidden="true"><img src="' + esc(p.t) + '" alt=""></a><div class="cd-info"><a href="' + u + '"><strong>' + esc(p.n) + '</strong></a><small>' + esc(p.c) + '</small><div class="cd-row"><span class="cd-price">' + inr(p.p) + (p.m > p.p ? ' <s class="mrp">' + inr(p.m) + '</s>' : '') + '</span></div><div class="wd-actions"><a class="link-s" href="' + u + '">' + (p.col.length || p.sz.length ? 'Choose options' : 'View product') + '</a><button class="cd-remove" type="button" data-wrm="' + esc(id) + '" aria-label="Remove ' + esc(p.n) + '">Remove</button></div></div></div>';
    }).join('');
  }
  $('wd-body').addEventListener('click', function (e) { var b = e.target.closest('[data-wrm]'); if (b) toggleWish(b.dataset.wrm) });
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-wish]'); if (!b) return; e.preventDefault(); toggleWish(b.dataset.wish); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop') });

  /* ---------- bag ---------- */
  function key(it) { return it.id + '|' + (it.color || '') + '|' + (it.size || '') }
  /* Pieces that left the shop, or whose colour or size no longer exists, are taken out and the customer is told. */
  function tidy(quiet) {
    if (!PRODUCTS.length) return; var n = cart.length;
    cart = cart.filter(function (x) { var p = x && BY[x.id]; return p && x.qty > 0 && (p.col.length ? p.col.some(function (c) { return c.n === x.color }) : true) && (p.sz.length ? p.sz.indexOf(x.size) > -1 : true) });
    var w = wish.length; wish = wish.filter(function (id) { return BY[id] });
    if (n !== cart.length) { if (!quiet) { changed(); note((n - cart.length === 1 ? 'A piece' : n - cart.length + ' pieces') + ' in your bag is no longer available and was removed.') } } else if (w !== wish.length && !quiet) changed();
  }
  function addToBag(id, color, size, qty) {
    var it = { id: id, color: color || '', size: size || '', qty: qty }, f = cart.filter(function (x) { return key(x) === key(it) })[0], max = Math.min(10, avail(id, color, size)), have = f ? f.qty : 0, add = Math.min(qty, max - have);
    if (add < 1) { note(max < 1 ? 'Sorry, this piece is sold out.' : 'Your bag already has all ' + max + ' available.'); return false }
    if (add < qty) note('Only ' + max + ' available. Added ' + add + ' to your bag.');
    if (f) f.qty = have + add; else { it.qty = add; cart.push(it) } changed(); renderBag(); return true;
  }
  function renderBag() {
    var count = cart.reduce(function (a, b) { return a + b.qty }, 0), sub = cart.reduce(function (a, b) { return a + px(BY[b.id], b.size).p * b.qty }, 0), cc = $('cart-count');
    cc.textContent = count; cc.hidden = !count; $('open-cart').setAttribute('aria-label', 'Open bag, ' + count + (count === 1 ? ' item' : ' items')); $('cd-sub').textContent = inr(sub); $('cd-foot').hidden = !count;
    $('cd-body').innerHTML = !count ? empty(BAG, 'Your bag is feeling light', 'Discover pieces made for everyday and every occasion.') : cart.map(function (it, k) {
      var p = BY[it.id]; if (!p) return ''; var u = '/product/' + esc(p.id), left = avail(it.id, it.color, it.size);
      return '<div class="cd-item"><a href="' + u + '" tabindex="-1" aria-hidden="true"><img src="' + esc(p.t) + '" alt=""></a><div class="cd-info"><a href="' + u + '"><strong>' + esc(p.n) + '</strong></a><small>' + esc(opts(it)) + '</small>' + (left < it.qty ? '<small class="warn">' + (left < 1 ? 'Sold out' : 'Only ' + left + ' left') + '</small>' : '') +
        '<div class="cd-row"><div class="qty"><button type="button" data-k="' + k + '" data-d="-1" aria-label="One less ' + esc(p.n) + '">&minus;</button><span>' + it.qty + '</span><button type="button" data-k="' + k + '" data-d="1" aria-label="One more ' + esc(p.n) + '">+</button></div><span class="cd-price">' + inr(px(p, it.size).p * it.qty) + '</span></div><button class="cd-remove" type="button" data-k="' + k + '" data-d="0" aria-label="Remove ' + esc(p.n) + '">Remove</button></div></div>';
    }).join('');
  }
  $('cd-body').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-k]'); if (!b) return; var k = +b.dataset.k, d = +b.dataset.d, it = cart[k], mx = Math.min(10, avail(it.id, it.color, it.size));
    if (!d) cart.splice(k, 1); else { if (d > 0 && it.qty >= mx) note(mx < 1 ? 'Sorry, this piece is sold out.' : 'Only ' + mx + ' available in this colour and size.'); it.qty = d > 0 ? Math.min(Math.max(mx, 1), it.qty + 1) : it.qty - 1; if (it.qty < 1) cart.splice(k, 1) }
    changed(); renderBag(); var again = $('cd-body').querySelector('button[data-k="' + k + '"][data-d="' + d + '"]') || $('close-cart'); again.focus();
  });
  window.addEventListener('storage', function (e) { if (e.key !== 'oorvani_cart' && e.key !== 'oorvani_wish') return; cart = load('oorvani_cart', []); wish = load('oorvani_wish', []); renderBag(); renderWish(); syncHearts() });
  tidy(); renderBag(); renderWish(); syncHearts();
  /* A free server forgets its saved pages when it restarts and shows the ones from the last deploy. When this page is not brand new, the prices on its cards are checked. */
  function refreshCards() { var ids = all('.product [data-wish]').map(function (b) { return b.dataset.wish }).slice(0, 60); return fresh(ids).then(function (d) { if (d) all('.product').forEach(function (c) { var b = c.querySelector('[data-wish]'), p = b && BY[b.dataset.wish], e = c.querySelector('.price'); if (p && e) e.innerHTML = priceHtml(p.p, p.m) }) }) }
  if (CFG.t && Date.now() - CFG.t > 90000) refreshCards().then(renderBag);
  if (cart.length && !$('checkout')) fresh(cart.map(function (x) { return x.id })).then(function (d) { if (d) renderBag() });

  /* The second photo of a card shows when a mouse points at it. On a computer it is fetched quietly once the card is on the screen, so it appears at once; on a phone it is never fetched. */
  function second(t) { var im = t && t.querySelector('img[data-src]'); if (!im) return; im.onload = function () { im.classList.add('ready') }; im.src = im.dataset.src; im.removeAttribute('data-src') }
  document.addEventListener('pointerover', function (e) { if (e.pointerType === 'mouse' && e.target.closest) second(e.target.closest('.thumb,.card')) });
  var mouse = matchMedia('(any-hover:hover) and (any-pointer:fine)').matches && !(navigator.connection || {}).saveData, sight = mouse && 'IntersectionObserver' in window ? new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { sight.unobserve(x.target); second(x.target) } }) }) : null;
  function watch() { if (sight) all('.thumb,.card').forEach(function (t) { if (t.querySelector('img[data-src]')) sight.observe(t) }) }
  watch();
  if (document.readyState === 'complete') setTimeout(watch, 600); else window.addEventListener('load', function () { setTimeout(watch, 600) });
  function card(p) {
    var u = '/product/' + esc(p.id), b = p.cs.indexOf('sale') > -1 ? '<span class="badge b-sale">Sale</span>' : p.cs.indexOf('new-arrivals') > -1 ? '<span class="badge b-new">New</span>' : '';
    return '<article class="product"><div class="thumb-wrap"><a class="thumb" href="' + u + '">' + b + '<img class="img-main" src="' + esc(p.i) + '" alt="' + esc(p.n) + '" loading="lazy" decoding="async">' + (p.i2 ? '<img class="img-alt" data-src="' + esc(p.i2) + '" alt="" aria-hidden="true">' : '') + '</a><button class="wish" type="button" data-wish="' + esc(p.id) + '" aria-pressed="false" aria-label="Add to wishlist">' + HEART + '</button></div><h3 title="' + esc(p.n) + '"><a href="' + u + '">' + esc(p.n) + '</a></h3><p class="price">' + priceHtml(p.p, p.m) + '</p></article>';
  }

  /* Rows that slide sideways start at the current item. */
  all('.slide').forEach(function (n) { var a = n.querySelector('.on'); if (a) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2 });

  /* ---------- pop-up windows ---------- */
  all('dialog.dlg').forEach(function (d) { d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-dlg-close]')) d.close() }) });
  function popup(html) { var d = document.createElement('dialog'); d.className = 'dlg'; d.innerHTML = html; body.appendChild(d); d.addEventListener('close', function () { d.remove() }); d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-dlg-close]')) d.close() }); d.showModal(); return d }
  var sg = $('open-sizes'); if (sg) { sg.addEventListener('click', function () { $('size-dlg').showModal() }); all('#size-dlg [data-u]').forEach(function (b) { b.addEventListener('click', function () { all('#size-dlg [data-u]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on) }); all('#size-dlg table').forEach(function (t) { t.hidden = t.dataset.unit !== b.dataset.u }) }) }) }

  /* ---------- product page ---------- */
  var pdp = $('pdp'), P = pdp && BY[pdp.dataset.id];
  if (P) {
    var sel = { color: '', size: '' }, qty = 1, msg = $('pdp-msg'), stockEl = $('pdp-stock');
    var needs = function () { return P.col.length && !sel.color ? 'colour' : P.sz.length && !sel.size ? 'size' : '' };
    var sum = function (c, z) { var n = 0; P.v.forEach(function (v) { if ((c == null || v[0] === c) && (z == null || v[1] === z)) n += v[2] }); return n };
    var stockNow = function () { return avail(P.id, sel.color, sel.size) };
    var say = function (t, bad) { msg.textContent = t; msg.className = 'pdp-msg' + (bad ? ' err' : '') };
    var pick = function (kind, val) {
      sel[kind] = val; var attr = kind === 'color' ? 'color' : 'size'; $('sel-' + kind).textContent = val || 'Select';
      all('[data-' + attr + ']').forEach(function (x) { var on = x.dataset[attr] === val; x.classList.toggle('on', on); x.setAttribute('aria-checked', on) });
    };
    var refresh = function () {
      var q = px(P, sel.size), gone = P.v.length ? sum(null, null) < 1 : P.st < 1; $('pdp-price').innerHTML = priceHtml(q.p, q.m);
      if (P.v.length) [['size', 'color'], ['color', 'size']].forEach(function (k) { all('[data-' + k[0] + ']').forEach(function (b) {
        var v = b.dataset[k[0]], no = (k[0] === 'size' ? sum(sel.color || null, v) : sum(v, sel.size || null)) < 1; b.classList.toggle('sold', no);
        b.setAttribute('aria-label', v + (no ? ', sold out' + (sel[k[1]] ? ' in ' + sel[k[1]] : '') : '')) }) });
      var n = needs() ? null : stockNow(), out = gone || (n !== null && n < 1);
      ['add-bag', 'buy-now'].forEach(function (id) { var e = $(id); if (e) { e.disabled = out; if (id !== 'buy-now') e.textContent = out ? 'Sold out' : 'Add to bag' } });
      stockEl.textContent = gone ? 'This piece is sold out.' : n === null ? '' : n < 1 ? 'Sold out in this colour and size.' : n <= 5 ? 'Only ' + n + ' left.' : '';
      if ($('alert-form')) $('alert-form').hidden = !out;
      if (n !== null && qty > Math.max(1, n)) { qty = Math.max(1, Math.min(10, n)); $('pdp-qty').textContent = qty }
    };
    /* photos: swipe, arrows, small photos and dots stay in step */
    /* photos: swipe, arrows, small photos and dots stay in step. With no colour picked only the general photos show; picking a colour shows that colour's photos. */
    var track = $('g-track'), slides = [].slice.call(track.children), vis = slides.slice(), cur = 0, prevB = document.querySelector('.g-arrow.prev'), nextB = document.querySelector('.g-arrow.next'), at = function (el) { return slides.indexOf(el) };
    var go = function (i, smooth) { i = Math.max(0, Math.min(vis.length - 1, i)); track.scrollTo({ left: i * track.clientWidth, behavior: smooth === false ? 'auto' : 'smooth' }) };
    var mark = function (i) { cur = i; var k = at(vis[i]); all('[data-thumb],[data-dot]').forEach(function (x) { x.classList.toggle('on', +(x.dataset.thumb || x.dataset.dot) === k) }); prevB.disabled = i <= 0; nextB.disabled = i >= vis.length - 1 };
    var raf; track.addEventListener('scroll', function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { mark(Math.round(track.scrollLeft / track.clientWidth)) }) }, { passive: true });
    all('[data-thumb],[data-dot]').forEach(function (t) { t.addEventListener('click', function (e) { e.stopPropagation(); go(vis.indexOf(slides[+(t.dataset.thumb || t.dataset.dot)])) }) });
    prevB.addEventListener('click', function (e) { e.stopPropagation(); go(cur - 1) }); nextB.addEventListener('click', function (e) { e.stopPropagation(); go(cur + 1) });
    window.addEventListener('resize', function () { go(cur, false) }); mark(0);
    var own = slides.some(function (s) { return s.dataset.colour });
    function forColour(c) {
      if (!own) return; var general = slides.filter(function (s) { return !s.dataset.colour }), mine = slides.filter(function (s) { return c && s.dataset.colour === c });
      /* a product with only one colour has it picked already, so its general photos stay too */
      vis = mine.length ? (P.col.length === 1 ? general.concat(mine) : mine) : general; if (!vis.length) vis = slides.slice();
      slides.forEach(function (s, k) { var on = vis.indexOf(s) > -1; s.hidden = !on; all('[data-thumb="' + k + '"],[data-dot="' + k + '"]').forEach(function (x) { x.hidden = !on }) });
      vis.forEach(function (s) { track.appendChild(s) });
      vis.forEach(function (s) { var k = at(s); all('[data-thumb="' + k + '"]').forEach(function (x) { x.parentNode.appendChild(x) }); all('[data-dot="' + k + '"]').forEach(function (x) { x.parentNode.appendChild(x) }) });
      track.scrollTo({ left: 0, behavior: 'auto' }); mark(0);
      prevB.hidden = nextB.hidden = vis.length < 2; var dotBox = document.querySelector('.g-dots'); if (dotBox) dotBox.hidden = vis.length < 2;
    }
    all('[data-color]').forEach(function (b) { b.addEventListener('click', function () { pick('color', b.dataset.color); say(''); refresh(); forColour(sel.color) }) });
    all('[data-size]').forEach(function (b) { b.addEventListener('click', function () { pick('size', b.dataset.size); say(''); refresh() }) });
    /* arrow keys move inside a group of options, as screen reader users expect */
    all('[role=radiogroup]').forEach(function (g) { g.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; var r = all('[role=radio]', g), i = r.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); var n = r[(i + d + r.length) % r.length]; n.focus(); n.click() }) });
    all('[data-q]').forEach(function (b) { b.addEventListener('click', function () { qty = Math.max(1, Math.min(10, needs() ? 10 : Math.max(1, stockNow()), qty + (+b.dataset.q))); $('pdp-qty').textContent = qty }) });
    var add = function (buy) {
      var n = needs(); if (n) { say('Please choose a ' + n + '.', true); (document.querySelector(n === 'size' ? '.sizes' : '.swatches') || msg).scrollIntoView({ block: 'center', behavior: 'smooth' }); return }
      var left = stockNow(), inb = 0; cart.forEach(function (x) { if (key(x) === key({ id: P.id, color: sel.color, size: sel.size })) inb = x.qty });
      if (left < 1) return say('That colour and size is sold out.', true);
      if (buy) { if (left < qty) return say('Only ' + left + ' left in that colour and size.', true); try { sessionStorage.setItem('oorvani_buynow', JSON.stringify({ id: P.id, color: sel.color, size: sel.size, qty: qty })) } catch (e) { } location.href = '/checkout?buy=1'; return }
      if (left - inb < qty) return say(left - inb < 1 ? 'You already have all ' + left + ' available in your bag.' : 'You have ' + inb + ' in your bag. Only ' + (left - inb) + ' more available.', true);
      say(''); if (addToBag(P.id, sel.color, sel.size, qty)) setPanel('cart');
    };
    $('add-bag').addEventListener('click', function () { add(false) }); $('buy-now').addEventListener('click', function () { add(true) });
    var af = $('alert-form'); if (af) af.addEventListener('submit', function (e) { e.preventDefault(); var m = $('alert-msg'), b = af.querySelector('button'); b.disabled = true; api('/api/stock-alerts', 'POST', { slug: P.id, color: sel.color, size: sel.size, email: $('alert-email').value }).then(function () { m.textContent = 'Done. We will email you once when it is back.'; $('alert-email').value = '' }).catch(function (x) { m.textContent = x.message }).then(function () { b.disabled = false }) });
    /* zoom: follow the mouse on a computer, tap to open the large photo */
    var gm = $('g-main'), lb = document.createElement('dialog'), idx = 0; lb.className = 'lightbox'; lb.setAttribute('aria-label', 'Large photo');
    lb.innerHTML = '<button type="button" class="lb-close" aria-label="Close">&times;</button><button type="button" class="lb-nav lb-prev" aria-label="Previous photo">&#8249;</button><button type="button" class="lb-nav lb-next" aria-label="Next photo">&#8250;</button><div class="lb-stage"><img alt=""></div><p class="lb-hint">Tap the photo to zoom. Scroll or drag to move around.</p>'; body.appendChild(lb);
    var lbi = lb.querySelector('img'), stage = lb.querySelector('.lb-stage'), lp = lb.querySelector('.lb-prev'), ln = lb.querySelector('.lb-next');
    gm.addEventListener('mousemove', function (e) { if (!matchMedia('(hover:hover)').matches) return; var im = vis[cur].firstElementChild, r = gm.getBoundingClientRect(); im.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%' });
    var show = function (i) { idx = Math.max(0, Math.min(vis.length - 1, i)); var im = vis[idx].firstElementChild; lbi.src = im.dataset.full || im.currentSrc || im.src; lbi.alt = im.alt; stage.scrollTo(0, 0); lp.disabled = !idx; ln.disabled = idx === vis.length - 1; go(idx, false) };
    lp.addEventListener('click', function () { show(idx - 1) }); ln.addEventListener('click', function () { show(idx + 1) });
    lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(idx - 1); if (e.key === 'ArrowRight') show(idx + 1) });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target === stage || e.target.closest('.lb-close')) lb.close() });
    var openLb = function () { show(cur); lb.classList.remove('z'); lb.showModal() };
    gm.addEventListener('click', function (e) { if (!e.target.closest('.g-arrow,.g-dots')) openLb() });
    lbi.addEventListener('click', function (e) { if (lb.classList.toggle('z')) { var r = lbi.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; requestAnimationFrame(function () { stage.scrollLeft = fx * stage.scrollWidth - stage.clientWidth / 2; stage.scrollTop = fy * stage.scrollHeight - stage.clientHeight / 2 }) } });
    if (P.col.length === 1) pick('color', P.col[0].n); forColour(sel.color); if (P.sz.length === 1) pick('size', P.sz[0]);
    refresh(); fresh([P.id]).then(function (d) { if (d) { refresh(); renderBag() } });
    if (F.recentlyViewed) { var rec = load('oorvani_recent', []).filter(function (x) { return x !== P.id && BY[x] }); if (rec.length && $('recent')) { $('recent-list').innerHTML = rec.slice(0, 4).map(function (x) { return card(BY[x]) }).join(''); $('recent').hidden = false; syncHearts() } save('oorvani_recent', [P.id].concat(rec).slice(0, 8)) }
    track_('view_item', [{ id: P.id, qty: 1 }]);
  }

  /* ---------- checkout. ?buy=1 orders only the "Buy now" piece and leaves the bag alone ---------- */
  var co = $('checkout');
  if (co) (function () {
    var buy = /[?&]buy=1/.test(location.search), bn = null; try { bn = buy && JSON.parse(sessionStorage.getItem('oorvani_buynow')) } catch (e) { }
    if (bn && !BY[bn.id]) bn = null;
    var form = $('co-form'), el = form.elements, err = $('co-err'), lines = [], T = { total: 0 }, code = '', disc = 0, addresses = [], user = null, busy = false;
    var idem = function () { return (window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'k' + Date.now() + Math.random()).slice(0, 60) }, orderKey = idem();
    var pay = function () { return el.pay.value === 'cod' ? 'cod' : 'online' }, chosen = function () { return lines.filter(function (l) { return l.on && !l.out }) };
    var bagItems = function (a) { return a.map(function (l) { return { id: l.id, color: l.color, size: l.size, qty: l.qty } }) };
    function takeLines() {
      var off = {}; lines.forEach(function (l) { if (!l.on) off[key(l)] = 1 }); var trimmed = false;
      lines = (bn ? [bn] : cart).map(function (x) { var m = Math.min(10, avail(x.id, x.color, x.size)), l = { id: x.id, color: x.color || '', size: x.size || '', qty: Math.min(x.qty, Math.max(m, 1)), on: !off[key(x)], out: m < 1 }; if (m >= 1 && l.qty < x.qty) trimmed = true; return l });
      co.classList.toggle('is-empty', !lines.length); co.classList.remove('is-pending'); render(); if (trimmed) err.textContent = 'Some quantities were reduced to what is in stock.';
    }
    function render() {
      $('co-items').innerHTML = lines.map(function (it, k) { var p = BY[it.id], u = '/product/' + esc(p.id); return '<div class="sum-item' + (it.on && !it.out ? '' : ' off') + '"><label class="sum-check"><input type="checkbox" data-sel="' + k + '"' + (it.on && !it.out ? ' checked' : '') + (it.out ? ' disabled' : '') + ' aria-label="Order ' + esc(p.n) + ' now"></label><a class="sum-img" href="' + u + '" tabindex="-1" aria-hidden="true"><img src="' + esc(p.t) + '" alt=""><b>' + it.qty + '</b></a><div><a href="' + u + '"><strong>' + esc(p.n) + '</strong></a><small>' + esc(opts(it)) + ' \u00B7 Qty ' + it.qty + '</small></div><span>' + (it.out ? '<em class="warn">Sold out</em>' : inr(px(p, it.size).p * it.qty)) + '</span></div>' }).join(''); calc();
    }
    function calc() {
      var c = chosen(), sub = c.reduce(function (a, l) { return a + px(BY[l.id], l.size).p * l.qty }, 0), d = CFG.delivery || {}, pm = CFG.pay || {}, net = sub - disc, ship = !d.shippingFee || !sub || (d.freeShippingMin && net >= d.freeShippingMin) ? 0 : d.shippingFee, fee = pay() === 'cod' && sub ? pm.codFee || 0 : 0;
      T = { sub: sub, total: Math.max(0, net) + ship + fee }; $('co-sub').textContent = inr(sub); $('co-ship').textContent = ship ? inr(ship) : 'Free'; $('co-ship').className = ship ? '' : 'free'; $('co-codfee-row').hidden = !fee; $('co-codfee').textContent = inr(fee); $('co-disc-row').hidden = !disc; $('co-disc').textContent = '\u2212' + inr(disc); $('co-total').textContent = inr(T.total);
      $('co-count').textContent = lines.length > 1 ? c.length + ' of ' + lines.length + ' selected. Unticked pieces stay in your bag.' : 'You can order now or keep shopping.';
      var limit = pm.codLimit, over = limit && T.total > limit, cod = all('input[name=pay][value=cod]')[0]; if (cod) { cod.disabled = !!over; var n = document.querySelector('.pay-note[data-for=cod]'); n.textContent = over ? 'Available for orders up to ' + inr(limit) + '.' : 'Pay in cash when your order arrives.' + (pm.codFee ? ' A fee of ' + inr(pm.codFee) + ' is added.' : ''); if (over) { n.hidden = false; if (cod.checked) { all('input[name=pay][value=upi]')[0].checked = true; payUi() } } }
      form.querySelector('[type=submit]').disabled = busy || !c.length;
    }
    $('co-items').addEventListener('change', function (e) { var c = e.target.closest('[data-sel]'); if (!c) return; lines[+c.dataset.sel].on = c.checked; c.closest('.sum-item').classList.toggle('off', !c.checked); if (code) applyCode(true); else calc() });
    document.addEventListener('oorvani:bag', function () { if (!busy) takeLines() });
    takeLines(); fresh(lines.map(function (l) { return l.id })).then(function (d) { if (d && !busy) { takeLines(); renderBag() } }); track_('begin_checkout', chosen());

    /* sign-in, saved addresses */
    var gate = document.createElement('div'); gate.className = 'co-gate'; gate.innerHTML = '<div><strong>Sign in to place your order</strong><div>Your bag is saved. Sign in or create an account to continue.</div></div><button class="btn sm" type="button">Sign in</button>'; gate.hidden = !CFG.clerkKey || !!load('oorvani_uid', null); form.insertBefore(gate, form.firstChild); gate.querySelector('button').onclick = function () { signIn() };
    withUser(function (c) { user = c.user; gate.hidden = true; if (!el.name.value && user.fullName) el.name.value = user.fullName; if (!el.email.value && user.primaryEmailAddress) el.email.value = user.primaryEmailAddress.emailAddress; if (F.coupons) $('coupon').hidden = false; api('/api/me').then(function (m) { addresses = m.addresses; listAddr() }).catch(function () { }) }, function () { gate.hidden = !CFG.clerkKey });
    function fill(a) { ['name', 'phone', 'email', 'line1', 'line2', 'city', 'state', 'pin'].forEach(function (k) { if (a[k] !== undefined) el[k].value = a[k] }); el.type.value = a.type || 'Home'; all('.field-err', form).forEach(function (x) { x.remove() }); all('[aria-invalid]', form).forEach(function (x) { x.removeAttribute('aria-invalid') }) }
    function listAddr() {
      var box = $('addr-list'); box.hidden = !addresses.length; if (!addresses.length) return;
      box.innerHTML = addresses.map(function (a, i) { return '<label class="addr"><input type="radio" name="addr" value="' + i + '"' + (i ? '' : ' checked') + '><span><b>' + esc(a.name) + '</b> (' + esc(a.type) + ')<br>' + esc([a.line1, a.line2, a.city, a.state, a.pin].filter(Boolean).join(', ')) + '</span></label>' }).join('') + '<label class="addr"><input type="radio" name="addr" value="new"><span><b>Use a new address</b></span></label>'; fill(addresses[0]);
      box.onchange = function (e) { fill(e.target.value === 'new' ? { name: user.fullName || '', phone: '', line1: '', line2: '', city: '', state: '', pin: '' } : addresses[+e.target.value]); if (e.target.value === 'new') el.line1.focus() };
    }
    /* PIN code fills city and state */
    var lastPin = ''; el.pin.addEventListener('input', function () { var v = el.pin.value.replace(/\D/g, ''); el.pin.value = v; if (v.length !== 6 || v === lastPin) return; lastPin = v; net('/api/pincode/' + v).then(function (r) { return r.ok ? r.json() : {} }).then(function (j) { if (el.pin.value !== v) return; if (j.state) { var area = [].map.call(el.state.options, function (o) { return o.value }).filter(Boolean); if (area.indexOf(j.state) < 0) { shout('pin', 'Sorry, we deliver only in ' + area.join(', ') + ' for now. This PIN code is in ' + j.state + '.'); return } el.state.value = j.state; check('state') } if (j.city) { el.city.value = j.city; check('city') } }).catch(function () { }) });
    el.phone.addEventListener('input', function () { el.phone.value = el.phone.value.replace(/^\+?91(?=\d{10})/, '').replace(/\D/g, '') });
    /* errors sit next to their field */
    var RULE = { name: [/\S{2,}/, 'Enter your full name.'], phone: [/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number.'], email: [/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Enter a valid email address.'], line1: [/\S{2,}/, 'Enter your house number and street.'], pin: [/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code.'], city: [/\S{2,}/, 'Enter your city.'], state: [/\S/, 'Choose your state.'] };
    function shout(k, msg) { var f = el[k], e = $('err-' + k); if (!e) { e = document.createElement('span'); e.id = 'err-' + k; e.className = 'field-err'; f.parentNode.appendChild(e) } e.textContent = msg; f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', e.id) }
    function check(k) { var f = el[k], ok = RULE[k][0].test(f.value.trim()), e = $('err-' + k); if (ok) { if (e) e.remove(); f.removeAttribute('aria-invalid'); f.removeAttribute('aria-describedby') } else { if (!e) { e = document.createElement('span'); e.id = 'err-' + k; e.className = 'field-err'; f.parentNode.appendChild(e) } e.textContent = RULE[k][1]; f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', 'err-' + k) } return ok }
    Object.keys(RULE).forEach(function (k) { el[k].addEventListener('blur', function () { if (el[k].value) check(k) }); el[k].addEventListener('input', function () { if ($('err-' + k)) check(k) }) });
    function payUi() { all('.pay-opt').forEach(function (o) { var r = o.querySelector('input'); o.classList.toggle('on', r.checked); o.querySelector('.pay-note').hidden = !r.checked && !r.disabled }) }
    all('input[name=pay]').forEach(function (r) { r.addEventListener('change', function () { payUi(); if (code) applyCode(true); else calc() }) });
    /* coupon: the backend decides what it is worth */
    function applyCode(quiet) {
      var m = $('co-code-msg'); code = $('co-code').value.trim(); if (!code || !chosen().length) { code = ''; disc = 0; m.textContent = ''; return calc() }
      api('/api/orders/quote', 'POST', { items: bagItems(chosen()), pay: pay(), coupon: code }).then(function (q) { disc = q.discount; m.className = 'ok'; m.textContent = q.coupon + ' applied. You save ' + inr(q.discount) + '.'; calc() }).catch(function (e) { disc = 0; if (!quiet || e.status === 400) { code = ''; m.className = 'warn'; m.textContent = e.message } calc() });
    }
    $('co-apply').addEventListener('click', function () { applyCode() }); $('co-code').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applyCode() } });

    form.addEventListener('submit', function (e) {
      e.preventDefault(); if (busy) return; err.textContent = '';
      if (CFG.clerkKey && !user) { err.textContent = 'Please sign in to place your order.'; return signIn() }
      var bad = Object.keys(RULE).filter(function (k) { return !check(k) }); if (bad.length) { err.textContent = 'Please check the marked fields.'; el[bad[0]].focus(); return }
      var pick = chosen(); if (!pick.length) { err.textContent = 'Select at least one piece to order.'; return }
      var a = {}; ['name', 'phone', 'email', 'line1', 'line2', 'city', 'state', 'pin'].forEach(function (k) { a[k] = el[k].value.trim() }); a.type = el.type.value;
      var btn = form.querySelector('[type=submit]'), text = btn.innerHTML; busy = true; btn.disabled = true; btn.textContent = 'Placing your order...';
      function reset(m) { busy = false; btn.innerHTML = text; calc(); if (m) err.textContent = m }
      function done(o) {
        if (el.save.checked) api('/api/me/addresses', 'POST', a).catch(function () { }); track_('purchase', pick, { transaction_id: o.orderId, value: o.total });
        if (bn) { try { sessionStorage.removeItem('oorvani_buynow') } catch (x) { } } else { cart = cart.filter(function (c) { return !pick.some(function (l) { return key(l) === key(c) }) }); save('oorvani_cart', cart) }
        (uid && !bn ? push() : Promise.resolve()).then(function () { location.href = '/order-confirmation?id=' + encodeURIComponent(o.orderId) });
      }
      api('/api/orders', 'POST', { pay: pay(), address: a, items: bagItems(pick), coupon: code || undefined, expect: T.total, key: orderKey }).then(function (res) {
        if (!res.razorpay) return done(res.order); var rz = res.razorpay;
        return script('https://checkout.razorpay.com/v1/checkout.js').then(function () {
          btn.textContent = 'Waiting for payment...';
          new window.Razorpay({ key: rz.keyId, amount: rz.amount, currency: rz.currency, order_id: rz.orderId, name: 'Oorvani', description: 'Order ' + res.order.orderId, prefill: { name: a.name, email: a.email, contact: a.phone }, theme: { color: '#432F81' },
            handler: function (r) { btn.textContent = 'Confirming payment...'; api('/api/orders/verify', 'POST', { razorpay_order_id: r.razorpay_order_id, razorpay_payment_id: r.razorpay_payment_id, razorpay_signature: r.razorpay_signature }).then(function (v) { done(v.order) }).catch(function () { /* the backend also hears from Razorpay directly, so the order page will catch up */ done(res.order) }) },
            modal: { ondismiss: function () { reset('Payment was not completed. Nothing was ordered. You can try again, and it will not create a second order.') } } }).open();
        }, function () { throw new Error('Could not load the payment window. Check your connection and try again.') });
      }).catch(function (x) {
        reset(x.message); if (x.status !== undefined && x.status < 500) orderKey = idem();
        if (x.code === 'PRICE_CHANGED' || x.code === 'OUT_OF_STOCK') fresh(lines.map(function (l) { return l.id })).then(function () { takeLines(); renderBag(); if (code) applyCode(true); err.textContent = x.message });
      });
    });
  })();

  /* ---------- order pages ---------- */
  var PAY = function (o) { return o.payMethod === 'cod' ? (o.payStatus === 'paid' ? 'Cash on Delivery, paid' : 'Cash on Delivery') : 'Paid online' + (o.payment && o.payment.method ? ' by ' + o.payment.method : '') + ' (Razorpay)' };
  /* the customer's own payment ID and refund references, to quote to us or to their bank */
  var payId = function (o) { return o.payment && o.payment.id ? '<p class="ord-line">Payment ID <b class="pay-id">' + esc(o.payment.id) + '</b>' + (o.paidAt ? ', paid ' + day(o.paidAt) : '') + '</p>' : '' };
  var refundsOf = function (o) { return (o.refunds || []).length ? o.refunds.map(function (x) { return '<p class="ord-line">Refund of <b>' + inr(x.amount) + '</b> ' + (/processed|done|recorded/i.test(x.status || '') ? 'sent' : 'started') + ' on ' + day(x.at) + (x.ref ? '. Reference <b class="pay-id">' + esc(x.ref) + '</b>, your bank can trace it with this.' : '.') + '</p>' }).join('') : o.refunded ? '<p class="ord-line">Refunded: <b>' + inr(o.refunded) + '</b></p>' : '' };
  var addr = function (a) { return esc(a.name) + '<br>' + esc([a.line1, a.line2].filter(Boolean).join(', ')) + '<br>' + esc(a.city) + ', ' + esc(a.state) + ' ' + esc(a.pin) + '<br>Mobile: ' + esc(a.phone) };
  var param = function (k) { return new URLSearchParams(location.search).get(k) || '' };
  var link = function (i) { return BY[i.slug] ? ' href="/product/' + esc(i.slug) + '"' : '' }; /* a piece that left the shop keeps its name and photo, without a dead link */
  var STEP = ['placed', 'confirmed', 'shipped', 'delivered'], cap = function (s) { s = String(s || 'placed'); return s.charAt(0).toUpperCase() + s.slice(1) };
  function steps(st) { var at = STEP.indexOf(st); return at < 0 ? '' : '<ol class="ord-steps">' + STEP.map(function (x, i) { return '<li class="' + (i <= at ? 'on' : '') + '"' + (i === at ? ' aria-current="step"' : '') + '>' + cap(x) + '</li>' }).join('') + '</ol>' }
  function parcel(t) { return t && t.number ? '<p class="ord-line">Sent with <b>' + esc(t.courier) + '</b>, tracking number <b>' + esc(t.number) + '</b></p>' : '' }
  /* Runs ok(c) for a signed-in customer, now or as soon as the sign-in arrives. */
  function withUser(ok, no) {
    if (!CFG.clerkKey) return no(null); loadClerk().then(function (c) {
      if (c && c.user) return ok(c); no(c); if (!c) return; var done = false, off = c.addListener(function (x) { if (!x.user || done) return; done = true; if (off) off(); setTimeout(function () { ok(c) }, 0) });
    });
  }
  function sums(o) { var s = o.subtotal == null ? o.total : o.subtotal; return '<div class="co-line"><span>Subtotal</span><span>' + inr(s) + '</span></div>' + (o.discount ? '<div class="co-line"><span>Discount' + (o.coupon ? ' (' + esc(o.coupon) + ')' : '') + '</span><span>\u2212' + inr(o.discount) + '</span></div>' : '') + '<div class="co-line"><span>Shipping</span><span>' + (o.shipping ? inr(o.shipping) : 'Free') + '</span></div>' + (o.codFee ? '<div class="co-line"><span>Cash on Delivery fee</span><span>' + inr(o.codFee) + '</span></div>' : '') }

  var cf = $('confirm');
  if (cf) { cf.classList.add('is-loading'); withUser(function () {
    var tries = 0; (function get() { api('/api/orders/' + encodeURIComponent(param('id') || 'none')).then(function (r) {
      var o = r.order; cf.classList.remove('is-loading');
      $('cf-id').textContent = o.orderId; $('cf-pay').textContent = o.status === 'payment_pending' ? 'We are waiting for the payment to be confirmed. This page updates by itself.' : PAY(o) + (o.payment && o.payment.id ? '. Payment ID: ' + o.payment.id : ''); $('cf-addr').innerHTML = addr(o.address); $('cf-total').textContent = inr(o.total);
      if (CFG.mail && o.address.email) $('cf-mail').textContent = ' A confirmation is on its way to ' + o.address.email + '.';
      var d = CFG.delivery || {}; if (d.dispatchDays || d.deliveryDays) { $('cf-eta').textContent = [d.dispatchDays && 'Sent within ' + d.dispatchDays.replace(/\s*days?$/i, '') + ' working days.', d.deliveryDays && 'Usually delivered ' + d.deliveryDays.replace(/\s*days?$/i, '') + ' working days after that.'].filter(Boolean).join(' '); $('cf-eta-box').hidden = false }
      $('cf-items').innerHTML = o.items.map(function (i) { return '<div class="sum-item no-check"><a class="sum-img"' + link(i) + ' tabindex="-1"><img src="' + esc(small(i.image)) + '" alt=""><b>' + i.qty + '</b></a><div><a' + link(i) + '><strong>' + esc(i.name) + '</strong></a><small>' + esc(opts(i)) + '</small></div><span>' + inr(i.price * i.qty) + '</span></div>' }).join('') + sums(o);
      if (o.status === 'payment_pending' && tries++ < 20) setTimeout(get, 4000);
    }).catch(function () { cf.classList.remove('is-loading'); cf.classList.add('is-empty') }) })();
  }, function () { cf.classList.remove('is-loading'); cf.classList.add('is-empty') }) }

  /* ---------- account ---------- */
  var ac = $('account');
  if (ac) (function () {
    var box = $('ac-orders'), orders = [], RT = { requested: 'We have your request and will reply soon.', approved: 'Approved. Please send the pieces back as we agreed.', received: 'We have received the pieces.', rejected: 'This request was not accepted.', closed: 'Completed.' };
    function show() {
      $('ac-count').textContent = orders.length;
      box.innerHTML = !orders.length ? empty(BAG, 'No orders yet', 'Orders you place will show up here.') : orders.map(function (o) {
        var ret = o.returnRequest, late = (o.timeline || []).filter(function (x) { return /^Delivered/.test(x.text) }).pop(), can = o.status === 'delivered' && !ret && Date.now() - new Date((late && late.at) || o.updatedAt) < 7 * 864e5;
        return '<article class="ord"><header><div><strong>Order ' + esc(o.orderId) + '</strong><small>Placed ' + day(o.createdAt) + ' \u00B7 ' + PAY(o) + '</small></div><span class="ord-st st-' + esc(o.status) + '">' + cap(o.status) + '</span></header>' +
          steps(o.status) + parcel(o.tracking) + payId(o) + (o.cancelReason ? '<p class="ord-line">' + esc(o.cancelReason) + '</p>' : '') + refundsOf(o) + (ret ? '<p class="ord-line"><b>' + (ret.kind === 'exchange' ? 'Exchange' : 'Return') + ':</b> ' + RT[ret.status] + '</p>' : '') +
          '<div class="ord-items">' + o.items.map(function (i) { return '<a' + link(i) + ' title="' + esc(i.name) + '"><img src="' + esc(small(i.image)) + '" alt="' + esc(i.name) + '" loading="lazy"></a>' }).join('') + '</div><footer><span>' + o.items.reduce(function (a, b) { return a + b.qty }, 0) + ' item(s) \u00B7 <b>' + inr(o.total) + '</b></span><span class="ord-act">' +
          (o.status === 'delivered' && F.reviews ? o.items.filter(function (i, k, a) { return BY[i.slug] && a.map(function (x) { return x.slug }).indexOf(i.slug) === k }).map(function (i) { return '<button class="btn sm btn-ghost" type="button" data-rv="' + esc(i.slug) + '" data-n="' + esc(i.name) + '">Review' + (o.items.length > 1 ? ' ' + esc(i.name.split(' ')[0]) : '') + '</button>' }).join('') : '') + (can ? '<button class="btn sm btn-ghost" type="button" data-ret="' + esc(o.orderId) + '">Return or exchange</button>' : '') + '<a class="btn sm btn-ghost" href="/invoice?id=' + esc(o.orderId) + '">' + (o.invoice ? 'Invoice' : 'Order summary') + '</a></span></footer></article>';
      }).join('');
    }
    /* The last list is kept for this browser tab, so a refresh shows it at once and then updates it. Signing out removes it. */
    var KEEP = 'oorvani_orders', pull = function () { return api('/api/orders/mine').then(function (r) { orders = r.orders; show(); try { sessionStorage.setItem(KEEP, JSON.stringify({ u: load('oorvani_uid', ''), o: orders })) } catch (e) { } }) };
    function who(m) { var p = document.querySelector('.ac-profile div'), av = document.querySelector('.ac-av'); p.innerHTML = '<strong>' + esc(m.n || m.e || 'Customer') + '</strong><small>' + esc(m.e) + '</small><button class="btn sm btn-ghost" id="ac-signout" type="button" disabled>Sign out</button>'; if (/^https:/.test(m.i) && !av.querySelector('img')) { var g = new Image(); g.alt = ''; g.src = m.i; av.replaceChildren(g) } }
    function addrs(list) { $('ac-addr').innerHTML = !list.length ? '<p>No saved address yet. You can save one at checkout.</p>' : list.map(function (a, i) { return '<p>' + addr(a) + '<br><button class="link-s" type="button" data-ad="' + i + '">Remove</button></p>' }).join('') }
    function out(h) { $('ac-count').textContent = ''; document.querySelector('.ac-profile div').innerHTML = '<strong>Not signed in</strong>'; $('ac-addr').innerHTML = '<p>Sign in to see them.</p>'; box.innerHTML = '<div class="cd-empty"><h3>' + h + '</h3><p>Your orders and invoices are saved to your account.</p><button class="btn" id="ac-signin" type="button">Sign in</button></div>'; $('ac-signin').onclick = function () { signIn(location.origin + '/account') } }
    var me0 = load('oorvani_me', null), kept = null; try { kept = JSON.parse(sessionStorage.getItem(KEEP)) } catch (e) { } if (me0) who(me0);
    if (kept && kept.u && kept.u === load('oorvani_uid', null)) { orders = kept.o; show() } else box.innerHTML = '<p class="sr" role="status">Loading your orders</p>' + '<div class="ord sk-card" aria-hidden="true"><i class="sk" style="width:38%"></i><i class="sk" style="width:24%"></i><i class="sk bar"></i><i class="sk pic"></i></div>'.repeat(2);
    withUser(function (c) {
      var u = c.user; who({ n: u.fullName || u.firstName, e: (u.primaryEmailAddress && u.primaryEmailAddress.emailAddress) || '', i: u.imageUrl || '' }); $('ac-signout').disabled = false;
      $('ac-signout').onclick = function () { (uid ? push() : Promise.resolve()).then(function () { forget(); return c.signOut() }).then(function () { location.href = '/' }) };
      pull().catch(function (e) { console.error(e); box.innerHTML = '<div class="cd-empty"><h3>Your orders could not be loaded</h3><p>' + esc(e instanceof TypeError ? 'Something went wrong on this page. Please try again.' : e.message) + '</p><button class="btn" type="button" id="ac-again">Try again</button></div>'; $('ac-again').onclick = function () { location.reload() } });
      document.addEventListener('visibilitychange', function () { if (!document.hidden) pull().catch(function () { }) });
      api('/api/me').then(function (m) { addrs(m.addresses) }).catch(function () { addrs([]) });
      $('ac-addr').onclick = function (e) { var b = e.target.closest('[data-ad]'); if (b) api('/api/me/addresses/' + b.dataset.ad, 'DELETE').then(function (r) { addrs(r.addresses) }).catch(function (x) { note(x.message) }) };
      box.addEventListener('click', function (e) {
        var r = e.target.closest('[data-ret]'), v = e.target.closest('[data-rv]'), d;
        if (r) { d = popup('<form><h2>Return or exchange</h2><p>Order ' + esc(r.dataset.ret) + '</p><div class="seg"><label><input type="radio" name="kind" value="return" checked><span>Return</span></label><label><input type="radio" name="kind" value="exchange"><span>Exchange</span></label></div><label class="field">Which piece, and what is wrong?<textarea name="reason" rows="4" required maxlength="600"></textarea></label><p class="co-err" role="alert"></p><div class="dlg-act"><button class="btn" type="submit">Send request</button><button class="btn btn-ghost" type="button" data-dlg-close>Cancel</button></div></form>'); send(d, function (f) { return api('/api/orders/' + r.dataset.ret + '/return', 'POST', { kind: f.kind.value, reason: f.reason.value }) }, 'We have your request.') }
        if (v) { d = popup('<form><h2>Review ' + esc(v.dataset.n) + '</h2><fieldset class="rate"><legend>Your rating</legend>' + [5, 4, 3, 2, 1].map(function (n) { return '<input type="radio" name="rating" id="rt' + n + '" value="' + n + '"><label for="rt' + n + '"><span class="sr">' + n + ' stars</span>\u2605</label>' }).join('') + '</fieldset><label class="field">Title (optional)<input name="title" maxlength="100"></label><label class="field">Your review<textarea name="text" rows="4" required maxlength="1500"></textarea></label><p class="co-err" role="alert"></p><div class="dlg-act"><button class="btn" type="submit">Send review</button><button class="btn btn-ghost" type="button" data-dlg-close>Cancel</button></div></form>'); send(d, function (f) { return api('/api/reviews', 'POST', { slug: v.dataset.rv, rating: f.rating.value, title: f.title.value, text: f.text.value }) }, 'Thank you. Your review shows after we have checked it.') }
      });
      function send(d, run, ok) { var f = d.querySelector('form'); f.onsubmit = function (e) { e.preventDefault(); var b = f.querySelector('[type=submit]'); b.disabled = true; run(f.elements).then(function () { d.close(); note(ok); pull() }).catch(function (x) { b.disabled = false; f.querySelector('.co-err').textContent = x.message }) } }
    }, function () { out('Sign in to see your orders') });
  })();

  /* ---------- invoice: once issued it is a frozen copy; before that it is an order summary ---------- */
  var inv = $('invoice');
  if (inv) { $('inv-print').onclick = function () { window.print() }; inv.classList.add('is-loading'); withUser(function () {
    api('/api/orders/' + encodeURIComponent(param('id') || 'none')).then(function (r) {
      var o = r.order, v = o.invoice, s = (v && v.seller) || {}, tax = v && v.showTax, n2 = function (n) { return '\u20B9' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }; inv.classList.remove('is-loading');
      var L = v ? v.lines : o.items.map(function (i) { return { name: i.name, meta: [i.color, i.size && 'Size ' + i.size].filter(Boolean).join(' \u00B7 '), qty: i.qty, rate: i.price, amount: i.price * i.qty } });
      document.title = (v ? 'Invoice ' + v.no : 'Order ' + o.orderId) + ' | Oorvani';
      $('inv-sheet').innerHTML = '<header class="inv-top"><div><img src="/assets/logo.png" alt="Oorvani" class="inv-logo"><p>' + [s.legalName, s.address, s.gstin && 'GSTIN: ' + s.gstin].filter(Boolean).map(esc).join('<br>') + '</p></div><div class="inv-meta"><h1>' + (v ? (tax ? 'Tax invoice' : 'Invoice') : 'Order summary') + '</h1><dl>' + (v ? '<dt>Invoice no.</dt><dd>' + esc(v.no) + '</dd>' : '') + '<dt>Date</dt><dd>' + day(v ? v.date : o.createdAt) + '</dd><dt>Order no.</dt><dd>' + esc(o.orderId) + '</dd><dt>Payment</dt><dd>' + PAY(o) + '</dd>' + (o.payment && o.payment.id ? '<dt>Payment ID</dt><dd>' + esc(o.payment.id) + '</dd>' : '') + (v && s.gstin ? '<dt>Place of supply</dt><dd>' + esc(v.placeOfSupply) + '</dd>' : '') + '</dl></div></header>' +
        (v ? '' : '<p class="inv-note">This is not a tax invoice. The invoice is issued when your order ships.</p>') + '<section class="inv-bill"><h2>Billed and shipped to</h2><p>' + addr(o.address) + '</p></section><div class="inv-scroll"><table class="inv-table"><thead><tr><th>#</th><th>Item</th>' + (tax ? '<th>HSN</th>' : '') + '<th class="r">Qty</th><th class="r">Rate</th>' + (tax ? '<th class="r">Taxable</th><th class="r">GST</th>' : '') + '<th class="r">Amount</th></tr></thead><tbody>' + L.map(function (l, k) { return '<tr><td>' + (k + 1) + '</td><td><strong>' + esc(l.name) + '</strong>' + (l.meta ? '<small>' + esc(l.meta) + '</small>' : '') + '</td>' + (tax ? '<td>' + esc(l.hsn) + '</td>' : '') + '<td class="r">' + l.qty + '</td><td class="r">' + inr(l.rate) + '</td>' + (tax ? '<td class="r">' + n2(l.taxable) + '</td><td class="r">' + n2(l.tax) + '<small>' + l.gstRate + '%</small></td>' : '') + '<td class="r">' + n2(l.amount) + '</td></tr>' }).join('') + '</tbody></table></div>' +
        '<div class="inv-tot">' + (tax ? '<div><span>Taxable value</span><span>' + n2(v.taxable) + '</span></div>' + (v.intra ? '<div><span>CGST</span><span>' + n2(v.cgst) + '</span></div><div><span>SGST</span><span>' + n2(v.sgst) + '</span></div>' : '<div><span>IGST</span><span>' + n2(v.igst) + '</span></div>') : '') + (o.discount ? '<div><span>Discount' + (v ? ' (included above)' : '') + '</span><span>\u2212' + inr(o.discount) + '</span></div>' : '') + '<div><span>Shipping</span><span>' + (o.shipping ? inr(o.shipping) : 'Free') + '</span></div>' + (o.codFee ? '<div><span>Cash on Delivery fee</span><span>' + inr(o.codFee) + '</span></div>' : '') + '<div class="g"><span>Total, taxes included</span><span>' + inr(o.total) + '</span></div></div>' + (v ? '<p class="inv-words">' + esc(v.words) + '</p>' : '') + '<p class="inv-note">Computer-generated, no signature needed.' + (s.email ? ' For help write to ' + esc(s.email) + '.' : '') + '</p>';
    }).catch(function () { inv.classList.remove('is-loading'); inv.classList.add('is-empty') });
  }, function () { inv.classList.remove('is-loading'); inv.classList.add('is-empty') }) }

  /* ---------- shop: filters over the products already on the page ---------- */
  var sp = $('shop');
  if (sp) (function () {
    var HERE = sp.dataset.cat, PER = 24, page = 1, st, CATS = {}, ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'], first = true, title = $('shop-title').textContent;
    all('[data-f=cat]').forEach(function (i) { CATS[i.value] = i.parentNode.querySelector('span').textContent.trim() });
    var MINE = PRODUCTS.filter(function (p) { return !HERE || p.cs.indexOf(HERE) > -1 }), uniq = function (get) { var o = []; MINE.forEach(function (p) { [].concat(get(p)).forEach(function (v) { if (v && o.indexOf(v) < 0) o.push(v) }) }); return o }, at = function (z) { var i = ORDER.indexOf(z); return i < 0 ? 99 + (parseFloat(z) || 0) : i };
    var FAB = uniq(function (p) { return p.fb }).sort(), OCC = uniq(function (p) { return p.oc }).sort();
    var tick = function (g, v) { return '<label class="chk"><input type="checkbox" data-g="' + g + '" value="' + esc(v) + '"> <span>' + esc(v) + '</span><i></i></label>' };
    $('f-fabric').innerHTML = FAB.map(function (v) { return tick('fabric', v) }).join(''); $('f-occ').innerHTML = OCC.map(function (v) { return tick('occ', v) }).join('');
    [['fabric', FAB, 2], ['occ', OCC, 2]].forEach(function (x) { sp.querySelector('details[data-g=' + x[0] + ']').hidden = x[1].length < x[2] || x[1].length > 40 }); if (HERE === 'sale') $('f-sale').closest('label').hidden = true;
    var LISTS = ['cat', 'fabric', 'occ'], blank = function (sort) { return { cat: [], size: [], color: [], fabric: [], occ: [], q: '', sort: sort || 'feat', sale: false, stock: false, min: '', max: '' } };
    function fromURL() { var u = new URLSearchParams(location.search); st = blank(u.get('sort')); LISTS.forEach(function (k) { st[k] = (u.get(k) || '').split(',').filter(Boolean) }); st.cat = HERE ? [] : st.cat.filter(function (c) { return CATS[c] }); st.q = u.get('q') || ''; page = Math.max(1, parseInt(u.get('page'), 10) || 1); st.sale = u.get('sale') === '1'; st.stock = u.get('stock') === '1' }
    function toURL() { var u = new URLSearchParams(); LISTS.forEach(function (k) { if (st[k].length) u.set(k, st[k].join(',')) }); ['q', 'min', 'max'].forEach(function (k) { if (st[k] !== '') u.set(k, st[k]) }); if (st.sort !== 'feat') u.set('sort', st.sort); if (page > 1) u.set('page', page); if (st.sale) u.set('sale', '1'); if (st.stock) u.set('stock', '1'); var s = u.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '')) }
    var off = function (p) { return 1 - p.p / p.m }, has = function (l, v) { return !l.length || l.indexOf(v) > -1 }, left = function (p) { return p.v.length ? p.v.some(function (v) { return v[2] > 0 }) : p.st > 0 };
    /* Size and colour are checked together: "M" and "Green" finds pieces that are in stock in green in M. */
    function options(p, z, c) { if (!z.length && !c.length) return true; var fam = {}; p.col.forEach(function (x) { fam[x.n] = x.f }); if (!p.v.length) return (!z.length || p.sz.some(function (x) { return z.indexOf(x) > -1 })) && (!c.length || p.col.some(function (x) { return c.indexOf(x.f) > -1 })); return p.v.some(function (v) { return has(z, v[1]) && has(c, fam[v[0]] || '') && (v[2] > 0 || !z.length) }) }
    /* skip leaves one group out, which gives the numbers beside its options. */
    function match(p, skip) {
      return (skip === 'cat' || !st.cat.length || st.cat.some(function (c) { return p.cs.indexOf(c) > -1 })) && (skip === 'price' || ((st.min === '' || p.p >= +st.min) && (st.max === '' || p.p <= +st.max))) && options(p, skip === 'size' ? [] : st.size, skip === 'color' ? [] : st.color) && (skip === 'fabric' || has(st.fabric, p.fb)) && (skip === 'occ' || has(st.occ, p.oc)) && (skip === 'sale' || !st.sale || p.cs.indexOf('sale') > -1) && (skip === 'stock' || !st.stock || left(p));
    }
    function base() { return (st.q ? find(st.q) : PRODUCTS).filter(function (p) { return !HERE || p.cs.indexOf(HERE) > -1 }) }
    function results() {
      var res = base().filter(function (p) { return match(p) });
      var S = { plh: function (a, b) { return a.p - b.p }, phl: function (a, b) { return b.p - a.p }, off: function (a, b) { return off(b) - off(a) }, az: function (a, b) { return a.n.localeCompare(b.n) }, new: function (a, b) { return PRODUCTS.indexOf(b) - PRODUCTS.indexOf(a) } }[st.sort]; return S ? res.slice().sort(S) : res;
    }
    /* How many products each option would give. An option that gives nothing is greyed out, but one that is switched on can always be switched off. */
    function numbers() {
      var B = base(), of = function (skip, test) { return B.filter(function (p) { return match(p, skip) && test(p) }).length };
      var put = function (e, n, on) { var i = e.querySelector('i'); if (i) i.textContent = n; var c = e.querySelector('input'); (c || e).disabled = !n && !on; e.classList.toggle('none', !n && !on) };
      all('[data-f=cat]').forEach(function (i) { put(i.parentNode, of('cat', function (p) { return p.cs.indexOf(i.value) > -1 }), i.checked) });
      [['fabric', 'fb'], ['occ', 'oc']].forEach(function (g) { all('input[data-g=' + g[0] + ']').forEach(function (i) { put(i.parentNode, of(g[0], function (p) { return p[g[1]] === i.value }), i.checked) }) });
      put($('f-stock').parentNode, of('stock', left), st.stock); put($('f-sale').parentNode, of('sale', function (p) { return p.cs.indexOf('sale') > -1 }), st.sale);
    }
    function draw() {
      var res = results(), pages = Math.max(1, Math.ceil(res.length / PER)); page = Math.min(Math.max(1, page), pages); var shown = res.slice((page - 1) * PER, page * PER), c = [];
      LISTS.forEach(function (k) { st[k].forEach(function (v) { c.push([k, v, k === 'cat' ? CATS[v] : v]) }) }); if (st.stock) c.push(['stock', '', 'In stock']); if (st.sale) c.push(['sale', '', 'On sale']); if (st.q) c.push(['q', '', '"' + st.q + '"']);
      if (!(first && page === 1 && st.sort === 'feat' && !c.length)) { $('shop-list').innerHTML = shown.map(card).join(''); watch() } /* without filters the server's own cards stay */ first = false;
      $('shop-count').textContent = res.length + ' product' + (res.length === 1 ? '' : 's'); $('shop-empty').hidden = res.length > 0; $('shop-pages').innerHTML = pager(page, pages); $('shop-pages').hidden = pages < 2; $('f-apply').textContent = 'Show ' + res.length + ' product' + (res.length === 1 ? '' : 's');
      $('shop-title').textContent = st.q ? 'Results for "' + st.q + '"' : title; if (st.q && !res.length) missed(st.q);
      $('f-chips').innerHTML = c.map(function (x) { return '<button type="button" class="chip" data-k="' + x[0] + '" data-v="' + esc(x[1]) + '"><span class="sr">Remove filter </span>' + esc(x[2]) + ' <span aria-hidden="true">&times;</span></button>' }).join('') + (c.length ? '<button type="button" class="chip clear" data-k="all">Clear all</button>' : ''); var b = $('f-badge'); b.textContent = c.length; b.hidden = !c.length; $('f-clear').disabled = !c.length; syncHearts();
    }
    function sync() {
      all('[data-f=cat]').forEach(function (i) { i.checked = st.cat.indexOf(i.value) > -1 }); all('#shop-filters input[data-g]').forEach(function (i) { i.checked = st[i.dataset.g].indexOf(i.value) > -1 });
            $('f-sale').checked = st.sale; $('f-stock').checked = st.stock; if (document.activeElement !== $('f-q')) $('f-q').value = st.q; $('f-sort').value = st.sort; numbers();
    }
    var toggle = function (a, v) { var i = a.indexOf(v); if (i > -1) a.splice(i, 1); else a.push(v) }, change = function () { page = 1; draw(); sync(); toURL() }, clear = function () { st = blank(st.sort); $('f-q').value = ''; change() };
    $('shop-filters').addEventListener('change', function (e) { var t = e.target; if (t.dataset.f === 'cat') toggle(st.cat, t.value); else if (t.dataset.g) toggle(st[t.dataset.g], t.value); else if (t.id === 'f-sale') st.sale = t.checked; else if (t.id === 'f-stock') st.stock = t.checked; else return; change() });
    $('f-chips').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; var k = b.dataset.k; if (k === 'all') return clear(); if (LISTS.indexOf(k) > -1) toggle(st[k], b.dataset.v); else if (k === 'sale' || k === 'stock') st[k] = false; else { st.q = ''; $('f-q').value = '' } change() });
    var qt; $('f-q').addEventListener('input', function () { clearTimeout(qt); qt = setTimeout(function () { st.q = $('f-q').value.trim(); change() }, 200) }); $('f-sort').addEventListener('change', function () { st.sort = this.value; change() });
    /* page numbers: 1 2 3 ... 9, with the current one and its neighbours; each is a real link, so search engines and new tabs work too */
    function pager(at, n) {
      var l = [], link = function (p, t, cls, label) { var u = new URLSearchParams(location.search); if (p > 1) u.set('page', p); else u.delete('page'); var q = u.toString(); return '<a href="' + location.pathname + (q ? '?' + q : '') + '" data-p="' + p + '" class="' + (cls || '') + '"' + (label ? ' aria-label="' + label + '"' : '') + (p === at && !cls ? ' aria-current="page"' : '') + '>' + t + '</a>' };
      for (var p = 1; p <= n; p++) if (p === 1 || p === n || Math.abs(p - at) <= 1) l.push(p); else if (l[l.length - 1] !== '...') l.push('...');
      return (at > 1 ? link(at - 1, '&#8249; Previous', 'pg-nav', 'Previous page') : '<span class="pg-nav off">&#8249; Previous</span>') + l.map(function (p) { return p === '...' ? '<span class="pg-gap">&hellip;</span>' : link(p, p) }).join('') + (at < n ? link(at + 1, 'Next &#8250;', 'pg-nav', 'Next page') : '<span class="pg-nav off">Next &#8250;</span>');
    }
    $('shop-pages').addEventListener('click', function (e) { var a = e.target.closest('a[data-p]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); page = +a.dataset.p; draw(); toURL(); var top = $('shop').querySelector('.shop-grid').getBoundingClientRect().top + scrollY - 90; scrollTo({ top: top, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }) }); $('f-clear').addEventListener('click', clear); $('f-clear2').addEventListener('click', clear);
    var panel = $('shop-filters'), open = function (on) { body.classList.toggle('filters-open', on); if (on) $('close-filters').focus(); else if (document.activeElement && panel.contains(document.activeElement)) $('open-filters').focus() };
    $('open-filters').addEventListener('click', function () { open(true) }); $('close-filters').addEventListener('click', function () { open(false) }); $('f-apply').addEventListener('click', function () { open(false) }); document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && body.classList.contains('filters-open')) open(false) });
    fromURL(); sync(); draw(); if (HERE && /[?&]cat=/.test(location.search)) toURL(); /* an old /shop?cat= link */
  })();

  /* ---------- forms: success is shown only after the backend has really saved it ---------- */
  var form = function (id, run) { var f = $(id); if (f) f.addEventListener('submit', function (e) { e.preventDefault(); var b = f.querySelector('[type=submit]'), t = b.innerHTML; if (b.disabled) return; b.disabled = true; b.textContent = 'Sending...'; run(f).catch(function () { }).then(function () { b.disabled = false; b.innerHTML = t }) }) };
  form('contact-form', function (f) { var x = f.elements, er = $('contact-err'); er.textContent = ''; $('contact-ok').hidden = true; return api('/api/contact', 'POST', { name: x.name.value, email: x.email.value, orderNumber: x.orderNumber.value, message: x.message.value, website: x.website.value }).then(function () { $('contact-ok').hidden = false; f.reset() }).catch(function (e) { er.textContent = e.message + (e.status ? '' : ' Your message is still here.') }) });
  form('news-form', function (f) { var m = $('news-msg'); m.textContent = ''; return api('/api/subscribers', 'POST', { email: f.elements.email.value, website: f.elements.website.value, source: location.pathname }).then(function (r) { m.textContent = r.already ? 'You are already on the list.' : 'Thank you. You are on the list.'; f.reset() }).catch(function (e) { m.textContent = e.message }) });

  /* ---------- questions: one open at a time ---------- */
  all('.faq details').forEach(function (d) { d.addEventListener('toggle', function () { if (d.open) all('details', d.closest('.faq')).forEach(function (o) { if (o !== d) o.open = false }) }) });

  /* ---------- analytics: only with an ID in the settings, and only after the visitor agrees ---------- */
  function track_(name, items, extra) { if (!window.gtag || !CFG.f || !F.analyticsId) return; var list = (items || []).filter(function (l) { return BY[l.id] }).map(function (l) { var p = BY[l.id]; return { item_id: p.id, item_name: p.n, item_category: p.c, price: px(p, l.size).p, quantity: l.qty } }), e = { currency: 'INR', items: list, value: list.reduce(function (s, i) { return s + i.price * i.quantity }, 0) }; Object.keys(extra || {}).forEach(function (k) { e[k] = extra[k] }); window.gtag('event', name, e) }
  if (F.analyticsId) {
    var begin = function () { window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments) }; window.gtag('js', new Date()); window.gtag('config', F.analyticsId); script('https://www.googletagmanager.com/gtag/js?id=' + F.analyticsId).catch(function () { }) }, ans = load('oorvani_consent', null);
    if (ans === 'yes') begin(); else if (ans === null) { var cb = document.createElement('div'); cb.className = 'consent'; cb.setAttribute('role', 'region'); cb.setAttribute('aria-label', 'Cookies'); cb.innerHTML = '<p>May we use analytics cookies to see which pages are useful? The shop works the same without them. <a class="link-s" href="/privacy">Privacy policy</a></p><div><button class="btn sm" type="button" data-c="yes">Allow</button><button class="btn sm btn-ghost" type="button" data-c="no">No, thanks</button></div>'; body.appendChild(cb); cb.addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (!b) return; save('oorvani_consent', b.dataset.c); cb.remove(); if (b.dataset.c === 'yes') begin() }) }
  }

  /* ---------- soft appearance while scrolling ---------- */
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    var io = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target) } }) }, { threshold: .08, rootMargin: '0px 0px -30px 0px' });
    all('.sec-top,.home-row .product,.tile,.card,.cats .intro,.trust li,.news .wrap>div').forEach(function (e, i) { if (e.getBoundingClientRect().top < window.innerHeight) return; e.classList.add('reveal'); e.style.setProperty('--d', (i % 4) * .07 + 's'); io.observe(e) });
  }
});
