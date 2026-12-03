// Application logic layer: gateway, auth, cart, graph, filter engine
/* ===== Logging ===== */
// Request trace shown on the System tab
const LOG = [];
// Record one step of a request (newest first, max 80)
function trace(layer, msg) {
  LOG.unshift({t: new Date().toLocaleTimeString([], {hour12: false}), layer, msg});
  if (LOG.length > 80) LOG.length = 80;
  if (typeof view !== 'undefined' && view === 'system') $('#app').innerHTML = viewSystem()
}

/* ===== Application logic modules ===== */
// Authorization and session service: sessions sit in a hash map keyed by token
const Auth = {
  sessions: new Map(),
  token: null,
  login(u, p) {
    const user = DB.users.get(String(u).trim().toLowerCase());
    if (!user || user.pw !== p) return false;
    const t = Math.random().toString(36).slice(2) + Date.now().toString(36);
    this.sessions.set(t, {user: user.name, role: user.role, exp: Date.now() + 36e5});
    this.token = t;
    trace('Auth service', `session created for ${user.name} (hash map)`);
    return true
  },
  register(u, p) {
    u = String(u).trim();
    if (u.length < 3 || p.length < 4) return 'Use 3+ characters for the username and 4+ for the password.';
    if (DB.users.has(u.toLowerCase())) return 'That username is taken.';
    DB.users.set(u.toLowerCase(), {name: u, pw: p, role: 'customer'});
    DB.save();
    return ''
  },
  check() {
    const s = this.sessions.get(this.token);
    return s && s.exp > Date.now() ? s : null
  },
  logout() {
    this.sessions.delete(this.token);
    this.token = null
  }
};
// API gateway: rate limit, token check and role check before any module runs
const Gateway = {
  w: [],
  call(route, mod, opt, fn) {
    const n = Date.now();
    this.w = this.w.filter(t => n - t < 10000);
    if (this.w.length >= 60) {
      trace('API gateway', route + ' blocked: rate limit');
      toast('Too many requests. Try again in a few seconds.');
      return
    }
    this.w.push(n);
    if (opt.auth || opt.role) {
      const s = Auth.check();
      if (!s) {
        trace('API gateway', route + ' blocked: no valid token');
        toast('Sign in to continue.');
        openAuth();
        return
      }
      if (opt.role && s.role !== opt.role) {
        trace('API gateway', route + ' blocked: wrong role');
        toast('Administrator access only.');
        return
      }
    }
    trace('API gateway', route + ' · token ok, rate ok');
    trace('Core engine', '→ ' + mod);
    return fn()
  }
};
// Cart manager: hash map (product id to quantity) plus an undo stack of [id, change]
const Cart = {
  m: new Map(),
  undo: [],
  add(id, d = 1, rec = true) {
    const q = (this.m.get(id) || 0) + d;
    if (q <= 0) this.m.delete(id);
    else this.m.set(id, q);
    if (rec) this.undo.push([id, d]);
    Cache.set('cart:snapshot', [...this.m])
  },
  undoLast() {
    const u = this.undo.pop();
    if (!u) return false;
    this.add(u[0], -u[1], false);
    return true
  },
  count() {
    let n = 0;
    this.m.forEach(q => n += q);
    return n
  },
  total() {
    let t = 0;
    this.m.forEach((q, id) => t += q * DB.byId(id).price);
    return t
  }
};
// Wishlist (hash map) and the order queue
const Wish = new Map(),
  OrderQ = new Queue();
// Product graph: weighted links between related products (adjacency map)
const Graph = {
  adj: new Map(),
  edge(a, b, w = 1) {
    for (const[x, y]of[[a, b], [b, a]]) {
      if (!this.adj.has(x)) this.adj.set(x, new Map());
      this.adj.get(x).set(y, (this.adj.get(x).get(y) || 0) + w)
    }
  },
  init() {
    const P = DB.products;
    P.forEach(a => P.forEach(b => {
      if (a.id < b.id && a.cat === b.cat) this.edge(a.id, b.id, 1)
    }));
    [[1, 9], [2, 6], [3, 8], [3, 14], [5, 9], [5, 16], [4, 13], [11, 6], [15, 10], [12, 3]].forEach(([a, b]) => {
      if (DB.byId(a) && DB.byId(b)) this.edge(a, b, 2)
    })
  },
  edges() {
    let n = 0;
    this.adj.forEach(m => n += m.size);
    return n / 2
  }
};
// Score the neighbours of the seed items, then pop the top 4 from a max heap
function recommend(seeds) {
  const score = new Map(),
    h = new MaxHeap();
  seeds.forEach(id => (Graph.adj.get(id) || new Map()).forEach((w, n) => {
    if (!seeds.includes(n)) score.set(n, (score.get(n) || 0) + w)
  }));
  score.forEach((s, id) => h.push([s, id]));
  const out = [];
  while (out.length < 4 && h.size()) {
    const p = DB.byId(h.pop()[1]);
    if (p && p.stock) out.push(p)
  }
  return out
}

// Best sellers: push every product into a max heap by units sold
function trending() {
  const h = new MaxHeap();
  DB.products.forEach(p => h.push([p.sold, p.id]));
  const out = [];
  while (out.length < 4 && h.size()) out.push(DB.byId(h.pop()[1]));
  return out
}

// Sort comparators for the shop
const CMP = {
  rel: (a, b) => a.id - b.id,
  asc: (a, b) => a.price - b.price,
  desc: (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating,
  sold: (a, b) => b.sold - a.sold
};
let f = {q: '', cat: 'All', origin: 'All', min: '', max: '', sort: 'rel'};
// Filter and sort engine: cache first, then merge sort + binary search on price
function query(f) {
  const key = 'q:' + JSON.stringify(f),
    c = Cache.get(key);
  if (c) {
    trace('Cache service', 'hit: product list');
    return c
  }
  trace('Cache service', 'miss → database (SQL read)');
  const byPrice = mergeSort(DB.products, CMP.asc),
    lo = lowerBound(byPrice, +f.min || 0),
    hi = upperBound(byPrice, +f.max || 1e9);
  trace('Filter engine', `merge sort by price, binary search range → ${Math.max(hi-lo,0)} candidates`);
  const q = f.q.trim().toLowerCase();
  let r = byPrice.slice(lo, hi).filter(p => (!q || (p.name + ' ' + p.cat).toLowerCase().includes(q)) && (f.cat === 'All' || p.cat === f.cat) && (f.origin === 'All' || (f.origin === 'Local') === p.local));
  r = mergeSort(r, CMP[f.sort]);
  Cache.set(key, r);
  return r
}
