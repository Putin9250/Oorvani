/* Oorvani admin: photo upload, dropping files, and putting things in order by dragging. */
(function () {
  'use strict';
  var A = window.A, all = A.all, api = A.api, hasFiles = function (e) { return !!e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'Files') > -1 };

  A.GRIP = '<svg viewBox="0 0 10 16" width="10" height="16" fill="currentColor" aria-hidden="true"><path d="M2 1h2v2H2zM6 1h2v2H6zM2 5h2v2H2zM6 5h2v2H6zM2 9h2v2H2zM6 9h2v2H6zM2 13h2v2H2zM6 13h2v2H6z"/></svg>';

  /* ---------- drag to change the order: mouse, finger or arrow keys ----------
     box: the element around the items. sel: selector of one item. Dragging starts on a .grip, or with the mouse on the photo itself.
     move(from, to) is called once, when the item is dropped somewhere else. */
  A.sortable = function (box, sel, move) {
    var list = function () { return all(sel, box) };
    box.onkeydown = function (e) {
      var g = e.target.closest('.grip'), d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (!g || !d) return; e.preventDefault();
      var i = list().indexOf(g.closest(sel)), to = i + d; if (to < 0 || to >= list().length) return; move(i, to); var it = list()[to], n = it && (it.matches('.grip') ? it : it.querySelector('.grip')); if (n) n.focus();
    };
    box.onpointerdown = function (e) {
      var h = e.target.closest('.grip, .pt img, .hrow:not(.auto) .pimg img'), it = h && h.closest(sel); if (!it || e.button || (e.pointerType !== 'mouse' && !h.classList.contains('grip'))) return;
      var x0 = e.clientX, y0 = e.clientY, from = list().indexOf(it), next = it.nextSibling, r0 = it.getBoundingClientRect(), ghost = null, sc = it.closest('dialog') || document.scrollingElement, id = e.pointerId;
      function on(e) {
        if (e.pointerId !== id) return;
        if (!ghost) { if (Math.abs(e.clientX - x0) + Math.abs(e.clientY - y0) < 6) return; ghost = it.cloneNode(true); ghost.classList.add('ghost'); ghost.setAttribute('aria-hidden', 'true'); ghost.style.width = r0.width + 'px'; ghost.style.height = r0.height + 'px'; (it.closest('dialog') || document.body).appendChild(ghost); it.classList.add('lifted') }
        e.preventDefault(); ghost.style.left = r0.left + e.clientX - x0 + 'px'; ghost.style.top = r0.top + e.clientY - y0 + 'px';
        if (e.clientY < 70) sc.scrollTop -= 14; else if (e.clientY > innerHeight - 100) sc.scrollTop += 14;
        var L = list(), i = L.indexOf(it);
        L.some(function (o, k) {
          if (o === it) return false; var r = o.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return false;
          var wide = r.width > box.clientWidth * .6, past = wide ? e.clientY - (r.top + r.height / 2) : e.clientX - (r.left + r.width / 2); if (k > i ? past > 0 : past < 0) box.insertBefore(it, k > i ? o.nextSibling : o); return true;
        });
      }
      function end(e, back) { ['pointermove', 'pointerup', 'pointercancel'].forEach(function (t) { removeEventListener(t, t === 'pointermove' ? on : end) }); removeEventListener('keydown', esc, true); if (!ghost) return; ghost.remove(); it.classList.remove('lifted'); var to = list().indexOf(it); if (back || e.type === 'pointercancel') { box.insertBefore(it, next); return } if (to !== from) { box.insertBefore(it, next); move(from, to) } }
      function esc(e) { if (e.key === 'Escape' && ghost) { e.preventDefault(); e.stopPropagation(); end(e, true) } }
      addEventListener('pointermove', on, { passive: false }); addEventListener('pointerup', end); addEventListener('pointercancel', end); addEventListener('keydown', esc, true);
    };
  };

  /* ---------- photos ---------- */
  /* S3 cannot resize, so this browser makes two sizes first: at most 1200 pixels wide (about 0.2 MB) and 480 pixels for phones and lists. */
  function shrink(file) {
    return new Promise(function (ok, no) { var im = new Image(), u = URL.createObjectURL(file); im.onload = function () { URL.revokeObjectURL(u); ok(im) }; im.onerror = function () { URL.revokeObjectURL(u); no(new Error(file.name + ' could not be opened. Save it as a JPG and try again.')) }; im.src = u }).then(function (im) {
      var make = function (w, h, q) {
        var k = Math.min(1, w / im.naturalWidth, h / im.naturalHeight), c = document.createElement('canvas'), x; c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
        return new Promise(function (ok) { c.toBlob(function (b) { if (b && b.type === 'image/webp') ok(b); else c.toBlob(ok, 'image/jpeg', q + .03) }, 'image/webp', q) }); /* Safari cannot write WebP and makes a JPG */
      };
      return make(1200, 1800, .82).then(function (b) { return b.size > 6e5 ? make(1200, 1800, .68) : b }).then(function (b) { return make(480, 720, .78).then(function (t) { return t.type === b.type ? [b, t] : Promise.reject(new Error(file.name + ' could not be made smaller. Try another browser.')) }) });
    });
  }
  var send = function (method, url, body, headers, on) { return new Promise(function (ok, no) {
    var x = new XMLHttpRequest(); x.open(method, url); Object.keys(headers || {}).forEach(function (k) { x.setRequestHeader(k, headers[k]) }); x.upload.onprogress = function (e) { on(e.loaded / e.total) }; x.onload = function () { ok(x) };
    x.onerror = function () { no(new Error(method === 'PUT' ? 'The S3 bucket did not accept the photo. Check its CORS rule (see SETUP.md) and your connection.' : 'The upload was interrupted. Check your connection.')) }; x.send(body);
  }) };
  function toCloudinary(file, on) {
    return api('/upload-signature', 'POST', {}).then(function (s) { var f = new FormData(); Object.keys(s.fields).forEach(function (k) { f.append(k, s.fields[k]) }); f.append('file', file); return send('POST', s.url, f, {}, on) })
      .then(function (x) { var j = {}; try { j = JSON.parse(x.responseText) } catch (e) { } if (!j.secure_url) throw new Error((j.error || {}).message || 'Cloudinary did not accept the photo.'); return j.secure_url });
  }
  function toS3(file, on) {
    return shrink(file).then(function (b) { return api('/upload-signature', 'POST', { type: b[0].type }).then(function (s) {
      return s.puts.reduce(function (p, url, i) { return p.then(function () { return send('PUT', url, b[i], s.headers, function (v) { on((i + v) / s.puts.length) }) }).then(function (x) { if (x.status !== 200) throw new Error('The S3 bucket refused the photo (' + x.status + '). Check the S3 keys and the bucket name.') }) }, Promise.resolve()).then(function () { return s.address });
    }) });
  }
  /* Sends photos from this computer to Cloudinary or S3, one after the other, and gives back their addresses. A photo that fails does not stop the others. */
  A.upload = function (files, say) {
    var cl = A.env.photos === 'cloudinary', max = cl ? 10 : 30; files = [].slice.call(files);
    return files.reduce(function (chain, file, i) { return chain.then(function (urls) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { A.toast(file.name + ': use a JPG, PNG or WebP photo.', true); return urls } if (file.size > max * 1048576) { A.toast(file.name + ' is larger than ' + max + ' MB.', true); return urls }
      var at = 'Adding photo ' + (i + 1) + ' of ' + files.length; say(at);
      return (cl ? toCloudinary : toS3)(file, function (v) { say(at + ', ' + Math.round(v * 100) + '%') }).then(function (u) { urls.push(u); return urls }, function (e) { A.fail(e); return urls });
    }) }, Promise.resolve([]));
  };
  /* Which photo links the shop accepts: Cloudinary, S3, CloudFront, or a path on this site. */
  A.okImg = function (u) {
    if (/^\/(?!\/)[^"'<>]+$/.test(u)) return true; var own = A.env.photoBase;
    return !/[?&]x-amz-/i.test(u) && (/^https:\/\/(res\.cloudinary\.com|([a-z0-9.-]+\.)?s3[.-]([a-z0-9-]+\.)*amazonaws\.com|[a-z0-9]+\.cloudfront\.net)\/[^\s"'<>]+$/i.test(u) || (!!own && u.indexOf(own + '/') === 0 && !/[\s"'<>]/.test(u)));
  };
  A.whyNot = function (u) { return /[?&]x-amz-/i.test(u) ? 'This S3 link stops working after a while. Copy the "Object URL" of the photo instead.' : 'Use a photo link from Cloudinary or your S3 bucket, starting with https://.' };

  /* A dashed box to drop photos on. "area" is where dropping works, so it can be larger than the box. A dragged photo link works too, also before uploads are connected. */
  var n = 0, NOKEY = 'To drag photos in from your computer, add your Cloudinary or S3 keys to backend/.env (see SETUP.md). Photo links work already.';
  A.dropzone = function (z, area, many, run) {
    var id = 'dz' + ++n, on = !!A.env.photos; z.classList.add('dropz'); z.innerHTML = on ? '<input type="file" id="' + id + '" accept="image/jpeg,image/png,image/webp"' + (many ? ' multiple' : '') + ' class="sr"><label for="' + id + '" class="btn alt' + (many ? '' : ' sm') + '">' + (many ? 'Choose photos' : 'Choose a photo') + '</label> <span role="status">' + (many ? 'or drag them here from a folder. JPG, PNG or WebP.' : 'or drag it here') + '</span>' : '<span role="status">' + NOKEY + '</span>';
    var i = z.querySelector('input'), msg = z.querySelector('span'), idle = msg.textContent, busy = false, off = function () { z.classList.remove('on') }, linkOf = function (e) { return (e.dataTransfer.getData('text/uri-list') || '').split('\n').filter(function (x) { return x && x[0] !== '#' }).map(function (x) { return x.trim() }) }, takes = function (e) { return hasFiles(e) || (!!e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'text/uri-list') > -1) };
    function add(files) {
      if (!on) return A.toast(NOKEY, true); if (!files.length) return; if (busy) return A.toast('Please wait until the first photos are added.', true);
      busy = true; z.classList.add('busy'); A.upload(many ? files : [files[0]], function (t) { msg.textContent = t }).then(function (u) { if (u.length) run(u) }).then(function () { busy = false; z.classList.remove('busy'); msg.textContent = idle; i.value = '' });
    }
    if (i) i.onchange = function () { add([].slice.call(this.files)) };
    area.addEventListener('dragover', function (e) { if (takes(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; z.classList.add('on') } }); area.addEventListener('dragleave', function (e) { if (!area.contains(e.relatedTarget)) off() });
    area.addEventListener('drop', function (e) {
      off(); if (!takes(e)) return; e.preventDefault(); var u = linkOf(e), good = u.filter(A.okImg); if (good.length) return run(many ? good : [good[0]]);
      if (hasFiles(e) && e.dataTransfer.files.length) add([].slice.call(e.dataTransfer.files)); else A.toast(u.length ? A.whyNot(u[0]) : 'Drop photo files from your computer.', true);
    });
  };
  /* Puts such a box under a "photo link" field and fills the link in. */
  A.photoField = function (input) {
    var z = document.createElement('div'), after = input.closest('.row') || input; z.className = 'mini'; after.parentNode.insertBefore(z, after.nextSibling);
    A.dropzone(z, z, false, function (u) { input.value = u[0]; input.dispatchEvent(new Event('input', { bubbles: true })); A.toast('Photo added') });
  };
  /* A file dropped beside the box must not replace the whole page, which would lose the form. */
  ['dragover', 'drop'].forEach(function (t) { addEventListener(t, function (e) { if (hasFiles(e) && !e.defaultPrevented) { e.preventDefault(); if (t === 'dragover') e.dataTransfer.dropEffect = 'none' } }) });

  /* ---------- colours ---------- */
  A.COLOURS = [['Ivory', '#F3EAD7'], ['White', '#FFFFFF'], ['Beige', '#D9C6A5'], ['Black', '#1B1B1B'], ['Grey', '#8C8C8C'], ['Red', '#C0272D'], ['Maroon', '#7B1E2B'], ['Pink', '#E58FA8'], ['Rani Pink', '#C2185B'], ['Peach', '#F4B393'], ['Orange', '#E2711D'], ['Rust', '#A9360A'], ['Yellow', '#F2CF45'], ['Mustard', '#D09A1E'], ['Olive', '#76763A'], ['Green', '#2E7D4F'], ['Sage', '#9CAF98'], ['Teal', '#1F6F78'], ['Sky Blue', '#8FBFE0'], ['Blue', '#2F5FA8'], ['Navy', '#1F2A4D'], ['Lavender', '#B7A6D6'], ['Purple', '#5B2A6E'], ['Brown', '#6B4A32']];
  /* The everyday name closest to a shade, so a colour never stays without a name. */
  A.colourName = function (hex) {
    var rgb = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) }) }, a = rgb(hex), best = '', d = 1e9;
    A.COLOURS.forEach(function (c) { var b = rgb(c[1]), m = (a[0] + b[0]) / 2, r = a[0] - b[0], g = a[1] - b[1], l = a[2] - b[2], x = (2 + m / 256) * r * r + 4 * g * g + (2 + (255 - m) / 256) * l * l; if (x < d) { d = x; best = c[0] } }); return best;
  };
})();
