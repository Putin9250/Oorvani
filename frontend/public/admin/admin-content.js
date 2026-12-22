/* Oorvani admin: blog and SEO texts. */
(function () {
  'use strict';
  var A = window.A, S = A.S, $ = A.$, esc = A.esc, inr = A.inr, api = A.api, fail = A.fail, toast = A.toast, slugify = A.slugify, imgSrc = A.imgSrc, okImg = A.okImg;
  var done = function (what, msg) { return A.reload(what).then(function () { A.show(); A.publish(); toast(msg) }) };
  function gPreview(p) { return '<div class="gp"><div class="gu">' + esc(location.hostname + ' \u203A ' + String(p.path || '/').split('/').filter(Boolean).join(' \u203A ')) + '</div><div class="gt">' + esc(p.title || 'Page title') + '</div><div class="gd">' + esc(p.desc || 'The description appears here. Aim for 120 to 160 characters.') + '</div></div>' }
  function counter(len, lo, hi) { return '<span class="cnt ' + (len === 0 ? '' : len >= lo && len <= hi ? 'ok' : 'warn') + '">' + len + ' characters (aim ' + lo + ' to ' + hi + ')</span>' }

  /* ---------- blog ---------- */
  function postState(p) { return p.status !== 'published' ? ['Draft', 'off'] : new Date(p.publishedAt) > new Date() ? ['Scheduled', 'sch'] : ['Published', 'ok'] }
  function sampleBanner() {
    var n = ((A.D.site || {}).samplePosts || []).filter(function (x) { return !A.D.posts.some(function (p) { return '/blog/' + p.slug === x.path }) }).length;
    return n ? '<div class="acard" style="margin-bottom:12px"><b>' + n + ' sample stories are still outside the admin.</b> <span class="muted">Copy them here to edit the text, photo, products, FAQs and SEO. Your own posts are never changed.</span><div style="margin-top:8px"><button class="btn" id="imps">Import the ' + n + ' sample stories</button></div></div>' : '';
  }
  function postsView(m) {
    m = m || $('m');
    m.innerHTML = '<div class="head"><div><h2>Blog</h2></div><div class="row"><input type="text" id="bq" placeholder="Search posts" style="width:220px" value="' + esc(S.bq || '') + '"><button class="btn" id="nb">New post</button></div></div>'+ sampleBanner() +'<div class="seg" id="bfl" style="margin-bottom:12px">' + [['', 'All'], ['published', 'Published'], ['scheduled', 'Scheduled'], ['draft', 'Drafts']].map(function (x) { var n = A.D.posts.filter(function (p) { return !x[0] || postState(p)[0].toLowerCase() === x[0] }).length; return '<button data-f="' + x[0] + '" class="' + ((S.bf || '') === x[0] ? 'on' : '') + '">' + x[1] + ' (' + n + ')</button>' }).join('') + '</div><div class="acard flush"><table class="cards"><thead><tr><th>Photo</th><th>Title</th><th>Category</th><th>Status</th><th>Date</th><th></th></tr></thead><tbody id="bb"></tbody></table></div>';
    function rows() {
      var q = (S.bq || '').toLowerCase();
      $('bb').innerHTML = A.D.posts.filter(function (p) { return (!q || (p.title + ' ' + p.category + ' ' + (p.tags || []).join(' ')).toLowerCase().indexOf(q) > -1) && (!S.bf || postState(p)[0].toLowerCase() === S.bf) }).map(function (p) {
        var st = postState(p);
        return '<tr><td>' + (p.image ? '<img src="' + esc(imgSrc(p.image)) + '" alt="">' : '') + '</td><td><b>' + esc(p.title) + '</b>' + (p.featured ? ' <span class="pill ok">Featured</span>' : '') + '<div class="muted">/blog/' + esc(p.slug) + '</div></td><td>' + esc(p.category) + '</td><td><span class="pill ' + st[1] + '">' + st[0] + '</span></td><td class="muted">' + (st[0] === 'Scheduled' ? 'Goes live<br><b>' + new Date(p.publishedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</b>' : p.publishedAt ? new Date(p.publishedAt).toLocaleDateString('en-GB') : '-') + '</td><td class="row"><button class="btn alt sm" data-e="' + esc(p.slug) + '">Edit</button><a class="btn alt sm" href="/blog/' + esc(p.slug) + '" target="_blank">View</a><button class="btn red sm" data-d="' + esc(p.slug) + '">Delete</button></td></tr>';
      }).join('') || '<tr><td colspan="6" class="muted">No posts yet. Click "New post" to write your first story.</td></tr>';
      $('bb').querySelectorAll('[data-e]').forEach(function (b) { b.onclick = function () { postForm(b.dataset.e) } });
      $('bb').querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { A.confirm('Delete this post for good?', 'This cannot be undone. To take it off the site, set it to Draft instead.', { ok: 'Delete', danger: true }).then(function (y) { if (y) api('/posts/' + b.dataset.d, 'DELETE').then(function () { return done('posts', 'Deleted') }).catch(fail) }) } });
    }
    if ($('imps')) $('imps').onclick = function () { this.disabled = true; api('/posts/seed-samples', 'POST', {}).then(function (r) { return done('posts', r.added + ' stories copied') }).catch(fail) };
    $('bfl').querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { S.bf = b.dataset.f; postsView() } });
    rows(); $('bq').oninput = function () { S.bq = this.value; rows(); A.cardify(m) }; $('nb').onclick = function () { postForm(null) };
  }

  var TB = [['p', 'Paragraph', 'P'], ['h2', 'Heading', 'H2'], ['h3', 'Sub-heading', 'H3'], ['bold', 'Bold', '<b>B</b>'], ['italic', 'Italic', '<i>I</i>'], ['ul', 'Bullet list', '\u2022 List'], ['ol', 'Numbered list', '1. List'], ['quote', 'Quote', '\u201C Quote'], ['link', 'Link', 'Link'], ['img', 'Image', 'Image'], ['clear', 'Clear formatting', 'Clear'], ['src', 'Edit HTML', '&lt;/&gt;']];
  function postForm(slug, tab) {
    var fresh = { status: 'draft', tags: [], seo: {}, author: 'Oorvani', category: 'Styling', content: '' };
    (slug ? api('/posts/' + slug) : Promise.resolve(fresh)).then(function (p) { renderPost(p, !slug, tab || 'content') }).catch(fail);
  }
  function renderPost(p, isNew, tab) {
    var mode = p.status !== 'published' ? 'draft' : new Date(p.publishedAt) > new Date() ? 'schedule' : 'now', kt = (p.takeaways || []).slice(), fq = (p.faqs || []).map(function (f) { return { q: f.q, a: f.a } }), rel = (p.related || []).slice(), prd = (p.products || []).slice();
    var s = p.seo || {}, local = function (d) { if (!d) return ''; var x = new Date(d); return new Date(x - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16) };
    var M = A.modal(isNew ? 'New blog post' : 'Edit blog post', '<form id="bf" novalidate>' +
      '<div id="pt_content"><div class="grid"><div class="full"><label>Title</label><input type="text" id="p_t" required value="' + esc(p.title) + '" placeholder="How to style a kurta for work"></div>' +
      '<div><label>URL slug</label><input type="text" id="p_s" required ' + (isNew ? '' : 'readonly ') + 'value="' + esc(p.slug) + '"><span class="hint">/blog/<span id="p_su">' + esc(p.slug || '') + '</span></span></div>' +
      '<div><label>Publishing</label><select id="p_st"><option value="draft"' + (mode === 'draft' ? ' selected' : '') + '>Draft (not on the site)</option><option value="now"' + (mode === 'now' ? ' selected' : '') + '>Published</option><option value="schedule"' + (mode === 'schedule' ? ' selected' : '') + '>Schedule for later</option></select></div>' +
      '<div id="p_dw"' + (mode === 'schedule' ? '' : ' hidden') + '><label>Go-live date and time</label><input type="datetime-local" id="p_dt" value="' + (mode === 'schedule' ? local(p.publishedAt) : '') + '"><span class="hint">Your local time. The story appears by itself within a minute of this time.</span></div>' +
      '<div><label>Featured</label><label class="row"><input type="checkbox" id="p_f"' + (p.featured ? ' checked' : '') + '> Featured story</label></div>' +
      '<div><label>Category</label><input type="text" id="p_c" list="p_cl" value="' + esc(p.category) + '"><datalist id="p_cl"><option>Styling<option>Care<option>Sarees<option>Co-ords<option>Festive</datalist></div>' +
      '<div><label>Author</label><input type="text" id="p_a" value="' + esc(p.author) + '"></div>' +
      '<div class="full"><label>Tags <span class="hint">comma separated</span></label><input type="text" id="p_tg" value="' + esc((p.tags || []).join(', ')) + '"></div>' +
      '<div class="full"><label>Short excerpt <span class="hint">shown on the blog page and used as the default description</span></label><textarea id="p_ex" style="min-height:64px">' + esc(p.excerpt) + '</textarea></div>' +
      '<div class="full"><label>Key takeaways <span class="hint">2 to 4 short bullet points shown in a box above the story</span></label><div id="p_kt"></div><button type="button" class="btn alt sm" id="p_kta">+ Add point</button></div>' +
      '<div class="full"><label>Cover image</label><div class="row"><input type="text" id="p_im" style="flex:1" value="' + esc(p.image) + '" placeholder="Photo link from Cloudinary or S3"></div><div class="thumbs" id="p_th"></div></div>' +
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
      '<div class="stick"><span class="hint grow" id="bsv"></span><button class="btn" type="submit">Save post</button><p class="err" id="fe" role="alert"></p></div></form>', { wide: true, form: true, tools: '<div class="seg"><button type="button" data-pt="content">Content</button><button type="button" data-pt="seo">SEO &amp; sharing</button></div>' }); A.photoField($('p_im'));
    var ed = $('p_ed'), srcOn = false;
    function listKt() { $('p_kt').innerHTML = kt.map(function (t, i) { return '<div class="row" style="margin-bottom:6px"><input type="text" style="flex:1" data-k="' + i + '" value="' + esc(t) + '" placeholder="One clear takeaway"><button type="button" class="btn alt sm" data-kx="' + i + '">Remove</button></div>' }).join(''); $('p_kt').querySelectorAll('[data-k]').forEach(function (e) { e.oninput = function () { kt[+e.dataset.k] = e.value; check() } }); $('p_kt').querySelectorAll('[data-kx]').forEach(function (b) { b.onclick = function () { kt.splice(+b.dataset.kx, 1); listKt(); check() } }) }
    function listFq() { $('p_fq').innerHTML = fq.map(function (f, i) { return '<div style="border:1px solid #e4dccd;border-radius:10px;padding:10px;margin-bottom:8px"><input type="text" data-q="' + i + '" value="' + esc(f.q) + '" placeholder="Question, e.g. How do I wash a silk kurta?"><textarea data-a="' + i + '" style="min-height:60px;margin-top:6px" placeholder="Answer in 1 to 3 plain sentences">' + esc(f.a) + '</textarea><button type="button" class="btn alt sm" data-fx="' + i + '" style="margin-top:6px">Remove</button></div>' }).join(''); $('p_fq').querySelectorAll('[data-q]').forEach(function (e) { e.oninput = function () { fq[+e.dataset.q].q = e.value; check() } }); $('p_fq').querySelectorAll('[data-a]').forEach(function (e) { e.oninput = function () { fq[+e.dataset.a].a = e.value; check() } }); $('p_fq').querySelectorAll('[data-fx]').forEach(function (b) { b.onclick = function () { fq.splice(+b.dataset.fx, 1); listFq(); check() } }) }
    function listRl() { var o = A.D.posts.filter(function (x) { return x.slug !== p.slug }); $('p_rl').innerHTML = o.length ? o.map(function (x) { return '<label class="row" style="margin-right:14px"><input type="checkbox" data-r="' + esc(x.slug) + '"' + (rel.indexOf(x.slug) > -1 ? ' checked' : '') + '> ' + esc(x.title) + '</label>' }).join('') : '<span class="muted">Publish more stories to link them here.</span>'; $('p_rl').querySelectorAll('[data-r]').forEach(function (e) { e.onchange = function () { rel = rel.filter(function (x) { return x !== e.dataset.r }); if (e.checked) { if (rel.length >= 3) { e.checked = false; toast('Pick up to 3'); return } rel.push(e.dataset.r) } } }) }
    function listPr() {
      var q = ($('p_pq').value || '').toLowerCase(), all = A.D.products.filter(function (x) { return prd.indexOf(x.slug) > -1 || !q || (x.name + ' ' + x.categoryLabel).toLowerCase().indexOf(q) > -1 });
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
      $('p_ck').innerHTML = '<b>Before you publish</b> <span class="muted">(' + L.filter(function (x) { return x[0] }).length + '/' + L.length + ')</span><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:4px 16px;margin-top:8px">' + L.map(function (x) { return '<span style="color:' + (x[0] ? '#0F6B35' : '#6b5f4d') + '">' + (x[0] ? '\u2714' : '\u25CB') + ' ' + x[1] + '</span>' }).join('') + '</div>';
    }
    $('p_tpl').onclick = function () { if (srcOn) return; var put = function () { ed.innerHTML = '<p>Open with two or three sentences that answer what the reader came for.</p><h2>What to know first</h2><p></p><h2>How to choose</h2><p></p><h2>Styling ideas</h2><p></p><h2>Fabric and care</h2><p></p><h2>Final thoughts</h2><p></p>'; M.touch(); check() }; if (!ed.textContent.trim()) return put(); A.confirm('Replace your text with an empty outline?', '', { ok: 'Replace', danger: true }).then(function (y) { if (y) put() }) };
    ['p_t', 'p_ex', 'p_im', 'p_ia', 's_d'].forEach(function (id) { $(id).addEventListener('input', check) }); ed.addEventListener('input', check); $('p_src').addEventListener('input', check);
    listKt(); listFq(); listRl(); listPr();
    var showTab = function (t) { $('pt_content').hidden = t !== 'content'; $('pt_seo').hidden = t !== 'seo'; M.el.querySelectorAll('[data-pt]').forEach(function (b) { b.classList.toggle('on', b.dataset.pt === t) }); if (t === 'seo') prev() };
    M.el.querySelectorAll('[data-pt]').forEach(function (b) { b.onclick = function () { showTab(b.dataset.pt) } });
    function prev() {
      var t = $('s_t').value || ($('p_t').value + ' | Oorvani'), d = $('s_d').value || $('p_ex').value;
      $('p_gp').innerHTML = gPreview({ path: '/blog/' + $('p_s').value, title: t, desc: d });
      $('c_t').innerHTML = counter($('s_t').value.length, 30, 60); $('c_d').innerHTML = counter($('s_d').value.length, 120, 160);
    }
    ['s_t', 's_d', 'p_t', 'p_ex', 'p_s'].forEach(function (id) { $(id).addEventListener('input', prev) });
    var thumbs = function () { var u = $('p_im').value.trim(); $('p_th').innerHTML = u ? '<img src="' + esc(imgSrc(u)) + '" alt="">' : '' }; thumbs(); $('p_im').oninput = thumbs;
    $('p_s').oninput = function () { $('p_su').textContent = this.value };
    if (isNew) $('p_t').oninput = function () { $('p_s').value = slugify(this.value); $('p_su').textContent = $('p_s').value };
    function html() { return srcOn ? $('p_src').value : ed.innerHTML }
    M.el.querySelectorAll('[data-c]').forEach(function (b) {
      b.onmousedown = function (e) { e.preventDefault() };
      b.onclick = function () {
        var c = b.dataset.c, x = function (a, v) { document.execCommand(a, false, v) };
        if (c === 'src') { srcOn = !srcOn; if (srcOn) { $('p_src').value = ed.innerHTML; ed.hidden = true; $('p_src').hidden = false } else { ed.innerHTML = $('p_src').value; ed.hidden = false; $('p_src').hidden = true } return }
        if (srcOn) return; ed.focus();
        if (c === 'p' || c === 'h2' || c === 'h3') x('formatBlock', c); else if (c === 'bold') x('bold'); else if (c === 'italic') x('italic');
        else if (c === 'ul') x('insertUnorderedList'); else if (c === 'ol') x('insertOrderedList'); else if (c === 'quote') x('formatBlock', 'blockquote'); else if (c === 'clear') { x('removeFormat'); x('formatBlock', 'p') }
        else if (c === 'link') ask('Add a link', 'Address, https://... or /shop', 'createLink');
        else if (c === 'img') ask('Add a photo', 'Photo link', 'insertImage'), A.photoField(A.all('dialog[open] [name=u]').pop()); M.touch();
      };
    });
    /* The cursor position is kept while the small window is open. */
    function ask(title, label, cmd) { var g = getSelection(), rg = g.rangeCount ? g.getRangeAt(0).cloneRange() : null; A.confirm(title, '', { ok: 'Add', fields: [{ name: 'u', label: label }] }).then(function (y) { if (!y) return; if (!/^(https?:\/\/|\/|mailto:|#)/i.test(y.u)) return toast('Start the address with https:// or /', true); ed.focus(); if (rg) { g = getSelection(); g.removeAllRanges(); g.addRange(rg) } document.execCommand(cmd, false, y.u); M.touch(); check() }) }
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
      if (body.image && body.image !== p.image && !okImg(body.image)) { $('fe').textContent = A.whyNot(body.image); return }
      if ($('p_st').value === 'schedule' && !$('p_dt').value) { $('fe').textContent = 'Pick the date and time this story should go live.'; return }
      (isNew ? api('/posts', 'POST', body) : api('/posts/' + p.slug, 'PUT', body)).then(function () { A.store.set(DK, null); M.close(); return done('posts', (body.status !== 'published' ? 'Saved as draft' : new Date(body.publishedAt) > new Date() ? 'Scheduled for ' + new Date(body.publishedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Saved. The post is live.')) }).catch(function (er) { if ($('fe')) $('fe').textContent = er.message });
    };
    check(); showTab(tab);
    /* Unsaved writing is kept in this browser every few seconds, in case the page closes. */
    var DK = 'oorvani_draft_' + (p.slug || 'new'), kept = A.store.get(DK), snap = function () { return { t: $('p_t').value, ex: $('p_ex').value, h: html(), kt: kt, fq: fq, at: Date.now() } }, timer = setInterval(function () { if (M.gone) return clearInterval(timer); if (M.dirty) { A.store.set(DK, snap()); $('bsv').textContent = 'Draft kept on this computer at ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) } }, 5000);
    if (kept && kept.h !== (p.content || '<p></p>')) A.confirm('Continue where you left off?', 'There is unsaved writing from ' + A.dt(kept.at) + '.', { ok: 'Use it', no: 'Throw it away' }).then(function (y) { if (!y) return A.store.set(DK, null); $('p_t').value = kept.t; $('p_ex').value = kept.ex; ed.innerHTML = kept.h; kt = kept.kt; fq = kept.fq; if (isNew) $('p_t').oninput(); listKt(); listFq(); M.touch(); check() });
  }

  /* ---------- SEO & metadata ---------- */
  function seoRows() {
    var rows = [], map = {}; A.D.seo.forEach(function (o) { map[o.path] = o });
    ((A.D.site || {}).pages || []).forEach(function (p) { rows.push({ type: 'Page', path: p.path, title: p.title, desc: p.description, noindex: p.noindex }) });
    ((A.D.site || {}).samplePosts || []).forEach(function (p) { if (!A.D.posts.some(function (x) { return '/blog/' + x.slug === p.path })) rows.push({ type: 'Blog (sample)', path: p.path, title: p.title, desc: p.description, noindex: false }) });
    A.D.posts.forEach(function (p) { var s = p.seo || {}; rows.push({ type: 'Blog', path: '/blog/' + p.slug, title: s.title || p.title + ' | Oorvani', desc: s.description || p.excerpt, noindex: !!s.noindex, post: p.slug, custom: !!(s.title || s.description || s.canonical || s.ogImage || s.noindex) }) });
    A.D.products.forEach(function (p) { rows.push({ type: 'Product', path: '/product/' + p.slug, title: p.name + ' | Oorvani', desc: String(p.description || '').slice(0, 155) || 'Made from the price, colours and sizes', noindex: !p.active }) });
    rows.forEach(function (r) { var o = map[r.path]; if (o && !r.post) { r.custom = true; r.over = o; if (o.title) r.title = o.title; if (o.description) r.desc = o.description; if (o.noindex) r.noindex = true } });
    return rows;
  }
  function seoView(m) {
    m = m || $('m'); var t = S.seoTab || 'pages';
    m.innerHTML = '<div class="head"><div><h2>SEO &amp; metadata</h2><p class="muted">Titles, descriptions, canonical links, social images and indexing for every page.</p></div><div class="seg"><button data-t="pages" class="' + (t === 'pages' ? 'on' : '') + '">Pages</button><button data-t="global" class="' + (t === 'global' ? 'on' : '') + '">Site defaults</button></div></div><div id="sv"></div>';
    m.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { S.seoTab = b.dataset.t; seoView(); A.labels(m) } });
    t === 'global' ? seoGlobal() : seoPages();
  }
  function seoPages() {
    var all = seoRows(), types = ['All'].concat(all.map(function (r) { return r.type }).filter(function (v, i, a) { return a.indexOf(v) === i }));
    $('sv').innerHTML = '<div class="row" style="margin-bottom:12px"><input type="text" id="sq2" placeholder="Search path or title" style="width:260px" value="' + esc(S.sq2 || '') + '"><select id="st2" aria-label="Type of page" style="width:170px">' + types.map(function (x) { return '<option' + (x === (S.st2 || 'All') ? ' selected' : '') + '>' + x + '</option>' }).join('') + '</select><label class="row"><input type="checkbox" id="sw2"' + (S.sw2 ? ' checked' : '') + '> Needs attention</label><span class="muted" id="sc2"></span></div><div class="acard flush"><table class="cards"><thead><tr><th>Type</th><th>Page</th><th>Title</th><th>Description</th><th>Indexing</th><th></th></tr></thead><tbody id="sb2"></tbody></table></div>';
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
    var re = function () { rows(); A.cardify($('sv')) }; re(); $('sq2').oninput = function () { S.sq2 = this.value; re() }; $('st2').onchange = function () { S.st2 = this.value; re() }; $('sw2').onchange = function () { S.sw2 = this.checked; re() };
  }
  function seoEdit(r) {
    if (r.post) return postForm(r.post, 'seo');
    var o = r.over || {};
    var M = A.modal('SEO for ' + r.path, '<form id="sf"><div class="grid"><div class="full" id="gp2"></div>' +
      '<div class="full"><label>SEO title <span id="c_t"></span></label><input type="text" id="o_t" value="' + esc(o.title) + '" placeholder="Current: ' + esc(r.title) + '"></div>' +
      '<div class="full"><label>Meta description <span id="c_d"></span></label><textarea id="o_d" style="min-height:70px" placeholder="Current: ' + esc(r.desc) + '">' + esc(o.description) + '</textarea></div>' +
      '<div class="full"><label>Canonical URL <span class="hint">leave empty to use this page</span></label><input type="text" id="o_c" value="' + esc(o.canonical) + '"></div>' +
      '<div class="full"><label>Social sharing image URL (Open Graph)</label><input type="text" id="o_i" value="' + esc(o.ogImage) + '"></div>' +
      '<div class="full"><label class="row"><input type="checkbox" id="o_n"' + (o.noindex ? ' checked' : '') + '> Hide from search engines (noindex, removed from the sitemap)</label></div></div><p class="err" id="fe"></p><div class="row" style="margin-top:12px"><button class="btn" type="submit">Save</button>' + (r.over ? '<button class="btn red" type="button" id="rs">Reset to default</button>' : '') + '<span class="hint">Empty fields keep the default shown in grey.</span></div></form>', { form: true });
    var prev = function () { $('gp2').innerHTML = gPreview({ path: r.path, title: $('o_t').value || r.title, desc: $('o_d').value || r.desc }); $('c_t').innerHTML = counter($('o_t').value.length, 30, 60); $('c_d').innerHTML = counter($('o_d').value.length, 120, 160) };
    ['o_t', 'o_d'].forEach(function (id) { $(id).addEventListener('input', prev) }); prev();
    var fin = function (msg) { M.close(); return done('seo', msg) };
    $('sf').onsubmit = function (e) { e.preventDefault(); api('/seo', 'PUT', { path: r.path, title: $('o_t').value, description: $('o_d').value, canonical: $('o_c').value, ogImage: $('o_i').value, noindex: $('o_n').checked }).then(function () { return fin('SEO saved. The page is up to date.') }).catch(function (er) { if ($('fe')) $('fe').textContent = er.message }) };
    if ($('rs')) $('rs').onclick = function () { api('/seo?path=' + encodeURIComponent(r.path), 'DELETE').then(function () { return fin('Back to default') }).catch(fail) };
  }
  function seoGlobal() {
    var s = A.D.settings || {};
    $('sv').innerHTML = '<form class="acard" id="gf"><div class="grid"><div><label>Site name <span class="hint">used in social sharing</span></label><input type="text" id="g_n" value="' + esc(s.siteName || 'Oorvani') + '"></div><div><label>Default share image URL</label><input type="text" id="g_i" value="' + esc(s.defaultOgImage) + '" placeholder="Used when a page has no image"></div><div class="full"><label>Default meta description <span class="hint">used for pages that have none</span></label><textarea id="g_d" style="min-height:70px">' + esc(s.defaultDescription) + '</textarea></div><div class="full"><label>Extra paths to block in robots.txt <span class="hint">one per line, e.g. /private</span></label><textarea id="g_r" style="min-height:70px">' + esc((s.robotsDisallow || []).join('\n')) + '</textarea><span class="hint">Always blocked: /admin, /checkout, /account, /invoice, /order-confirmation</span></div></div><p class="err" id="fe"></p><div class="row" style="margin-top:12px"><button class="btn" type="submit">Save defaults</button><a class="btn alt" href="/sitemap.xml" target="_blank">View sitemap.xml</a><a class="btn alt" href="/robots.txt" target="_blank">View robots.txt</a></div><p class="hint" style="margin-top:10px">The sitemap lists only live products and published posts, and leaves out anything marked noindex. Structured data: Product, Article and FAQ schema are generated automatically.</p></form>';
    $('gf').onsubmit = function (e) { e.preventDefault(); api('/settings', 'PUT', { siteName: $('g_n').value, defaultOgImage: $('g_i').value, defaultDescription: $('g_d').value, robotsDisallow: $('g_r').value.split('\n') }).then(function (j) { A.D.settings = j; A.publish(); toast('Saved') }).catch(function (er) { $('fe').textContent = er.message }) };
  }
  A.V.posts = { load: function () { return A.need('posts', 'products', 'site') }, render: postsView };
  A.V.seo = { load: function () { return A.need('posts', 'products', 'site', 'seo', 'settings') }, render: seoView };
  A.editPost = postForm;
})();
