(function(){
  var body=document.body,R=body.dataset.root||'';
  var PRODUCTS=[{"n": "Aarna Purple Chikankari Kurta Set", "c": "New Arrivals", "p": 2490, "i": "Prouct%20Image/high-end-editorial-fashion-photograph-for.jpg", "h": "#new-arrivals"}, {"n": "Rani Burgundy Zari Silk Saree", "c": "New Arrivals", "p": 4490, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "h": "#new-arrivals"}, {"n": "Meher Olive Embroidered Co-ord Set", "c": "New Arrivals", "p": 2790, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "h": "#new-arrivals"}, {"n": "Noor Ivory Bloom Printed Kurta with Dupatta", "c": "New Arrivals", "p": 1890, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "h": "#new-arrivals"}, {"n": "Noor Ivory Bloom Kurta", "c": "Kurtas", "p": 1890, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "h": "#kurtas"}, {"n": "Ishani Plum Block Print Kurta", "c": "Kurtas", "p": 1590, "i": "Prouct%20Image/high-end-editorial-fashion-photograph-for.jpg", "h": "#kurtas"}, {"n": "Utsav Handblock Cotton Kurta", "c": "Kurtas", "p": 1290, "i": "Prouct%20Image/vertical-editorial-still-life-photograph-of.jpg", "h": "#kurtas"}, {"n": "Kavya Ivory Straight Kurta", "c": "Kurtas", "p": 1490, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "h": "#kurtas"}, {"n": "Meher Olive Co-ord Set", "c": "Co-ords", "p": 2790, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "h": "#co-ords"}, {"n": "Tara Sage Linen Co-ord Set", "c": "Co-ords", "p": 2990, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "h": "#co-ords"}, {"n": "Zoya Rust Cotton Co-ord Set", "c": "Co-ords", "p": 2590, "i": "Prouct%20Image/vertical-editorial-still-life-photograph-of.jpg", "h": "#co-ords"}, {"n": "Anaya Olive Kurta Palazzo Set", "c": "Co-ords", "p": 2390, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "h": "#co-ords"}, {"n": "Rani Burgundy Zari Saree", "c": "Sarees", "p": 4490, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "h": "#sarees"}, {"n": "Mohini Magenta Banarasi Saree", "c": "Sarees", "p": 5290, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "h": "#sarees"}, {"n": "Devika Wine Silk Blend Saree", "c": "Sarees", "p": 3790, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "h": "#sarees"}, {"n": "Padma Maroon Woven Border Saree", "c": "Sarees", "p": 4190, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-leng.jpg", "h": "#sarees"}, {"n": "Utsav Everyday Kurta Combo", "c": "Sale", "p": 1190, "i": "Prouct%20Image/vertical-editorial-still-life-photograph-of.jpg", "h": "#sale"}, {"n": "Sneha Ivory Cotton Kurta", "c": "Sale", "p": 990, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-length.jpg", "h": "#sale"}, {"n": "Riya Plum Festive Kurta Set", "c": "Sale", "p": 1690, "i": "Prouct%20Image/high-end-editorial-fashion-photograph-for.jpg", "h": "#sale"}, {"n": "Leela Olive Casual Co-ord", "c": "Sale", "p": 1490, "i": "Prouct%20Image/vertical-editorial-fashion-photograph-full-lengt.jpg", "h": "#sale"}];
  var $=function(id){return document.getElementById(id)};
  var inr=function(n){return '₹'+n.toLocaleString('en-IN')};

  /* ---------- One panel at a time: menu | search | cart ---------- */
  var panels={menu:$('drawer'),search:$('search-panel'),cart:$('cart-drawer')};
  var burger=$('burger'),current=null,lastFocus=null;
  function setPanel(name){
    if(name===current)name=null;
    if(name&&!current)lastFocus=document.activeElement;
    current=name;
    ['menu','search','cart'].forEach(function(k){
      body.classList.toggle('panel-'+k,k===name);
      panels[k].setAttribute('aria-hidden',k!==name);
    });
    burger.setAttribute('aria-expanded',name==='menu');
    burger.setAttribute('aria-label',name==='menu'?'Close menu':'Open menu');
    if(name==='search')setTimeout(function(){$('sp-input').focus()},350);
    if(!name&&lastFocus&&lastFocus.focus)lastFocus.focus({preventScroll:true});
  }
  burger.addEventListener('click',function(){setPanel('menu')});
  $('open-search').addEventListener('click',function(){setPanel('search')});
  $('open-cart').addEventListener('click',function(){setPanel('cart')});
  $('close-search').addEventListener('click',function(){setPanel(null)});
  $('close-cart').addEventListener('click',function(){setPanel(null)});
  $('overlay').addEventListener('click',function(){setPanel(null)});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&current)setPanel(null)});
  document.querySelectorAll('#drawer a,#cart-drawer [data-close]').forEach(function(a){a.addEventListener('click',function(){setPanel(null)})});
  window.addEventListener('resize',function(){if(current==='menu'&&window.innerWidth>900)setPanel(null)});

  /* ---------- Search (dummy data = the products on this page) ---------- */
  var list=$('sp-list'),label=$('sp-label'),input=$('sp-input');
  function renderSearch(q){
    q=(q||'').trim().toLowerCase();
    var res=q?PRODUCTS.filter(function(p){return (p.n+' '+p.c).toLowerCase().indexOf(q)>-1}):[PRODUCTS[1],PRODUCTS[8],PRODUCTS[12],PRODUCTS[16]];
    label.textContent=q?(res.length?res.length+' result'+(res.length>1?'s':''):'No results'):'Popular right now';
    if(!res.length){list.innerHTML='<p class="sp-empty">Nothing matched. Try Kurtas, Co-ords or Sarees.</p>';return}
    list.innerHTML=res.slice(0,8).map(function(p){
      return '<a class="sp-item" href="'+R+'index.html'+p.h+'"><img src="'+R+p.i+'" alt=""><span><strong>'+p.n+'</strong><small>'+p.c+' &middot; '+inr(p.p)+'</small></span><svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>';
    }).join('');
    list.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(){setPanel(null)})});
  }
  input.addEventListener('input',function(){renderSearch(input.value)});
  document.querySelectorAll('.sp-chips button').forEach(function(b){b.addEventListener('click',function(){input.value=b.dataset.q;renderSearch(b.dataset.q);input.focus()})});
  renderSearch('');

  /* ---------- Bag (dummy items) ---------- */
  var bag=[
    {n:PRODUCTS[3].n,i:R+PRODUCTS[3].i,size:'M',p:PRODUCTS[3].p,q:1},
    {n:PRODUCTS[1].n,i:R+PRODUCTS[1].i,size:'Free size',p:PRODUCTS[1].p,q:1}
  ];
  function renderBag(){
    var count=bag.reduce(function(a,b){return a+b.q},0),sub=bag.reduce(function(a,b){return a+b.q*b.p},0);
    $('cart-count').textContent=count;$('cart-count').hidden=!count;
    $('open-cart').setAttribute('aria-label','Open bag, '+count+' items');
    $('cd-sub').textContent=inr(sub);$('cd-foot').hidden=!count;
    if(!count){
      $('cd-body').innerHTML='<div class="cd-empty"><i><svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg></i><h3>Your bag is feeling light</h3><p>Discover pieces made for everyday and every occasion.</p><a class="btn" href="'+R+'index.html#new-arrivals" data-close>Explore the collection <svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div>';
      $('cd-body').querySelector('[data-close]').addEventListener('click',function(){setPanel(null)});return;
    }
    $('cd-body').innerHTML=bag.map(function(it,k){
      return '<div class="cd-item"><img src="'+it.i+'" alt=""><div class="cd-info"><strong>'+it.n+'</strong><small>Size: '+it.size+'</small>'+
        '<div class="cd-row"><div class="qty"><button type="button" data-k="'+k+'" data-d="-1" aria-label="Decrease">&minus;</button><span>'+it.q+'</span><button type="button" data-k="'+k+'" data-d="1" aria-label="Increase">+</button></div><span class="cd-price">'+inr(it.p*it.q)+'</span></div>'+
        '<button class="cd-remove" type="button" data-k="'+k+'" data-d="0">Remove</button></div></div>';
    }).join('');
  }
  $('cd-body').addEventListener('click',function(e){
    var b=e.target.closest('button[data-k]');if(!b)return;
    var k=+b.dataset.k,d=+b.dataset.d;
    if(d===0)bag.splice(k,1);else{bag[k].q+=d;if(bag[k].q<1)bag.splice(k,1)}
    renderBag();
  });
  renderBag();

  /* ---------- Small interactions ---------- */
  document.querySelectorAll('.wish').forEach(function(b){b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();b.classList.toggle('on')})});
  if($('contact-form'))$('contact-form').addEventListener('submit',function(e){e.preventDefault();$('contact-ok').hidden=false;this.reset()});
  if($('news-form'))$('news-form').addEventListener('submit',function(e){e.preventDefault();this.querySelector('button').textContent='Subscribed ✓'});

  /* ---------- Scroll reveal ---------- */
  if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
    var els=document.querySelectorAll('.sec-top,.product,.tile,.card,.cats .intro,.trust li,.news .wrap>div');
    var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){x.target.classList.add('in');io.unobserve(x.target)}})},{threshold:.12,rootMargin:'0px 0px -40px 0px'});
    els.forEach(function(el,i){el.classList.add('reveal');el.style.setProperty('--d',((i%4)*0.07)+'s');io.observe(el)});
  }
})();
