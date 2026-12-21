/* Oorvani storefront script: shared by every page */
(function(){
  var body=document.body,R=body.dataset.root||'';
  var PRODUCTS=(window.OORVANI_PRODUCTS&&window.OORVANI_PRODUCTS.length)?window.OORVANI_PRODUCTS:[{"id": "aarna-purple-chikankari-kurta-set", "n": "Aarna Purple Chikankari Kurta Set", "c": "New Arrivals", "cs": "new-arrivals", "p": 2490, "m": 3590, "i": "Prouct%20Image/high-end-editorial-fashion-photograph-for.jpg", "i2": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "h": "product/aarna-purple-chikankari-kurta-set", "col": [{"n": "Plum", "hex": "#5B2A6E"}, {"n": "Ivory", "hex": "#EFE4CE"}, {"n": "Sage", "hex": "#9CAF98"}], "sz": ["S", "M", "L", "XL", "XXL"], "a": "P", "b": "K"}, {"id": "rani-burgundy-zari-silk-saree", "n": "Rani Burgundy Zari Silk Saree", "c": "New Arrivals", "cs": "new-arrivals", "p": 4490, "m": 6490, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "i2": "Prouct%20Image/vertical-editorial-still-life-photograph-of.jpg", "h": "product/rani-burgundy-zari-silk-saree", "col": [{"n": "Burgundy", "hex": "#7A1F4B"}, {"n": "Navy", "hex": "#243B6B"}, {"n": "Mustard", "hex": "#C99A2E"}], "sz": [], "a": "S", "b": "R"}, {"id": "meher-olive-embroidered-co-ord-set", "n": "Meher Olive Embroidered Co-ord Set", "c": "New Arrivals", "cs": "new-arrivals", "p": 2790, "m": 3990, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "i2": "Prouct%20Image/high-end-editorial-fashion-photograph-for.jpg", "h": "product/meher-olive-embroidered-co-ord-set", "col": [], "sz": ["XS", "S", "M", "L", "XL", "XXL"], "a": "C", "b": "P"}, {"id": "noor-ivory-bloom-printed-kurta-with-dupatta", "n": "Noor Ivory Bloom Printed Kurta with Dupatta", "c": "New Arrivals", "cs": "new-arrivals", "p": 1890, "m": 2790, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "i2": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "h": "product/noor-ivory-bloom-printed-kurta-with-dupatta", "col": [{"n": "Ivory", "hex": "#EFE4CE"}, {"n": "Rust", "hex": "#A9532A"}], "sz": ["S", "M", "L", "XL", "XXL"], "a": "K", "b": "S"}, {"id": "noor-ivory-bloom-kurta", "n": "Noor Ivory Bloom Kurta", "c": "Kurtas", "cs": "kurtas", "p": 1890, "m": 2790, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "i2": "Prouct%20Image/vertical-editorial-still-life-photograph-of.jpg", "h": "product/noor-ivory-bloom-kurta", "col": [{"n": "Ivory", "hex": "#EFE4CE"}, {"n": "Sage", "hex": "#9CAF98"}, {"n": "Rust", "hex": "#A9532A"}], "sz": ["S", "M", "L", "XL", "XXL"], "a": "K", "b": "R"}, {"id": "ishani-plum-block-print-kurta", "n": "Ishani Plum Block Print Kurta", "c": "Kurtas", "cs": "kurtas", "p": 1590, "m": 2290, "i": "Prouct%20Image/high-end-editorial-fashion-photograph-for.jpg", "i2": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "h": "product/ishani-plum-block-print-kurta", "col": [], "sz": ["S", "M", "L", "XL", "XXL"], "a": "P", "b": "K"}, {"id": "utsav-handblock-cotton-kurta", "n": "Utsav Handblock Cotton Kurta", "c": "Kurtas", "cs": "kurtas", "p": 1290, "m": 1890, "i": "Prouct%20Image/vertical-editorial-still-life-photograph-of.jpg", "i2": "Prouct%20Image/high-end-editorial-fashion-photograph-for.jpg", "h": "product/utsav-handblock-cotton-kurta", "col": [{"n": "Plum", "hex": "#5B2A6E"}, {"n": "Navy", "hex": "#243B6B"}], "sz": ["XS", "S", "M", "L", "XL", "XXL"], "a": "R", "b": "P"}, {"id": "kavya-ivory-straight-kurta", "n": "Kavya Ivory Straight Kurta", "c": "Kurtas", "cs": "kurtas", "p": 1490, "m": 2190, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "i2": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "h": "product/kavya-ivory-straight-kurta", "col": [], "sz": ["S", "M", "L", "XL", "XXL"], "a": "K", "b": "S"}, {"id": "meher-olive-co-ord-set", "n": "Meher Olive Co-ord Set", "c": "Co-ords", "cs": "co-ords", "p": 2790, "m": 3990, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "i2": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "h": "product/meher-olive-co-ord-set", "col": [], "sz": ["XS", "S", "M", "L", "XL", "XXL"], "a": "C", "b": "K"}, {"id": "tara-sage-linen-co-ord-set", "n": "Tara Sage Linen Co-ord Set", "c": "Co-ords", "cs": "co-ords", "p": 2990, "m": 4290, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "i2": "Prouct%20Image/high-end-editorial-fashion-photograph-for.jpg", "h": "product/tara-sage-linen-co-ord-set", "col": [{"n": "Sage", "hex": "#9CAF98"}, {"n": "Olive", "hex": "#6B6F3A"}, {"n": "Ivory", "hex": "#EFE4CE"}], "sz": ["S", "M", "L", "XL", "XXL"], "a": "C", "b": "P"}, {"id": "zoya-rust-cotton-co-ord-set", "n": "Zoya Rust Cotton Co-ord Set", "c": "Co-ords", "cs": "co-ords", "p": 2590, "m": 3690, "i": "Prouct%20Image/vertical-editorial-still-life-photograph-of.jpg", "i2": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "h": "product/zoya-rust-cotton-co-ord-set", "col": [{"n": "Rust", "hex": "#A9532A"}, {"n": "Mustard", "hex": "#C99A2E"}], "sz": ["S", "M", "L", "XL", "XXL"], "a": "R", "b": "C"}, {"id": "anaya-olive-kurta-palazzo-set", "n": "Anaya Olive Kurta Palazzo Set", "c": "Co-ords", "cs": "co-ords", "p": 2390, "m": 3490, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "i2": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "h": "product/anaya-olive-kurta-palazzo-set", "col": [], "sz": ["S", "M", "L", "XL", "XXL"], "a": "C", "b": "S"}, {"id": "rani-burgundy-zari-saree", "n": "Rani Burgundy Zari Saree", "c": "Sarees", "cs": "sarees", "p": 4490, "m": 6490, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "i2": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "h": "product/rani-burgundy-zari-saree", "col": [{"n": "Burgundy", "hex": "#7A1F4B"}, {"n": "Navy", "hex": "#243B6B"}, {"n": "Olive", "hex": "#6B6F3A"}], "sz": [], "a": "S", "b": "C"}, {"id": "mohini-magenta-banarasi-saree", "n": "Mohini Magenta Banarasi Saree", "c": "Sarees", "cs": "sarees", "p": 5290, "m": 7590, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "i2": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "h": "product/mohini-magenta-banarasi-saree", "col": [], "sz": [], "a": "S", "b": "K"}, {"id": "devika-wine-silk-blend-saree", "n": "Devika Wine Silk Blend Saree", "c": "Sarees", "cs": "sarees", "p": 3790, "m": 5490, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "i2": "Prouct%20Image/vertical-editorial-still-life-photograph-of.jpg", "h": "product/devika-wine-silk-blend-saree", "col": [{"n": "Maroon", "hex": "#6E1A26"}, {"n": "Plum", "hex": "#5B2A6E"}], "sz": [], "a": "S", "b": "R"}, {"id": "padma-maroon-woven-border-saree", "n": "Padma Maroon Woven Border Saree", "c": "Sarees", "cs": "sarees", "p": 4190, "m": 5990, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "i2": "Prouct%20Image/high-end-editorial-fashion-photograph-for.jpg", "h": "product/padma-maroon-woven-border-saree", "col": [], "sz": [], "a": "S", "b": "P"}, {"id": "utsav-everyday-kurta-combo", "n": "Utsav Everyday Kurta Combo", "c": "Sale", "cs": "sale", "p": 1190, "m": 2390, "i": "Prouct%20Image/vertical-editorial-still-life-photograph-of.jpg", "i2": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "h": "product/utsav-everyday-kurta-combo", "col": [], "sz": ["S", "M", "L", "XL", "XXL"], "a": "R", "b": "K"}, {"id": "sneha-ivory-cotton-kurta", "n": "Sneha Ivory Cotton Kurta", "c": "Sale", "cs": "sale", "p": 990, "m": 1990, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "i2": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "h": "product/sneha-ivory-cotton-kurta", "col": [{"n": "Ivory", "hex": "#EFE4CE"}, {"n": "Sage", "hex": "#9CAF98"}], "sz": ["S", "M", "L", "XL", "XXL"], "a": "K", "b": "S"}, {"id": "riya-plum-festive-kurta-set", "n": "Riya Plum Festive Kurta Set", "c": "Sale", "cs": "sale", "p": 1690, "m": 3290, "i": "Prouct%20Image/high-end-editorial-fashion-photograph-for.jpg", "i2": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "h": "product/riya-plum-festive-kurta-set", "col": [], "sz": ["XS", "S", "M", "L", "XL", "XXL"], "a": "P", "b": "C"}, {"id": "leela-olive-casual-co-ord", "n": "Leela Olive Casual Co-ord", "c": "Sale", "cs": "sale", "p": 1490, "m": 2990, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "i2": "Prouct%20Image/high-end-editorial-fashion-photograph-for.jpg", "h": "product/leela-olive-casual-co-ord", "col": [], "sz": [], "a": "C", "b": "P"}];
  var BY={};PRODUCTS.forEach(function(p){BY[p.id]=p});
  /* pieces in stock for one colour + size (variants), or the product total for older products */
  function avail(id,color,size){var p=BY[id];if(!p)return 0;
    if(p.v&&p.v.length){var n=0;p.v.forEach(function(v){if(v[0]===(color||'')&&v[1]===(size||''))n=v[2]});return n}
    return p.st==null?99:p.st}
  var noteT;function note(m){var e=document.getElementById('stock-note');if(!e){e=document.createElement('div');e.id='stock-note';e.setAttribute('role','status');document.body.appendChild(e)}
    e.textContent=m;e.classList.add('show');clearTimeout(noteT);noteT=setTimeout(function(){e.classList.remove('show')},3600)}
  var ARROW="<svg class=\"arr\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M5 12h14M13 6l6 6-6 6\"/></svg>";
  var $=function(id){return document.getElementById(id)};
  var inr=function(n){return '\u20B9'+Number(n).toLocaleString('en-IN')};
  var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
  var img=function(p){return /^https?:/.test(p)?p:R+p};

  /* ---------- backend API + Clerk (config comes from window.OORVANI, set in app/layout.jsx) ---------- */
  var CFG=window.OORVANI||{},API=String(CFG.api||'').replace(/\/$/,'');
  var clerkP=null;
  /* Loads Clerk's browser SDK from your Clerk frontend host. Resolves null when no publishable key is set (guest mode). */
  function loadClerk(){
    if(!CFG.clerkKey)return Promise.resolve(null);
    if(clerkP)return clerkP;
    clerkP=new Promise(function(res){
      var host;try{host=atob(CFG.clerkKey.split('_')[2]).replace(/\$$/,'')}catch(e){res(null);return}
      var s=document.createElement('script');s.async=true;s.crossOrigin='anonymous';s.setAttribute('data-clerk-publishable-key',CFG.clerkKey);
      s.src='https://'+host+'/npm/@clerk/clerk-js@5/dist/clerk.browser.js';
      s.onload=function(){window.Clerk.load().then(function(){res(window.Clerk)}).catch(function(){res(null)})};
      s.onerror=function(){res(null)};document.head.appendChild(s);
    });
    return clerkP;
  }
  function authToken(){return loadClerk().then(function(c){return c&&c.session?c.session.getToken():null}).catch(function(){return null})}
  /* Price for a product at a chosen size (falls back to the base price). */
  function px(p,size){var s=p&&p.sp&&p.sp.filter(function(x){return x[0]===size})[0];return s&&s[1]>0?{p:s[1],m:s[2]||p.m}:{p:p?p.p:0,m:p?p.m:0}}
  function api(path,opt){
    opt=opt||{};
    return authToken().then(function(t){
      var h={'Content-Type':'application/json'};if(t)h.Authorization='Bearer '+t;
      return fetch(API+path,{cache:'no-store',method:opt.method||'GET',headers:h,body:opt.body?JSON.stringify(opt.body):undefined});
    }).then(function(r){return r.json().catch(function(){return {}}).then(function(j){if(!r.ok)throw new Error(j.error||'Request failed');return j})},
      function(){throw new Error('Could not reach the server. Please try again in a moment.')});
  }
  function loadScript(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
  /* Maps an order from the API to the shape the confirmation / account / invoice pages already render. */
  function localOrder(s){
    return {id:s.orderId,date:s.createdAt,status:(s.status||'confirmed').replace(/^./,function(c){return c.toUpperCase()}),
      items:s.items.map(function(i){var p=BY[i.slug]||{};return {id:i.slug,n:i.name,i:p.i,h:p.h,p:i.price,m:i.mrp,q:i.qty,color:i.color,size:i.size}}),
      total:s.total,address:s.address,pay:s.payMethod==='cod'?'cod':'upi',payStatus:s.payStatus};
  }
  /* Header account icon: signed-out visitors get Clerk's sign-in popup, signed-in ones go to /account. */
  var acctLink=document.querySelector('.icons a[href$="/account"]');
  if(CFG.clerkKey&&acctLink){
    loadClerk().then(function(c){
      if(!c||!c.user||!c.user.imageUrl)return;
      acctLink.innerHTML='<img src="'+esc(c.user.imageUrl)+'" alt="My account" style="width:28px;height:28px;border-radius:50%;object-fit:cover;display:block">';
    });
    acctLink.addEventListener('click',function(e){var c=window.Clerk&&window.Clerk.loaded?window.Clerk:null;
      if(c&&!c.user){e.preventDefault();c.openSignIn({forceRedirectUrl:location.origin+R+'account'})}});
  }

  /* ---------- tiny storage helpers (localStorage, safe if blocked) ---------- */
  function load(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
  function save(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
  var cart=load('oorvani_cart',[]),wish=load('oorvani_wish',[]);

  /* ---------- panels: menu | search | cart | wish ---------- */
  var panels={menu:$('drawer'),search:$('search-panel'),cart:$('cart-drawer'),wish:$('wish-drawer')};
  var burger=$('burger'),current=null,lastFocus=null;
  function setPanel(name){
    if(name===current)name=null;
    if(name&&!current)lastFocus=document.activeElement;
    current=name;
    Object.keys(panels).forEach(function(k){
      if(!panels[k])return;
      body.classList.toggle('panel-'+k,k===name);
      panels[k].setAttribute('aria-hidden',k!==name);
    });
    burger.setAttribute('aria-expanded',name==='menu');
    burger.setAttribute('aria-label',name==='menu'?'Close menu':'Open menu');
    if(name==='search')setTimeout(function(){$('sp-input').focus()},350);
    if(!name&&lastFocus&&lastFocus.focus)lastFocus.focus({preventScroll:true});
  }
  window.oorvaniPanel=setPanel;
  burger.addEventListener('click',function(){setPanel('menu')});
  $('open-search').addEventListener('click',function(){setPanel('search')});
  $('open-cart').addEventListener('click',function(){setPanel('cart')});
  $('open-wish').addEventListener('click',function(){setPanel('wish')});
  ['close-search','close-cart','close-wish','overlay'].forEach(function(id){var e=$(id);if(e)e.addEventListener('click',function(){setPanel(null)})});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&current)setPanel(null)});
  document.addEventListener('click',function(e){if(e.target.closest('#drawer a,[data-close]'))setPanel(null)});
  window.addEventListener('resize',function(){if(current==='menu'&&window.innerWidth>900)setPanel(null)});

  /* ---------- search ---------- */
  var list=$('sp-list'),label=$('sp-label'),input=$('sp-input');
  function renderSearch(q){
    q=(q||'').trim().toLowerCase();
    var pop=['rani-burgundy-zari-silk-saree','meher-olive-co-ord-set','noor-ivory-bloom-kurta','utsav-everyday-kurta-combo'].map(function(i){return BY[i]}).filter(Boolean);
    var res=q?PRODUCTS.filter(function(p){return (p.n+' '+p.c).toLowerCase().indexOf(q)>-1}):pop;
    label.textContent=q?(res.length?res.length+' result'+(res.length>1?'s':''):'No results'):'Popular right now';
    if(!res.length){list.innerHTML='<p class="sp-empty">Nothing matched. Try Kurtas, Co-ords or Sarees.</p>';return}
    list.innerHTML=res.slice(0,8).map(function(p){
      return '<a class="sp-item" href="'+R+p.h+'"><img src="'+img(p.i)+'" alt=""><span><strong>'+esc(p.n)+'</strong><small>'+p.c+' &middot; '+inr(p.p)+'</small></span>'+ARROW+'</a>';
    }).join('');
  }
  input.addEventListener('input',function(){renderSearch(input.value)});
  document.querySelectorAll('.sp-chips button').forEach(function(b){b.addEventListener('click',function(){input.value=b.dataset.q;renderSearch(b.dataset.q);input.focus()})});
  renderSearch('');

  /* ---------- wishlist (toggle hearts + drawer) ---------- */
  function inWish(id){return wish.indexOf(id)>-1}
  function syncHearts(){
    document.querySelectorAll('[data-wish]').forEach(function(b){
      var on=inWish(b.dataset.wish);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);
      b.setAttribute('aria-label',on?'Remove from wishlist':'Add to wishlist');
      var t=b.querySelector('.wl-text');if(t)t.textContent=on?'Saved to wishlist':'Add to wishlist';
    });
    var c=$('wish-count');c.textContent=wish.length;c.hidden=!wish.length;
  }
  function toggleWish(id){
    var i=wish.indexOf(id);if(i>-1)wish.splice(i,1);else wish.push(id);
    save('oorvani_wish',wish);syncHearts();renderWish();
  }
  function renderWish(){
    var bodyEl=$('wd-body');
    if(!wish.length){
      bodyEl.innerHTML='<div class="cd-empty"><i><svg viewBox="0 0 24 24"><path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z"/></svg></i><h3>Your wishlist is empty</h3><p>Tap the heart on any piece you love and it will wait for you here.</p><a class="btn" href="'+R+'#new-arrivals" data-close>Explore the collection '+ARROW+'</a></div>';return;
    }
    bodyEl.innerHTML=wish.map(function(id){var p=BY[id];if(!p)return '';
      return '<div class="cd-item"><a href="'+R+p.h+'"><img src="'+img(p.i)+'" alt=""></a><div class="cd-info"><a href="'+R+p.h+'"><strong>'+esc(p.n)+'</strong></a>'+
        '<small>'+p.c+'</small><div class="cd-row"><span class="cd-price">'+inr(p.p)+' <s class="mrp">'+inr(p.m)+'</s></span></div>'+
        '<div class="wd-actions"><a class="link-s" href="'+R+p.h+'">'+((p.col.length||p.sz.length)?'Choose options':'View product')+'</a><button class="cd-remove" type="button" data-wrm="'+id+'">Remove</button></div></div></div>';
    }).join('');
  }
  $('wd-body').addEventListener('click',function(e){var b=e.target.closest('[data-wrm]');if(b)toggleWish(b.dataset.wrm)});
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-wish]');if(!b)return;
    e.preventDefault();e.stopPropagation();toggleWish(b.dataset.wish);
    b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');
  });

  /* ---------- bag ---------- */
  function key(it){return it.id+'|'+(it.color||'')+'|'+(it.size||'')}
  function addToBag(id,opts,qty){
    var p=BY[id];if(!p)return;
    var it={id:id,color:opts.color||'',size:opts.size||'',qty:qty||1};
    var f=cart.filter(function(x){return key(x)===key(it)})[0],max=Math.min(10,avail(id,it.color,it.size)),have=f?f.qty:0,add=Math.min(it.qty,max-have);
    if(add<1){note(max<1?'Sorry, this piece is sold out.':'Your bag already has all '+max+' available.');return false}
    if(add<it.qty)note('Only '+max+' available. Added '+add+' to your bag.');
    if(f)f.qty=have+add;else{it.qty=add;cart.push(it)}
    save('oorvani_cart',cart);renderBag();
  }
  window.oorvaniAdd=addToBag;
  function renderBag(){
    var count=cart.reduce(function(a,b){return a+b.qty},0);
    var sub=cart.reduce(function(a,b){var p=BY[b.id];return a+(p?px(p,b.size).p*b.qty:0)},0);
    var cc=$('cart-count');cc.textContent=count;cc.hidden=!count;
    $('open-cart').setAttribute('aria-label','Open bag, '+count+' items');
    $('cd-sub').textContent=inr(sub);$('cd-foot').hidden=!count;
    if(!count){
      $('cd-body').innerHTML='<div class="cd-empty"><i><svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg></i><h3>Your bag is feeling light</h3><p>Discover pieces made for everyday and every occasion.</p><a class="btn" href="'+R+'#new-arrivals" data-close>Explore the collection '+ARROW+'</a></div>';return;
    }
    $('cd-body').innerHTML=cart.map(function(it,k){var p=BY[it.id];if(!p)return '';
      var meta=[it.color,it.size?'Size '+it.size:''].filter(Boolean).join(' · ')||'Free size';
      return '<div class="cd-item"><a href="'+R+p.h+'"><img src="'+img(p.i)+'" alt=""></a><div class="cd-info"><a href="'+R+p.h+'"><strong>'+esc(p.n)+'</strong></a><small>'+meta+'</small>'+
        '<div class="cd-row"><div class="qty"><button type="button" data-k="'+k+'" data-d="-1" aria-label="Decrease">&minus;</button><span>'+it.qty+'</span><button type="button" data-k="'+k+'" data-d="1" aria-label="Increase">+</button></div><span class="cd-price">'+inr(px(p,it.size).p*it.qty)+'</span></div>'+
        '<button class="cd-remove" type="button" data-k="'+k+'" data-d="0">Remove</button></div></div>';
    }).join('');
  }
  $('cd-body').addEventListener('click',function(e){
    var b=e.target.closest('button[data-k]');if(!b)return;
    var k=+b.dataset.k,d=+b.dataset.d;
    if(d===0)cart.splice(k,1);else{var c0=cart[k],mx=Math.min(10,avail(c0.id,c0.color,c0.size));
      if(d>0&&c0.qty>=mx)note(mx<1?'Sorry, this piece is sold out.':'Only '+mx+' available in this colour and size.');
      c0.qty=Math.min(mx>0?mx:c0.qty,c0.qty+d);if(c0.qty<1)cart.splice(k,1)}
    save('oorvani_cart',cart);renderBag();
  });
  window.addEventListener('storage',function(){cart=load('oorvani_cart',[]);wish=load('oorvani_wish',[]);renderBag();renderWish();syncHearts()});
  renderBag();renderWish();syncHearts();

  /* ---------- product page ---------- */
  var pdp=$('pdp');
  if(pdp){
    var P=BY[pdp.dataset.id],sel={color:'',size:''},qty=1;
    var msg=$('pdp-msg'),needs=function(){return (P.col.length&&!sel.color)?'colour':(P.sz.length&&!sel.size)?'size':''};
    /* stock per colour + size: unavailable options are greyed out and cannot be chosen */
    var V=P.v||[],stockEl=document.createElement('p');stockEl.className='pdp-stock';stockEl.id='pdp-stock';msg.parentNode.insertBefore(stockEl,msg);
    var sum=function(c,z){var n=0;V.forEach(function(v){if((c==null||v[0]===c)&&(z==null||v[1]===z))n+=v[2]});return n};
    var stockOf=function(){return V.length?sum(P.col.length?sel.color:'',P.sz.length?sel.size:''):(P.st==null?99:P.st)};
    function refresh(){
      if(!V.length)return;
      document.querySelectorAll('[data-size]').forEach(function(b){var no=sum(sel.color||null,b.dataset.size)<1,gone=sum(null,b.dataset.size)<1;b.classList.toggle('sold',no);b.disabled=gone;b.setAttribute('aria-disabled',gone);if(no&&sel.size===b.dataset.size){sel.size='';$('sel-size').textContent='Select';b.classList.remove('on');b.setAttribute('aria-checked',false)}});
      document.querySelectorAll('[data-color]').forEach(function(b){var no=sum(b.dataset.color,sel.size||null)<1,gone=sum(b.dataset.color,null)<1;b.classList.toggle('sold',no);b.disabled=gone;b.setAttribute('aria-disabled',gone);if(no&&sel.color===b.dataset.color){sel.color='';$('sel-color').textContent='Select';b.classList.remove('on');b.setAttribute('aria-checked',false)}});
      var all=sum(null,null)<1;['add-bag','buy-now'].forEach(function(id){var e=$(id);if(e){e.disabled=all;if(all&&id==='add-bag')e.textContent='Sold out'}});
      var n=needs()?null:stockOf();stockEl.textContent=all?'This piece is sold out.':n===null?'':n<1?'Sold out in this colour and size.':n<=5?'Only '+n+' left.':'';
      if(n!==null&&qty>Math.max(1,n)){qty=Math.max(1,Math.min(10,n));$('pdp-qty').textContent=qty}
    }
    /* gallery: swipe / arrows / thumbnails / dots all stay in sync */
    var track=$('g-track'),slidesN=track.children.length,cur=0;
    function go(i,smooth){i=Math.max(0,Math.min(slidesN-1,i));track.scrollTo({left:i*track.clientWidth,behavior:smooth===false?'auto':'smooth'})}
    function mark(i){cur=i;document.querySelectorAll('[data-thumb]').forEach(function(x,k){x.classList.toggle('on',k===i)});document.querySelectorAll('[data-dot]').forEach(function(x,k){x.classList.toggle('on',k===i)});
      document.querySelector('.g-arrow.prev').disabled=i===0;document.querySelector('.g-arrow.next').disabled=i===slidesN-1}
    var raf;track.addEventListener('scroll',function(){cancelAnimationFrame(raf);raf=requestAnimationFrame(function(){mark(Math.round(track.scrollLeft/track.clientWidth))})},{passive:true});
    document.querySelectorAll('[data-thumb]').forEach(function(t,k){t.addEventListener('click',function(){go(k)})});
    document.querySelectorAll('[data-dot]').forEach(function(t,k){t.addEventListener('click',function(){go(k)})});
    document.querySelector('.g-arrow.prev').addEventListener('click',function(e){e.stopPropagation();go(cur-1)});
    document.querySelector('.g-arrow.next').addEventListener('click',function(e){e.stopPropagation();go(cur+1)});
    window.addEventListener('resize',function(){go(cur,false)});mark(0);
    document.querySelectorAll('[data-color]').forEach(function(b){b.addEventListener('click',function(){
      sel.color=b.dataset.color;$('sel-color').textContent=sel.color;
      document.querySelectorAll('[data-color]').forEach(function(x){x.classList.toggle('on',x===b);x.setAttribute('aria-checked',x===b)});msg.textContent='';refresh();
    })});
    document.querySelectorAll('[data-size]').forEach(function(b){b.addEventListener('click',function(){
      sel.size=b.dataset.size;$('sel-size').textContent=sel.size;
      var pp=document.querySelector('.pdp-price');if(pp){var q=px(P,sel.size),sp=pp.querySelectorAll('span,s');if(sp[0])sp[0].textContent=inr(q.p);if(sp[1])sp[1].textContent=inr(q.m);if(sp[2]){sp[2].textContent=q.m>q.p?Math.round((q.m-q.p)/q.m*100)+'% off':''}}
      document.querySelectorAll('[data-size]').forEach(function(x){x.classList.toggle('on',x===b);x.setAttribute('aria-checked',x===b)});msg.textContent='';refresh();
    })});
    document.querySelectorAll('[data-q]').forEach(function(b){b.addEventListener('click',function(){qty=Math.max(1,Math.min(10,needs()?10:stockOf(),qty+(+b.dataset.q)));$('pdp-qty').textContent=qty})});
    function add(go){
      var n=needs();if(n){msg.textContent='Please choose a '+n+'.';msg.className='pdp-msg err';return false}
      var inb=0;cart.forEach(function(x){if(x.id===P.id&&x.color===(sel.color||'')&&x.size===(sel.size||''))inb+=x.qty});
      if(!go&&stockOf()-inb<qty){msg.textContent=stockOf()-inb<1?'You already have all '+stockOf()+' available in your bag.':'You have '+inb+' in your bag. Only '+(stockOf()-inb)+' more available.';msg.className='pdp-msg err';return false}
      if(V.length&&stockOf()<qty){msg.textContent=stockOf()<1?'That colour and size is sold out.':'Only '+stockOf()+' left in that colour and size.';msg.className='pdp-msg err';return false}
      msg.textContent='';
      if(go){try{sessionStorage.setItem('oorvani_buynow',JSON.stringify({id:P.id,color:sel.color,size:sel.size,qty:qty}))}catch(e){}location.href=R+'checkout?buy=1';return true}
      addToBag(P.id,sel,qty);setPanel('cart');return true;
      return true;
    }
    /* zoom: hover-magnify on desktop, click / tap to open a pan-and-zoom viewer */
    var gm=$('g-main');
    gm.addEventListener('mousemove',function(e){if(!matchMedia('(hover:hover)').matches)return;var im=track.children[cur].firstElementChild,r=gm.getBoundingClientRect();
      im.style.transformOrigin=((e.clientX-r.left)/r.width*100)+'% '+((e.clientY-r.top)/r.height*100)+'%'});
    var lb=document.createElement('div');lb.className='lightbox';lb.hidden=true;
    lb.innerHTML='<button type="button" class="lb-close" aria-label="Close">&times;</button><button type="button" class="lb-nav lb-prev" aria-label="Previous image">&#8249;</button><button type="button" class="lb-nav lb-next" aria-label="Next image">&#8250;</button><div class="lb-stage"><img alt=""></div><p class="lb-hint">Tap the image to zoom. Scroll or drag to move around.</p>';
    document.body.appendChild(lb);
    var lbi=lb.querySelector('img'),stage=lb.querySelector('.lb-stage');
    var lbIdx=0,lbp=lb.querySelector('.lb-prev'),lbn=lb.querySelector('.lb-next');
    function showLb(i){lbIdx=Math.max(0,Math.min(slidesN-1,i));var im=track.children[lbIdx].firstElementChild;lbi.src=im.src;lbi.alt=im.alt;stage.scrollTo(0,0);lbp.disabled=lbIdx===0;lbn.disabled=lbIdx===slidesN-1;go(lbIdx,false)}
    lbp.addEventListener('click',function(e){e.stopPropagation();showLb(lbIdx-1)});lbn.addEventListener('click',function(e){e.stopPropagation();showLb(lbIdx+1)});
    document.addEventListener('keydown',function(e){if(lb.hidden)return;if(e.key==='ArrowLeft')showLb(lbIdx-1);if(e.key==='ArrowRight')showLb(lbIdx+1)});
    function openLb(){showLb(cur);lb.hidden=false;lb.classList.remove('z');body.classList.add('lb-open');lb.querySelector('.lb-close').focus()}
    function closeLb(){lb.hidden=true;body.classList.remove('lb-open')}
    gm.addEventListener('click',function(e){if(e.target.closest('.g-arrow,.g-dots'))return;openLb()});
    lbi.addEventListener('click',function(e){var z=lb.classList.toggle('z');if(z){var r=lbi.getBoundingClientRect();var fx=(e.clientX-r.left)/r.width,fy=(e.clientY-r.top)/r.height;
      requestAnimationFrame(function(){stage.scrollLeft=fx*stage.scrollWidth-stage.clientWidth/2;stage.scrollTop=fy*stage.scrollHeight-stage.clientHeight/2})}});
    lb.querySelector('.lb-close').addEventListener('click',closeLb);
    lb.addEventListener('click',function(e){if(e.target===lb||e.target===stage)closeLb()});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!lb.hidden)closeLb()});
    refresh();
    $('add-bag').addEventListener('click',function(){add(false)});
    $('buy-now').addEventListener('click',function(){add(true)});
  }

  /* ---------- checkout ---------- */
  /* Modes: default = whole bag; ?buy=1 = only the "Buy now" product (bag untouched). */
  var co=$('checkout');
  function readBuyNow(){try{return JSON.parse(sessionStorage.getItem('oorvani_buynow'))}catch(e){return null}}
  if(co){
    var buyMode=/[?&]buy=1/.test(location.search),bn=buyMode?readBuyNow():null;
    var lines=(buyMode&&bn)?[bn]:cart.slice();
    var trimmed=false;
    lines.forEach(function(l){l.on=true;var m=Math.min(10,avail(l.id,l.color,l.size));if(m<1){l.on=false;l.out=true}else if(l.qty>m){l.qty=m;trimmed=true}});
    if(!buyMode)save('oorvani_cart',cart);
    /* Placing an order needs a signed-in customer (the bag works for guests). */
    function openSign(c){c.openSignIn({forceRedirectUrl:location.href,signUpForceRedirectUrl:location.href})}
    if(CFG.clerkKey){
      var fm0=$('co-form'),gate=document.createElement('div');
      gate.setAttribute('style','background:#f4efe6;border:1px solid #432F81;border-radius:12px;padding:16px;margin-bottom:16px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap');
      gate.innerHTML='<div><strong>Sign in to place your order</strong><div style="font-size:.9rem;margin-top:2px">Your bag is saved. Sign in or create an account to continue.</div></div><button class="btn" type="button" id="co-signin">Sign in</button>';
      fm0.insertBefore(gate,fm0.firstChild);
      $('co-signin').onclick=function(){loadClerk().then(function(c){if(c)openSign(c)})};
      loadClerk().then(function(c){
        if(!(c&&c.user))return;
        gate.hidden=true;var el=fm0.elements,u=c.user;
        if(el.name&&!el.name.value&&u.fullName)el.name.value=u.fullName;
        if(el.email&&!el.email.value&&u.primaryEmailAddress)el.email.value=u.primaryEmailAddress.emailAddress;
      });
    }
    var sumEl=$('co-items'),total=0;
    function renderSummary(){
      if(!lines.length){co.classList.add('is-empty');return}
      sumEl.innerHTML=lines.map(function(it,k){var p=BY[it.id];if(!p)return '';
        var meta=[it.color,it.size?'Size '+it.size:''].filter(Boolean).join(' · ')||'Free size';
        return '<div class="sum-item'+(it.on?'':' off')+'"><label class="sum-check" title="Include in this order"><input type="checkbox" data-sel="'+k+'"'+(it.on?' checked':'')+' aria-label="Include '+esc(p.n)+'"></label>'+
          '<a class="sum-img" href="'+R+p.h+'"><img src="'+img(p.i)+'" alt=""><b>'+it.qty+'</b></a><div><a href="'+R+p.h+'"><strong>'+esc(p.n)+'</strong></a><small>'+meta+'</small></div><span>'+(it.out?'<em style="color:#A9360A">Sold out</em>':inr(px(p,it.size).p*it.qty))+'</span></div>';
      }).join('');
      calc();
    }
    function calc(){
      total=lines.reduce(function(a,b){var p=BY[b.id];return a+(b.on&&p?px(p,b.size).p*b.qty:0)},0);
      $('co-sub').textContent=inr(total);$('co-total').textContent=inr(total);
      var n=lines.filter(function(l){return l.on}).length;$('co-count').textContent=n+' of '+lines.length+' selected';
    }
    sumEl.addEventListener('change',function(e){var c=e.target.closest('[data-sel]');if(!c)return;lines[+c.dataset.sel].on=c.checked;c.closest('.sum-item').classList.toggle('off',!c.checked);calc()});
    renderSummary();
    if(trimmed)$('co-err').textContent='Some quantities were reduced to what is in stock.';
    var addr=load('oorvani_address',null),form=$('co-form');
    function fill(a){Object.keys(a).forEach(function(k){var f=form.elements[k];if(!f)return;
      if(f.length&&f[0]&&f[0].type==='radio'){[].forEach.call(f,function(r){r.checked=r.value===a[k]})}else f.value=a[k]})}
    if(addr){fill(addr);$('saved-note').hidden=false}
    $('use-new').addEventListener('click',function(){form.reset();$('saved-note').hidden=true;try{localStorage.removeItem('oorvani_address')}catch(e){}});
    document.querySelectorAll('input[name=pay]').forEach(function(r){r.addEventListener('change',function(){
      document.querySelectorAll('.pay-note').forEach(function(n){n.hidden=n.dataset.for!==r.value});
      document.querySelectorAll('.pay-opt').forEach(function(o){o.classList.toggle('on',o.contains(r)&&r.checked)});
    })});
    form.addEventListener('submit',function(e){
      e.preventDefault();var f=form.elements,err=$('co-err');err.textContent='';
      if(CFG.clerkKey&&!(window.Clerk&&window.Clerk.user)){err.textContent='Please sign in to place your order.';loadClerk().then(function(c){if(c)openSign(c)});return}
      var chosen=lines.filter(function(l){return l.on});
      if(!chosen.length){err.textContent='Select at least one item to place the order.';return}
      for(var q=0;q<chosen.length;q++){var cm=avail(chosen[q].id,chosen[q].color,chosen[q].size),cp=BY[chosen[q].id];if(cm<chosen[q].qty){err.textContent=(cp?cp.n:'An item')+(cm<1?' is sold out.':': only '+cm+' left in that colour and size.')+' Please update your bag.';return}}
      if(!/^[6-9]\d{9}$/.test(f.phone.value.trim())){err.textContent='Enter a valid 10-digit mobile number.';f.phone.focus();return}
      if(!/^\d{6}$/.test(f.pin.value.trim())){err.textContent='Enter a valid 6-digit PIN code.';f.pin.focus();return}
      var a={name:f.name.value.trim(),phone:f.phone.value.trim(),email:f.email.value.trim(),line1:f.line1.value.trim(),line2:f.line2.value.trim(),city:f.city.value.trim(),state:f.state.value.trim(),pin:f.pin.value.trim(),type:f.type.value};
      if(f.save.checked)save('oorvani_address',a);
      var order={id:'OV'+Date.now().toString().slice(-8),date:new Date().toISOString(),status:'Confirmed',
        items:chosen.map(function(it){var p=BY[it.id];return {id:p.id,n:p.n,i:p.i,h:p.h,p:px(p,it.size).p,m:px(p,it.size).m,q:it.qty,color:it.color,size:it.size}}),
        total:total,address:a,pay:f.pay.value};
      var btn=form.querySelector('[type=submit]'),btxt=btn.textContent;
      function reset(){btn.disabled=false;btn.textContent=btxt}
      function finish(s){
        var order=localOrder(s);
        var orders=load('oorvani_orders',[]);orders.unshift(order);save('oorvani_orders',orders);
        save('oorvani_last_order',order);
        if(buyMode){try{sessionStorage.removeItem('oorvani_buynow')}catch(e){}}
        else{var keep=cart.filter(function(c){return !chosen.some(function(l){return key(l)===key(c)})});cart=keep;save('oorvani_cart',cart)}
        location.href=R+'order-confirmation';
      }
      btn.disabled=true;btn.textContent='Placing your order...';
      /* The server re-prices every line from the database, so only ids, options and quantities are sent. */
      api('/api/orders',{method:'POST',body:{pay:f.pay.value==='cod'?'cod':'online',address:a,
        items:chosen.map(function(it){return {id:it.id,color:it.color,size:it.size,qty:it.qty}})}})
      .then(function(res){
        if(!res.razorpay)return finish(res.order);
        var rz=res.razorpay;
        return loadScript('https://checkout.razorpay.com/v1/checkout.js').then(function(){
          new window.Razorpay({key:rz.keyId,amount:rz.amount,currency:rz.currency,order_id:rz.orderId,name:'Oorvani',
            description:'Order '+res.order.orderId,prefill:{name:a.name,email:a.email,contact:a.phone},theme:{color:'#432F81'},
            handler:function(r){
              btn.textContent='Confirming payment...';
              api('/api/orders/verify',{method:'POST',body:r}).then(function(v){finish(v.order)})
                .catch(function(e){err.textContent=(e.message||'Payment could not be verified.')+' If money was debited, contact us with order '+res.order.orderId+'.';reset()});
            },
            modal:{ondismiss:function(){err.textContent='Payment was not completed. Your bag is unchanged, you can try again.';reset()}}
          }).open();
        },function(){throw new Error('Could not load the payment window. Check your connection and try again.')});
      })
      .catch(function(e){err.textContent=e.message||'Something went wrong. Please try again.';reset()});
    });
  }

  /* ---------- order confirmation ---------- */
  var PAYN={upi:'Paid online (Razorpay)',online:'Paid online (Razorpay)',cod:'Cash on Delivery'};
  var cf=$('confirm');
  if(cf){
    var o=load('oorvani_last_order',null);
    if(!o){cf.classList.add('is-empty')}
    else{
      $('cf-id').textContent=o.id;
      $('cf-pay').textContent=PAYN[o.pay]||o.pay;
      $('cf-addr').innerHTML=esc(o.address.name)+'<br>'+esc(o.address.line1)+(o.address.line2?', '+esc(o.address.line2):'')+'<br>'+esc(o.address.city)+', '+esc(o.address.state)+' '+esc(o.address.pin)+'<br>Mobile: '+esc(o.address.phone);
      $('cf-total').textContent=inr(o.total);
      $('cf-inv').href=R+'invoice?id='+o.id;
      $('cf-items').innerHTML=o.items.map(function(it){
        var meta=[it.color,it.size?'Size '+it.size:''].filter(Boolean).join(' · ')||'Free size';
        return '<div class="sum-item no-check"><a class="sum-img" href="'+R+it.h+'"><img src="'+img(it.i)+'" alt=""><b>'+it.q+'</b></a><div><a href="'+R+it.h+'"><strong>'+esc(it.n)+'</strong></a><small>'+meta+'</small></div><span>'+inr(it.p*it.q)+'</span></div>';
      }).join('');
    }
  }

  /* ---------- account: placed orders ---------- */
  /* TODO(Clerk): wrap this page in <SignedIn>/<SignedOut> (or Clerk's JS equivalent), read the user's name/email
     from Clerk, and replace the localStorage order list below with orders fetched from the backend for that user id. */
  var ac=$('account');
  if(ac){
    var box=$('ac-orders');
    function trackOf(od){
      var st=String(od.status||'Confirmed').toLowerCase(),ps=od.payStatus||'',steps=['placed','confirmed','shipped','delivered'];
      var pay=od.pay==='cod'?'Pay on delivery':(ps==='paid'?'Payment received':ps==='failed'?'Payment failed':'Payment pending');
      if(st==='cancelled')return '<p class="ord-line"><b>Status:</b> Cancelled · '+pay+'</p>';
      var at=Math.max(0,steps.indexOf(st));
      return '<p class="ord-line"><b>Status:</b> '+st.charAt(0).toUpperCase()+st.slice(1)+' · '+pay+'</p><ol class="ord-steps">'+steps.map(function(x,i){return '<li class="'+(i<=at?'on':'')+'">'+x.charAt(0).toUpperCase()+x.slice(1)+'</li>'}).join('')+'</ol>';
    }
    function showOrders(ords){
    $('ac-count').textContent=ords.length;
    if(!ords.length){box.innerHTML='<div class="cd-empty"><i><svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg></i><h3>No orders yet</h3><p>Orders you place will show up here with their invoice.</p><a class="btn" href="'+R+'#new-arrivals">Start shopping '+ARROW+'</a></div>'}
    else box.innerHTML=ords.map(function(od){
      var d=new Date(od.date).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
      return '<article class="ord"><header><div><strong>Order '+od.id+'</strong><small>Placed '+d+' · '+(PAYN[od.pay]||od.pay)+'</small></div><span class="ord-st st-'+String(od.status||'Confirmed').toLowerCase()+'">'+(od.status||'Confirmed')+'</span></header>'+
        '<div class="ord-track">'+trackOf(od)+'</div><div class="ord-items">'+od.items.map(function(it){return '<a href="'+R+it.h+'" title="'+esc(it.n)+'"><img src="'+img(it.i)+'" alt="'+esc(it.n)+'"></a>'}).join('')+'</div>'+
        '<footer><span>'+od.items.reduce(function(a,b){return a+b.q},0)+' item(s) · <b>'+inr(od.total)+'</b></span><a class="btn sm btn-ghost" href="'+R+'invoice?id='+od.id+'">View invoice</a></footer></article>';
    }).join('');
    }
    var ords=load('oorvani_orders',[]);
    if(CFG.clerkKey){
      box.innerHTML='<p class="shop-empty">Loading your orders...</p>';
      loadClerk().then(function(c){
        if(!c)return showOrders(ords);
        if(!c.user){
          box.innerHTML='<div class="cd-empty"><h3>Sign in to see your orders</h3><p>Your orders and invoices are saved to your account.</p><button class="btn" id="ac-signin" type="button">Sign in</button></div>';
          $('ac-count').textContent='0';
          $('ac-signin').addEventListener('click',function(){c.openSignIn({forceRedirectUrl:location.href})});return;
        }
        var u=c.user,em=u.primaryEmailAddress&&u.primaryEmailAddress.emailAddress||'',nm=u.fullName||u.firstName||em||'Customer';
        var av=document.querySelector('.ac-av');if(av&&u.imageUrl)av.innerHTML='<img src="'+esc(u.imageUrl)+'" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover">';
        var pr=document.querySelector('.ac-profile div');
        if(pr){pr.innerHTML='<strong>'+esc(nm)+'</strong><small>'+esc(em)+'</small><br><button class="btn sm btn-ghost" id="ac-signout" type="button" style="margin-top:8px">Sign out</button>';
          $('ac-signout').addEventListener('click',function(){c.signOut().then(function(){location.href=R})})}
        var note=document.querySelector('#account > p');if(note)note.textContent='Track your orders and their status here.';
        var pull=function(){api('/api/orders/mine').then(function(r){showOrders(r.orders.map(localOrder))}).catch(function(){})};
        api('/api/orders/mine').then(function(r){showOrders(r.orders.map(localOrder))}).catch(function(){showOrders(ords)});
        setInterval(function(){if(!document.hidden)pull()},20000);
        document.addEventListener('visibilitychange',function(){if(!document.hidden)pull()});
      });
    }else showOrders(ords);
    var ad=load('oorvani_address',null);
    $('ac-addr').innerHTML=ad?esc(ad.name)+'<br>'+esc(ad.line1)+(ad.line2?', '+esc(ad.line2):'')+'<br>'+esc(ad.city)+', '+esc(ad.state)+' '+esc(ad.pin)+'<br>Mobile: '+esc(ad.phone):'No saved address yet. One is saved when you check out.';
  }

  /* ---------- invoice (auto-generated bill) ---------- */
  var inv=$('invoice');
  if(inv){
    var id=(location.search.match(/[?&]id=([A-Za-z0-9]+)/)||[])[1],od=load('oorvani_orders',[]).filter(function(x){return x.id===id})[0];
    var renderInvoice=function(od){
    if(!od){inv.classList.add('is-empty')}
    else{
      var dt=new Date(od.date).toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric'}),A=od.address;
      $('iv-no').textContent='INV-'+od.id;$('iv-date').textContent=dt;$('iv-ord').textContent=od.id;$('iv-pay').textContent=PAYN[od.pay]||od.pay;
      $('iv-bill').innerHTML=esc(A.name)+'<br>'+esc(A.line1)+(A.line2?', '+esc(A.line2):'')+'<br>'+esc(A.city)+', '+esc(A.state)+' '+esc(A.pin)+'<br>'+esc(A.phone)+(A.email?'<br>'+esc(A.email):'');
      var sub=0;
      $('iv-rows').innerHTML=od.items.map(function(it,k){var amt=it.p*it.q;sub+=amt;
        var meta=[it.color,it.size?'Size '+it.size:''].filter(Boolean).join(' · ');
        return '<tr><td>'+(k+1)+'</td><td><strong>'+esc(it.n)+'</strong>'+(meta?'<small>'+meta+'</small>':'')+'</td><td class="r">'+it.q+'</td><td class="r">'+inr(it.p)+'</td><td class="r">'+inr(amt)+'</td></tr>'}).join('');
      $('iv-sub').textContent=inr(sub);$('iv-total').textContent=inr(od.total);
    }
    };
    if(od||!CFG.clerkKey||!id)renderInvoice(od);
    else loadClerk().then(function(c){
      if(!c||!c.user)return renderInvoice(null);
      api('/api/orders/'+id).then(function(r){renderInvoice(localOrder(r.order))}).catch(function(){renderInvoice(null)});
    });
  }


  /* ---------- shop: all products + filters ---------- */
  var sp=$('shop');
  if(sp){
    var PER=12,page=1,st={cat:[],q:'',sort:'feat',sale:false,min:'',max:'',size:[]};
    var CATS=[],SIZES=[];
    PRODUCTS.forEach(function(p){if(!CATS.some(function(c){return c[0]===p.cs}))CATS.push([p.cs,p.c]);
      p.sz.forEach(function(z){if(SIZES.indexOf(z)<0)SIZES.push(z)})});
    var ORDER=['XS','S','M','L','XL','XXL','3XL'];SIZES.sort(function(a,b){return (ORDER.indexOf(a)<0?99:ORDER.indexOf(a))-(ORDER.indexOf(b)<0?99:ORDER.indexOf(b))});
    function fromURL(){var u=new URLSearchParams(location.search),g=function(k){return (u.get(k)||'').split(',').filter(Boolean)};
      st.cat=g('cat');st.size=g('size');st.q=u.get('q')||'';st.sort=u.get('sort')||'feat';st.sale=u.get('sale')==='1';st.min=u.get('min')||'';st.max=u.get('max')||'';page=Math.max(1,+u.get('page')||1)}
    function toURL(){var u=new URLSearchParams();
      if(st.cat.length)u.set('cat',st.cat.join(','));if(st.q)u.set('q',st.q);if(st.sort!=='feat')u.set('sort',st.sort);if(st.sale)u.set('sale','1');
      if(st.min!=='')u.set('min',st.min);if(st.max!=='')u.set('max',st.max);if(st.size.length)u.set('size',st.size.join(','));
      var s=u.toString();history.replaceState(null,'',location.pathname+(s?'?'+s:''))}
    function match(p){
      if(st.cat.length&&st.cat.indexOf(p.cs)<0)return false;
      if(st.q&&(p.n+' '+p.c).toLowerCase().indexOf(st.q.toLowerCase())<0)return false;
      if(st.sale&&!(p.m>p.p))return false;
      if(st.min!==''&&p.p<+st.min)return false;if(st.max!==''&&p.p>+st.max)return false;
      if(st.size.length&&!p.sz.some(function(z){return st.size.indexOf(z)>-1}))return false;
      return true}
    function off(p){return (p.m-p.p)/p.m}
    function card(p){var o=Math.round(off(p)*100),badge=p.cs==='sale'?'<span class="badge b-sale">Sale</span>':p.cs==='new-arrivals'?'<span class="badge b-new">New</span>':'';
      return '<article class="product"><a class="thumb" href="'+R+p.h+'" aria-label="'+esc(p.n)+'">'+badge+
        '<button class="wish" type="button" data-wish="'+p.id+'" aria-pressed="false" aria-label="Add to wishlist">'+HEART+'</button>'+
        '<img class="img-main" src="'+img(p.i)+'" alt="'+esc(p.n)+'" loading="lazy"><img class="img-alt" src="'+img(p.i2)+'" alt="" aria-hidden="true" loading="lazy"></a>'+
        '<h3 title="'+esc(p.n)+'"><a href="'+R+p.h+'">'+esc(p.n)+'</a></h3><p class="price"><span class="now">'+inr(p.p)+'</span> <s>'+inr(p.m)+'</s> <span class="off">'+o+'% off</span></p></article>'}
    var HEART='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11Z"/></svg>';
    function draw(){
      var res=PRODUCTS.filter(match);
      var S={plh:function(a,b){return a.p-b.p},phl:function(a,b){return b.p-a.p},off:function(a,b){return off(b)-off(a)},az:function(a,b){return a.n.localeCompare(b.n)}}[st.sort];
      if(S)res=res.slice().sort(S);
      var shown=res.slice(0,page*PER);
      $('shop-list').innerHTML=shown.map(card).join('');
      $('shop-count').textContent=res.length+' product'+(res.length===1?'':'s');
      $('shop-empty').hidden=res.length>0;$('shop-more').hidden=shown.length>=res.length;
      $('shop-more').textContent='Load more ('+(res.length-shown.length)+' left)';
      $('f-apply').textContent='Show '+res.length+' result'+(res.length===1?'':'s');
      var t=st.cat.length===1?(CATS.filter(function(c){return c[0]===st.cat[0]})[0]||[0,'Shop all'])[1]:'Shop all';
      $('shop-title').textContent=t;$('shop-crumb').textContent=t;document.title=(t==='Shop all'?'Shop All Kurtas, Co-ords and Sarees':t)+' | Oorvani';
      chips();syncHearts();toURL()}
    function chips(){var c=[];
      st.cat.forEach(function(v){c.push(['cat',v,(CATS.filter(function(x){return x[0]===v})[0]||[0,v])[1]])});
      st.size.forEach(function(v){c.push(['size',v,'Size '+v])});
      if(st.sale)c.push(['sale','1','On sale']);if(st.min!==''||st.max!=='')c.push(['price','','Price '+(st.min!==''?inr(st.min):'0')+' to '+(st.max!==''?inr(st.max):'any')]);
      if(st.q)c.push(['q','','"'+st.q+'"']);
      $('f-chips').innerHTML=c.map(function(x){return '<button type="button" class="chip" data-k="'+x[0]+'" data-v="'+esc(x[1])+'">'+esc(x[2])+' <span aria-hidden="true">&times;</span><span class="sr"> remove</span></button>'}).join('')+(c.length?'<button type="button" class="chip clear" data-k="all">Clear all</button>':'');
      var b=$('f-badge');b.textContent=c.length;b.hidden=!c.length}
    function build(){
      $('f-cats').innerHTML=CATS.map(function(c){return '<label class="chk"><input type="checkbox" data-f="cat" value="'+c[0]+'"> '+c[1]+'</label>'}).join('');
      $('f-sizes').innerHTML=SIZES.map(function(z){return '<button type="button" class="size" data-f="size" data-v="'+z+'" aria-pressed="false">'+z+'</button>'}).join('');}
    function sync(){
      document.querySelectorAll('[data-f=cat]').forEach(function(i){i.checked=st.cat.indexOf(i.value)>-1});
      document.querySelectorAll('[data-f=size]').forEach(function(b){var on=st[b.dataset.f].indexOf(b.dataset.v)>-1;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
      $('f-sale').checked=st.sale;$('f-min').value=st.min;$('f-max').value=st.max;$('f-q').value=st.q;$('f-sort').value=st.sort}
    function toggle(a,v){var i=a.indexOf(v);if(i>-1)a.splice(i,1);else a.push(v)}
    function change(){page=1;draw();sync()}
    function clearAll(){st={cat:[],q:'',sort:st.sort,sale:false,min:'',max:'',size:[]};change()}
    $('shop-filters').addEventListener('change',function(e){var t=e.target;if(t.dataset.f==='cat')toggle(st.cat,t.value);else if(t.id==='f-sale')st.sale=t.checked;else if(t.id==='f-min')st.min=t.value;else if(t.id==='f-max')st.max=t.value;else return;change()});
    $('shop-filters').addEventListener('click',function(e){var b=e.target.closest('[data-f=size]');if(!b)return;toggle(st[b.dataset.f],b.dataset.v);change()});
    $('f-chips').addEventListener('click',function(e){var b=e.target.closest('.chip');if(!b)return;var k=b.dataset.k,v=b.dataset.v;
      if(k==='all')return clearAll();if(k==='cat'||k==='size')toggle(st[k],v);else if(k==='sale')st.sale=false;else if(k==='price'){st.min='';st.max=''}else if(k==='q')st.q='';change()});
    var qt;$('f-q').addEventListener('input',function(){clearTimeout(qt);qt=setTimeout(function(){st.q=$('f-q').value.trim();change()},200)});
    $('f-sort').addEventListener('change',function(){st.sort=this.value;change()});
    $('shop-more').addEventListener('click',function(){page++;draw()});
    $('f-clear').addEventListener('click',clearAll);$('f-clear2').addEventListener('click',clearAll);
    function filters(open){body.classList.toggle('filters-open',open)}
    $('open-filters').addEventListener('click',function(){filters(true)});$('close-filters').addEventListener('click',function(){filters(false)});$('f-apply').addEventListener('click',function(){filters(false)});
    document.addEventListener('keydown',function(e){if(e.key==='Escape')filters(false)});
    build();fromURL();sync();draw();
  }

  /* ---------- small interactions ---------- */
  var cfm=$('contact-form');if(cfm)cfm.addEventListener('submit',function(e){e.preventDefault();$('contact-ok').hidden=false;this.reset()});
  var nf=$('news-form');if(nf)nf.addEventListener('submit',function(e){e.preventDefault();this.querySelector('button').textContent='Subscribed \u2713'});

  /* ---------- FAQ accordions: one open at a time (fallback for browsers without <details name>) ---------- */
  document.querySelectorAll('.faq details').forEach(function(d){d.addEventListener('toggle',function(){
    if(d.open)d.closest('.faq').querySelectorAll('details').forEach(function(o){if(o!==d)o.open=false})})});

  /* ---------- scroll reveal ---------- */
  if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
    var els=document.querySelectorAll('.sec-top,.product,.tile,.card,.cats .intro,.trust li,.news .wrap>div');
    var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}})},{threshold:.12,rootMargin:'0px 0px -40px 0px'});
    els.forEach(function(el,i){el.classList.add('reveal');el.style.setProperty('--d',((i%4)*0.07)+'s');io.observe(el)});
  }
})();
