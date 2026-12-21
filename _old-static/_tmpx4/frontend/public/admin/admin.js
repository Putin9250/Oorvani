/* Oorvani admin panel (plain JS, no build step). Talks to /api/admin/* with the x-admin-key header. */
(function () {
  var CFG = window.ADMIN_CFG || {}, API = String(CFG.api || '').replace(/\/$/, ''), root = document.getElementById('adm');
  var S = { key: sessionStorage.getItem('oorvani_admin') || '', tab: 'products', products: [], orders: [], fields: [], q: '', edit: null, open: {} };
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
    root.innerHTML = '<form class="login" id="lf"><h2>Oorvani admin</h2><p class="muted">Sign in with the admin email and password set in the backend .env.</p><label>Email</label><input type="text" id="le_m" autocomplete="username" autofocus style="margin-bottom:10px"><label>Password</label><input type="password" id="lk" autocomplete="current-password"><p class="err" id="le"></p><button class="btn" type="submit">Sign in</button></form>';
    $('lf').onsubmit = function (e) {
      e.preventDefault();
      fetch(API + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('le_m').value, password: $('lk').value }) })
        .then(function (r) { return r.json().catch(function () { return {} }).then(function (j) { if (!r.ok) throw new Error(j.error || 'Sign in failed'); return j }) },
          function () { throw new Error('Cannot reach the API at ' + API + '. Is the backend running?') })
        .then(function (j) { S.key = j.token; sessionStorage.setItem('oorvani_admin', S.key); return load().then(draw) })
        .catch(function (er) { $('le').textContent = er.message });
    };
  }

  /* ---------- data ---------- */
  function load() {
    return Promise.all([api('/products'), api('/fields'), api('/orders')]).then(function (r) { S.products = r[0].items; S.fields = r[1].items; S.orders = r[2].orders }).catch(fail);
  }
  function cats() { var m = {}; S.products.forEach(function (p) { m[p.category] = p.categoryLabel }); return m }

  /* ---------- shell ---------- */
  function draw() {
    if (!S.key) return loginView();
    var tabs = [['products', 'Products'], ['orders', 'Orders'], ['fields', 'Product fields'], ['import', 'Import / export']];
    root.innerHTML = '<div class="bar"><b>OORVANI ADMIN</b><div class="tabs">' + tabs.map(function (t) { return '<button data-tab="' + t[0] + '"' + (S.tab === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>' }).join('') + '</div><a href="/" style="color:#cfc8e6" target="_blank">View site</a><button class="btn alt sm" id="out">Sign out</button></div><main id="m"></main><div id="md"></div>';
    $('out').onclick = function () { S.key = ''; sessionStorage.removeItem('oorvani_admin'); draw() };
    root.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { S.tab = b.dataset.tab; draw() } });
    ({ products: productsView, orders: ordersView, fields: fieldsView, import: importView })[S.tab]();
  }

  /* ---------- products ---------- */
  function productsView() {
    var m = $('m');
    m.innerHTML = '<div class="head"><h2>Products (' + S.products.length + ')</h2><div class="row"><input type="text" id="sq" placeholder="Search name or category" style="width:240px" value="' + esc(S.q) + '"><button class="btn" id="np">+ New product</button></div></div><div class="card"><table><thead><tr><th></th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th></th></tr></thead><tbody id="pb"></tbody></table></div>';
    function rows() {
      var q = S.q.toLowerCase();
      $('pb').innerHTML = S.products.filter(function (p) { return !q || (p.name + ' ' + p.categoryLabel + ' ' + p.slug).toLowerCase().indexOf(q) > -1 }).map(function (p) {
        return '<tr><td><img src="' + esc(imgSrc((p.images || [])[0])) + '" alt=""></td><td><b>' + esc(p.name) + '</b><div class="muted">' + esc(p.slug) + '</div></td><td>' + esc(p.categoryLabel) + '</td><td>' + inr(p.price) + ' <s class="muted">' + inr(p.mrp) + '</s></td><td>' + (p.stock <= 5 ? '<b style="color:#A9360A">' + p.stock + '</b>' : p.stock) + '</td><td><span class="pill ' + (p.active ? 'ok' : 'off') + '">' + (p.active ? 'Live' : 'Hidden') + '</span></td><td class="row"><button class="btn alt sm" data-e="' + esc(p.slug) + '">Edit</button><button class="btn alt sm" data-t="' + esc(p.slug) + '">' + (p.active ? 'Hide' : 'Show') + '</button><button class="btn red sm" data-d="' + esc(p.slug) + '">Delete</button></td></tr>';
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

  function editForm(p) {
    var isNew = !p; p = p || { images: [], colours: [], sizes: [], stock: 50, active: true, attrs: {} };
    var C = cats(), keys = Object.keys(C);
    ['new-arrivals', 'kurtas', 'co-ords', 'sarees', 'sale'].forEach(function (k) { if (!C[k]) C[k] = { 'new-arrivals': 'New Arrivals', kurtas: 'Kurtas', 'co-ords': 'Co-ords', sarees: 'Sarees', sale: 'Sale' }[k] });
    var cc = p.category || 'kurtas';
    $('md').innerHTML = '<div class="modal"><div><div class="head"><h2>' + (isNew ? 'New product' : 'Edit product') + '</h2><button class="btn alt sm" id="x">Close</button></div><form id="pf"><div class="grid">' +
      '<div class="full"><label>Name</label><input type="text" id="f_name" required value="' + esc(p.name) + '"></div>' +
      '<div><label>URL slug <span class="hint">(letters, numbers, hyphens)</span></label><input type="text" id="f_slug" required ' + (isNew ? '' : 'readonly ') + 'value="' + esc(p.slug) + '"></div>' +
      '<div><label>Collection</label><select id="f_cat">' + Object.keys(C).map(function (k) { return '<option value="' + esc(k) + '"' + (k === cc ? ' selected' : '') + '>' + esc(C[k]) + '</option>' }).join('') + '<option value="__new">+ New collection...</option></select></div>' +
      '<div id="nc" class="full grid" hidden><div><label>New collection name</label><input type="text" id="f_ncl" placeholder="e.g. Lehengas"></div><div><label>URL key</label><input type="text" id="f_nck" placeholder="lehengas"></div></div>' +
      '<div><label>Selling price (\u20B9)</label><input type="number" id="f_price" min="1" required value="' + esc(p.price) + '"></div>' +
      '<div><label>MRP (\u20B9)</label><input type="number" id="f_mrp" min="1" required value="' + esc(p.mrp) + '"></div>' +
      '<div><label>Stock</label><input type="number" id="f_stock" min="0" value="' + esc(p.stock) + '"></div>' +
      '<div><label>Visible on site</label><label class="row"><input type="checkbox" id="f_active"' + (p.active ? ' checked' : '') + '> Live</label></div>' +
      '<div class="full"><label>Image URLs <span class="hint">one per line, first is the main image. Paste Cloudinary links or upload.</span></label><textarea id="f_img">' + esc((p.images || []).join('\n')) + '</textarea><div class="row"><input type="file" id="f_up" accept="image/*" multiple' + (CFG.cloud && CFG.preset ? '' : ' disabled') + '>' + (CFG.cloud && CFG.preset ? '' : '<span class="hint">Uploads need NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME and _UPLOAD_PRESET in frontend/.env.local</span>') + '</div><div class="thumbs" id="f_th"></div></div>' +
      '<div><label>Colours <span class="hint">one per line: Name #hex</span></label><textarea id="f_col" placeholder="Ivory #EFE4CE">' + esc((p.colours || []).map(function (c) { return c.name + ' ' + c.hex }).join('\n')) + '</textarea></div>' +
      '<div><label>Sizes <span class="hint">comma separated, leave empty for free size</span></label><input type="text" id="f_sz" value="' + esc((p.sizes || []).join(', ')) + '"></div>' +
      '<div class="full"><label>Description</label><textarea id="f_desc">' + esc(p.description) + '</textarea></div>' +
      (S.fields.length ? '<div class="full"><b>Custom fields</b></div>' + S.fields.map(function (f) { return '<div class="' + (f.type === 'textarea' ? 'full' : '') + '"><label>' + esc(f.label) + '</label>' + fieldInput(f, (p.attrs || {})[f.key]) + '</div>' }).join('') : '<p class="hint full">Tip: add your own fields (Fabric, Care, Occasion...) under "Product fields".</p>') +
      '</div><p class="err" id="fe"></p><div class="row" style="margin-top:12px"><button class="btn" type="submit">Save product</button></div></form></div></div>';
    var thumbs = function () { $('f_th').innerHTML = $('f_img').value.split('\n').map(function (s) { return s.trim() }).filter(Boolean).map(function (u) { return '<img src="' + esc(imgSrc(u)) + '" alt="">' }).join('') };
    thumbs(); $('f_img').oninput = thumbs;
    $('x').onclick = function () { $('md').innerHTML = '' };
    $('f_cat').onchange = function () { $('nc').hidden = this.value !== '__new' };
    if (isNew) $('f_name').oninput = function () { $('f_slug').value = slugify(this.value) };
    $('f_ncl').oninput = function () { $('f_nck').value = slugify(this.value) };
    $('f_up').onchange = function () {
      var files = [].slice.call(this.files); if (!files.length) return; toast('Uploading ' + files.length + ' image(s)...');
      Promise.all(files.map(function (f) { var fd = new FormData(); fd.append('file', f); fd.append('upload_preset', CFG.preset); return fetch('https://api.cloudinary.com/v1_1/' + CFG.cloud + '/image/upload', { method: 'POST', body: fd }).then(function (r) { return r.json() }).then(function (j) { if (!j.secure_url) throw new Error((j.error && j.error.message) || 'Upload failed'); return j.secure_url }) }))
        .then(function (urls) { var t = $('f_img'); t.value = (t.value.trim() ? t.value.trim() + '\n' : '') + urls.join('\n'); thumbs(); toast('Uploaded') }).catch(function (e) { toast(e.message) });
    };
    $('pf').onsubmit = function (e) {
      e.preventDefault();
      var cat = $('f_cat').value, label = C[cat];
      if (cat === '__new') { cat = slugify($('f_nck').value || $('f_ncl').value); label = $('f_ncl').value.trim(); if (!cat || !label) { $('fe').textContent = 'Enter a name for the new collection.'; return } }
      var attrs = {}; S.fields.forEach(function (f) { var el = $('cf_' + f.key); if (!el) return; var v = f.type === 'boolean' ? el.checked : f.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value.trim(); if (v !== '' && v !== false) attrs[f.key] = v });
      var body = {
        slug: $('f_slug').value.trim(), name: $('f_name').value.trim(), category: cat, categoryLabel: label,
        price: Number($('f_price').value), mrp: Number($('f_mrp').value), stock: Number($('f_stock').value || 0), active: $('f_active').checked,
        images: $('f_img').value.split('\n').map(function (s) { return s.trim() }).filter(Boolean),
        colours: $('f_col').value.split('\n').map(function (l) { var m = l.trim().match(/^(.*?)\s*(#[0-9a-fA-F]{3,8})$/); return m ? { name: m[1] || m[2], hex: m[2] } : null }).filter(Boolean),
        sizes: $('f_sz').value.split(',').map(function (s) { return s.trim() }).filter(Boolean), description: $('f_desc').value.trim(), attrs: attrs
      };
      if (body.mrp < body.price) { $('fe').textContent = 'MRP should not be lower than the selling price.'; return }
      (isNew ? api('/products', 'POST', body) : api('/products/' + p.slug, 'PUT', body)).then(function () { $('md').innerHTML = ''; return load().then(function () { productsView(); toast('Saved. The site updates within 30 seconds.') }) }).catch(function (er) { $('fe').textContent = er.message });
    };
  }

  /* ---------- orders ---------- */
  function ordersView() {
    var m = $('m'), ST = ['placed', 'confirmed', 'shipped', 'delivered', 'cancelled'];
    m.innerHTML = '<div class="head"><h2>Orders (' + S.orders.length + ')</h2><button class="btn alt" id="rf">Refresh</button></div><div class="card"><table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>' + (S.orders.map(function (o) {
      var a = o.address || {};
      return '<tr><td><b>' + esc(o.orderId) + '</b><div class="muted">' + new Date(o.createdAt).toLocaleString('en-GB') + '</div></td><td>' + esc(a.name) + '<div class="muted">' + esc(a.phone) + '</div></td><td><a href="#" data-o="' + esc(o.orderId) + '">' + o.items.length + ' item(s)</a></td><td>' + inr(o.total) + '</td><td>' + esc(o.payMethod) + ' <span class="pill ' + (o.payStatus === 'paid' || o.payStatus === 'cod' ? 'ok' : 'off') + '">' + esc(o.payStatus) + '</span></td><td><select data-s="' + esc(o.orderId) + '">' + ST.map(function (s) { return '<option' + (s === o.status ? ' selected' : '') + '>' + s + '</option>' }).join('') + '</select></td></tr>' +
        (S.open[o.orderId] ? '<tr><td colspan="6" class="muted">' + o.items.map(function (i) { return esc(i.name) + ' x' + i.qty + (i.color || i.size ? ' (' + esc([i.color, i.size].filter(Boolean).join(', ')) + ')' : '') }).join('<br>') + '<br><b>Ship to:</b> ' + esc([a.name, a.line1, a.line2, a.city, a.state, a.pin, a.phone, a.email].filter(Boolean).join(', ')) + '</td></tr>' : '');
    }).join('') || '<tr><td colspan="6" class="muted">No orders yet.</td></tr>') + '</tbody></table></div>';
    $('rf').onclick = function () { load().then(ordersView) };
    m.querySelectorAll('[data-o]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); S.open[a.dataset.o] = !S.open[a.dataset.o]; ordersView() } });
    m.querySelectorAll('[data-s]').forEach(function (s) { s.onchange = function () { api('/orders/' + s.dataset.s, 'PATCH', { status: s.value }).then(function () { toast('Status updated') }).catch(fail) } });
  }

  /* ---------- custom fields (dynamic schema) ---------- */
  function fieldsView() {
    var m = $('m');
    m.innerHTML = '<div class="head"><h2>Product fields</h2></div><p class="muted">Add your own product details (Fabric, Care, Occasion, Pattern...). They appear in the product form and, if ticked, as a section on the product page. Existing products keep working; fill the new field when you edit them.</p><div class="card" style="margin:14px 0"><table><thead><tr><th>Name</th><th>Type</th><th>Options</th><th>On product page</th><th></th></tr></thead><tbody>' + (S.fields.map(function (f) { return '<tr><td><b>' + esc(f.label) + '</b><div class="muted">' + esc(f.key) + '</div></td><td>' + f.type + '</td><td>' + esc(f.options.join(', ')) + '</td><td>' + (f.showOnPdp ? 'Yes' : 'No') + '</td><td><button class="btn red sm" data-df="' + esc(f.key) + '">Delete</button></td></tr>' }).join('') || '<tr><td colspan="5" class="muted">No custom fields yet.</td></tr>') + '</tbody></table></div><form class="card" id="ff"><h3 style="font-size:15px;margin-bottom:12px">Add a field</h3><div class="grid"><div><label>Field name</label><input type="text" id="n_l" required placeholder="Fabric"></div><div><label>Type</label><select id="n_t"><option value="text">Short text</option><option value="textarea">Long text</option><option value="number">Number</option><option value="select">Dropdown</option><option value="boolean">Yes / No</option></select></div><div id="n_ow" hidden><label>Dropdown options <span class="hint">comma separated</span></label><input type="text" id="n_o" placeholder="Cotton, Silk, Linen"></div><div><label>Show on product page</label><label class="row"><input type="checkbox" id="n_p" checked> Yes</label></div></div><p class="err" id="fe"></p><button class="btn" type="submit">Add field</button></form>';
    $('n_t').onchange = function () { $('n_ow').hidden = this.value !== 'select' };
    $('ff').onsubmit = function (e) { e.preventDefault(); api('/fields', 'POST', { label: $('n_l').value, type: $('n_t').value, options: $('n_o').value.split(','), showOnPdp: $('n_p').checked }).then(function () { return load().then(function () { fieldsView(); toast('Field added') }) }).catch(function (er) { $('fe').textContent = er.message }) };
    m.querySelectorAll('[data-df]').forEach(function (b) { b.onclick = function () { if (confirm('Delete this field and its values from every product?')) api('/fields/' + b.dataset.df, 'DELETE').then(function () { return load().then(function () { fieldsView(); toast('Field deleted') }) }).catch(fail) } });
  }

  /* ---------- import / export (CSV or JSON) ---------- */
  var BASE = ['slug', 'name', 'category', 'categoryLabel', 'price', 'mrp', 'stock', 'active', 'sizes', 'colours', 'images', 'description'];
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
      else if (k === 'sizes') p.sizes = list(v).length ? list(v) : String(v).split(',').map(function (x) { return x.trim() }).filter(Boolean);
      else if (k === 'images') p.images = list(v);
      else if (k === 'colours') p.colours = list(v).map(function (x) { var m = x.match(/^(.*?)\s*[:\s]\s*(#[0-9a-fA-F]{3,8})$/); return m ? { name: m[1], hex: m[2] } : null }).filter(Boolean);
      else if (BASE.indexOf(k) > -1) p[k] = v; else p.attrs[slugify(k).replace(/-/g, '_')] = v });
    if (!p.slug && p.name) p.slug = slugify(p.name);
    if (!p.categoryLabel && p.category) p.categoryLabel = p.category.replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase() });
    if (p.category) p.category = slugify(p.category);
    return p;
  }
  function importView() {
    var m = $('m');
    m.innerHTML = '<div class="head"><h2>Import / export</h2></div><div class="card"><p class="muted">Paste or upload a CSV (for example exported from Excel or Google Sheets) or a JSON list. Rows are matched by <b>slug</b>: existing products are updated, new ones are added. Columns: <code>' + BASE.join(', ') + '</code>. Use <code>|</code> between several sizes, images or colours (<code>Ivory:#EFE4CE|Sage:#9CAF98</code>). Any extra column becomes a custom value (create the field under Product fields so it shows on the page).</p><div class="row" style="margin:12px 0"><button class="btn alt" id="ex">Download current products (CSV)</button><input type="file" id="im_f" accept=".csv,.json,.txt"></div><textarea id="im_t" style="min-height:200px" placeholder="slug,name,category,categoryLabel,price,mrp,stock,sizes,colours,images,description"></textarea><p class="err" id="fe"></p><button class="btn" id="im_go">Import</button></div>';
    $('im_f').onchange = function () { var f = this.files[0]; if (f) f.text().then(function (t) { $('im_t').value = t }) };
    $('ex').onclick = function () {
      var keys = S.fields.map(function (f) { return f.key }), q = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v };
      var lines = [BASE.concat(keys).join(',')].concat(S.products.map(function (p) { return BASE.map(function (k) { return q(k === 'sizes' || k === 'images' ? (p[k] || []).join('|') : k === 'colours' ? (p.colours || []).map(function (c) { return c.name + ':' + c.hex }).join('|') : p[k]) }).concat(keys.map(function (k) { return q((p.attrs || {})[k]) })).join(',') }));
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = 'oorvani-products.csv'; a.click();
    };
    $('im_go').onclick = function () {
      var t = $('im_t').value.trim(), items; if (!t) return;
      try { items = t[0] === '[' ? JSON.parse(t) : parseCSV(t).map(rowToProduct) } catch (e) { $('fe').textContent = 'Could not read that data: ' + e.message; return }
      var bad = items.filter(function (p) { return !p.slug || !p.name || !p.category || !(p.price > 0) || !(p.mrp > 0) });
      if (bad.length) { $('fe').textContent = bad.length + ' row(s) are missing slug/name/category/price/mrp. Nothing was imported.'; return }
      $('fe').textContent = ''; api('/products/import', 'POST', { items: items }).then(function (r) { return load().then(function () { toast('Added ' + r.upserted + ', updated ' + r.modified); S.tab = 'products'; draw() }) }).catch(function (er) { $('fe').textContent = er.message });
    };
  }

  if (S.key) load().then(draw); else draw();
})();
