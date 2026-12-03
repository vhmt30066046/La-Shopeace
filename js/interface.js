// Interface: views, rendering, auth dialog
/* ===== Interface ===== */
// Current tab and sign-in dialog mode
let view = 'shop',
  authMode = 'login';
// HTML for one product card
const card = p => `<article class="card"><div class="tile" style="background:hsl(${HUE[p.cat]??100} 60% 88%)" aria-hidden="true">${p.emoji}</div><div class="cb"><h3>${esc(p.name)}</h3><p class="mut">${esc(p.cat)} · ${p.local?'Local':'Overseas'} · ★ ${Number(p.rating).toFixed(1)}</p><p class="price">${money(p.price)}<span class="stock ${p.stock<=5?'low':''}">${p.stock?(p.stock<=5?'Only '+p.stock+' left':p.stock+' in stock'):'Sold out'}</span></p><div class="row"><button class="btn" data-act="add" data-id="${p.id}" ${p.stock?'':'disabled'}>Add to cart</button><button class="ghost ${Wish.has(p.id)?'on':''}" data-act="wish" data-id="${p.id}" aria-pressed="${Wish.has(p.id)}" aria-label="Wishlist">${Wish.has(p.id)?'♥':'♡'}</button></div></div></article>`;
// Tabs and the signed-in user chip
function renderNav() {
  const s = Auth.check();
  const isAdmin = s && s.role === 'admin';
  // Admin sees only Administrator and System; guests and customers see only the shop tabs
  const tabs = isAdmin
    ? [['admin', 'Administrator'], ['system', 'System']]
    : [
        ['shop', 'Shop'],
        ['wish', 'Wishlist (' + Wish.size + ')'],
        ['cart', 'Cart (' + Cart.count() + ')'],
        ['orders', 'Orders'],
      ];
  $('#nav').innerHTML = tabs.map(([k, l]) => `<button class="tab ${view===k?'on':''}" data-act="nav" data-v="${k}">${l}</button>`).join('');
  $('#user').innerHTML = s ? `<span>${esc(s.user)} · ${s.role}</span><button data-act="logout">Sign out</button>` : `<button class="btn" data-act="login">Sign in</button>`
}

// Search and filter bar, drawn once so typing never loses focus
function shopShell() {
  return `<h1>Everyday things, sorted.</h1><div class="bar"><input data-f="q" type="search" placeholder="Search products" aria-label="Search" value="${esc(f.q)}">
<select data-f="cat" aria-label="Category">${['All',...CATS].map(c=>`<option ${f.cat===c?'selected':''}>${c}</option>`).join('')}</select>
<select data-f="origin" aria-label="Shop origin">${['All','Local','Overseas'].map(c=>`<option ${f.origin===c?'selected':''}>${c}</option>`).join('')}</select>
<input data-f="min" type="number" min="0" placeholder="Min $" aria-label="Minimum price" value="${esc(f.min)}"><input data-f="max" type="number" min="0" placeholder="Max $" aria-label="Maximum price" value="${esc(f.max)}">
<select data-f="sort" aria-label="Sort">${[['rel','Relevance'],['asc','Price: low to high'],['desc','Price: high to low'],['rating','Top rated'],['sold','Best selling']].map(([k,l])=>`<option value="${k}" ${f.sort===k?'selected':''}>${l}</option>`).join('')}</select></div><div id="results"></div>`
}

// Product grid, recommendations and best sellers
function renderResults() {
  const r = Gateway.call('GET /products', 'Filter and sort engine (merge sort + binary search)', {}, () => query(f)) || [];
  const seeds = [...Cart.m.keys(), ...Wish.keys()];
  const rr = Gateway.call('GET /recommendations', 'Recommendation and trending (graph + max heap)', {}, () => ({rec: seeds.length ? recommend(seeds) : [], tr: trending()})) || {rec: [], tr: []};
  let h = `<p class="mut">${r.length} product${r.length===1?'':'s'}</p><div class="grid">${r.map(card).join('')||'<p class="empty">No products match. Clear a filter or widen the price range.</p>'}</div>`;
  if (rr.rec.length) h += `<h2>You may like this</h2><div class="grid">${rr.rec.map(card).join('')}</div>`;
  if (rr.tr.length) h += `<h2>Best sellers</h2><div class="grid">${rr.tr.map(card).join('')}</div>`;
  $('#results').innerHTML = h
}

// Wishlist tab
function viewWish() {
  const ps = [...Wish.keys()].map(id => DB.byId(id));
  if (!ps.length) return `<h1>Wishlist</h1><p class="empty">Nothing saved yet. Tap ♡ on a product to keep it here.</p>`;
  const t = ps.reduce((s, p) => s + p.price, 0);
  return `<h1>Wishlist</h1><div class="panel row" style="align-items:center"><span style="flex:1"><b>${ps.length} item${ps.length>1?'s':''}</b> · total ${money(t)}</span><button class="btn" style="flex:none" data-act="wishall">Add all in stock to cart</button></div><div class="grid">${ps.map(card).join('')}</div>`
}

// Cart tab
function viewCart() {
  if (!Cart.m.size) return `<h1>Cart</h1><p class="empty">Your cart is empty. Add something from the shop.</p>${Cart.undo.length?'<button data-act="undo">Undo last change</button>':''}`;
  return `<h1>Cart</h1><div class="panel">${[...Cart.m].map(([id,q])=>{const p=DB.byId(id);return `<div class="line"><span style="font-size:28px">${p.emoji}</span><div class="grow"><h3>${esc(p.name)}</h3><p class="mut">${money(p.price)} each</p></div><div class="qty"><button data-act="dec" data-id="${id}" aria-label="Fewer">−</button><b>${q}</b><button data-act="inc" data-id="${id}" aria-label="More">+</button></div><b style="width:70px;text-align:right">${money(p.price*q)}</b><button data-act="remove" data-id="${id}">Remove</button></div>`}).join('')}</div>
<div class="panel row" style="align-items:center"><span style="flex:1;font-size:18px"><b>Total ${money(Cart.total())}</b></span><button style="flex:none" data-act="undo" ${Cart.undo.length?'':'disabled'}>Undo (${Cart.undo.length})</button><button class="btn" style="flex:none" data-act="checkout">Place order</button></div>`
}

// Order tracking steps
function stepsHtml(o) {
  if (o.status === 'Rejected') return `<div class="steps rej"><span>Rejected</span></div><p class="mut">${esc(o.note||'')}</p>`;
  const i = ['Queued', 'Shipped', 'Delivered'].indexOf(o.status);
  return `<div class="steps">${['Queued','Shipped','Delivered'].map((s,k)=>`<span class="${k<=i?'on':''}">${s}</span>`).join('')}</div>`
}

// Orders tab (customer view)
function viewOrders() {
  const s = Auth.check();
  if (!s) return `<h1>Orders</h1><p class="empty">Sign in to see and track your orders.</p><button class="btn" data-act="login">Sign in</button>`;
  const os = DB.orders.filter(o => o.user === s.user).reverse();
  return `<h1>Orders</h1>${os.map(o=>`<div class="panel"><div class="row" style="justify-content:space-between"><b>${o.id}</b><b>${money(o.total)}</b></div><p class="mut">${o.items.map(i=>esc(DB.byId(i.id)?.name||'Item')+' ×'+i.q).join(', ')}</p>${stepsHtml(o)}</div>`).join('')||'<p class="empty">No orders yet. Your first one will show up here with live tracking.</p>'}`
}

// Administrator tab: order queue and listings
function viewAdmin() {
  const s = Auth.check();
  if (!s || s.role !== 'admin') return `<h1>Administrator</h1><p class="empty">Sign in as an administrator to manage listings and orders.</p>`;
  const q = OrderQ.items(),
    shipped = DB.orders.filter(o => o.status === 'Shipped');
  return `<h1>Administrator</h1><div class="two"><div class="panel"><h2 style="margin-top:0">Order queue (pick which order goes first)</h2>${q.map((o,i)=>`<div class="line"><b>#${i+1}</b><div class="grow">${o.id} · ${esc(o.user)}<p class="mut">${money(o.total)} · ${o.items.reduce((n,x)=>n+x.q,0)} items</p></div><button data-act="process" data-id="${o.id}">Process first</button></div>`).join('')||'<p class="empty">Queue is empty.</p>'}<button class="btn" data-act="process" ${q.length?'':'disabled'}>Process oldest order</button>
<h2>Shipped orders</h2>${shipped.map(o=>`<div class="line"><div class="grow">${o.id} · ${esc(o.user)}<p class="mut">Payment ${o.ref} verified</p></div><button data-act="deliver" data-id="${o.id}">Mark delivered</button></div>`).join('')||'<p class="empty">Nothing in transit.</p>'}</div>
<div class="panel"><h2 style="margin-top:0">Add a listing</h2><div class="bar"><input id="np-n" placeholder="Name"><select id="np-c">${CATS.map(c=>`<option>${c}</option>`).join('')}</select><input id="np-p" type="number" min="0" placeholder="Price"><input id="np-s" type="number" min="0" placeholder="Stock"><select id="np-o"><option>Local</option><option>Overseas</option></select><button class="btn" data-act="addprod">Add listing</button></div></div></div>
<div class="panel" style="overflow-x:auto"><h2 style="margin-top:0">Listings, stock and price</h2><table><tr><th>Product</th><th>Price</th><th>Stock</th><th></th></tr>${DB.products.map(p=>`<tr><td>${p.emoji} ${esc(p.name)}</td><td><input id="pr-${p.id}" type="number" step="0.01" value="${p.price}" aria-label="Price"></td><td><input id="st-${p.id}" type="number" value="${p.stock}" aria-label="Stock"></td><td><button data-act="saveprod" data-id="${p.id}">Save</button></td></tr>`).join('')}</table></div>`
}

// System tab: layers, module stats and the request trace
function viewSystem() {
  const s = Auth.check();
  if (!s || s.role !== 'admin') return `<h1>System</h1><p class="empty">Sign in as an administrator to see the system view.</p>`;
  const hit = Cache.hits + Cache.miss ? Math.round(100 * Cache.hits / (Cache.hits + Cache.miss)) : 0;
  const rows = [
    ['User authorization and session', 'Hash map', Auth.sessions.size + ' active session(s)'],
    ['Filter and sort engine', 'Merge sort + binary search', 'price range found by binary search'],
    ['Cart and wishlist manager', 'Hash map + stack', Cart.m.size + ' cart line(s), ' + Cart.undo.length + ' undo step(s), ' + Wish.size + ' saved'],
    ['Order processing', 'Queue', OrderQ.size() + ' waiting'],
    ['Recommendation and trending', 'Graph + max heap', Graph.adj.size + ' nodes, ' + Graph.edges() + ' links']
  ];
  return `<h1>System</h1><p class="mut">Every action travels through the layers below. Use the shop and watch the trace.</p>
<div class="flow"><span class="node">Customer / Administrator</span>→<span class="node gw">API gateway</span>→<span class="node core">Core shopping engine</span>↔<span class="node cache">Cache service · ${hit}% hits</span><span class="node db">Database · ${DB.products.length} products, ${DB.orders.length} orders, ${DB.users.size} users</span></div>
<div class="two"><div class="panel"><h2 style="margin-top:0">Application logic modules</h2>${rows.map(r=>`<div class="line"><div class="grow"><h3>${r[0]}</h3><p class="mut">${r[2]}</p></div><span class="chip">${r[1]}</span></div>`).join('')}</div>
<div class="panel"><h2 style="margin-top:0">Request trace</h2><div class="log">${LOG.map(l=>`<div>${l.t} <b>${l.layer}</b> ${esc(l.msg)}</div>`).join('')||'<span class="mut">No requests yet.</span>'}</div></div></div>`
}

// Draw the current tab
function render() {
  // Keep each role on its own tabs (also covers sign-in and sign-out)
  const s = Auth.check();
  // Not signed in: show no products, only a welcome screen
  if (!s) {
    $('#nav').innerHTML = '';
    $('#user').innerHTML = '';
    $('#app').innerHTML = `<h1>Welcome to LA SHOPEACE</h1><p class="empty">Please sign in to start shopping.</p><button class="btn" data-act="login">Sign in</button>`;
    return
  }
  const isAdmin = s && s.role === 'admin';
  if (isAdmin && !['admin', 'system'].includes(view)) view = 'admin';
  if (!isAdmin && ['admin', 'system'].includes(view)) view = 'shop';
  renderNav();
  const a = $('#app');
  if (view === 'shop') {
    a.innerHTML = shopShell();
    renderResults()
  } else a.innerHTML = ({wish: viewWish, cart: viewCart, orders: viewOrders, admin: viewAdmin, system: viewSystem})[view]()
}

// Redraw after an action (shop tab only redraws the results)
function refresh() {
  if (view === 'shop') {
    renderNav();
    renderResults()
  } else render()
}

/* ===== Auth dialog ===== */
// Sign-in dialog
function openAuth() {
  $('#ae').textContent = '';
  $('#dlg').showModal();
  $('#au').focus()
}

function setMode(m) {
  authMode = m;
  $('#dt').textContent = m === 'login' ? 'Sign in' : 'Create account';
  $('#ago').textContent = m === 'login' ? 'Sign in' : 'Create account';
  $('#amode').textContent = m === 'login' ? 'New here? Create account' : 'Have an account? Sign in'
}

