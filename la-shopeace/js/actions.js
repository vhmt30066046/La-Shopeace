// Actions routed through the API gateway
/* ===== Actions ===== */
// One function per user action. Each one goes through the API gateway
const A = {
  nav(d) {
    view = d.v;
    render()
  },
  login() {
    setMode('login');
    openAuth()
  },
  logout() {
    Auth.logout();
    if (view === 'admin' || view === 'system') view = 'shop';
    render();
    openAuth();
    toast('Signed out.')
  },
  authclose() {
    $('#dlg').close()
  },
  authmode() {
    setMode(authMode === 'login' ? 'register' : 'login')
  },
  authgo() {
    const u = $('#au').value,
      p = $('#ap').value;
    if (authMode === 'register') {
      const e = Auth.register(u, p);
      if (e) {
        $('#ae').textContent = e;
        return
      }
    }
    if (!Auth.login(u, p)) {
      $('#ae').textContent = 'Username or password is incorrect.';
      return
    }
    $('#dlg').close();
    $('#ap').value = '';
    toast('Signed in.');
    render()
  },
  add(d) {
    Gateway.call('POST /cart', 'Cart and wishlist manager (hash map + stack)', {}, () => {
      const id = +d.id,
        p = DB.byId(id);
      if ((Cart.m.get(id) || 0) >= p.stock) return toast('No more stock for ' + p.name + '.');
      Cart.add(id);
      toast('Added ' + p.name + '.')
    });
    refresh()
  },
  inc(d) {
    A.add(d)
  },
  dec(d) {
    Gateway.call('PATCH /cart', 'Cart and wishlist manager (hash map + stack)', {}, () => Cart.add(+d.id, -1));
    refresh()
  },
  remove(d) {
    Gateway.call('DELETE /cart', 'Cart and wishlist manager (hash map + stack)', {}, () => Cart.add(+d.id, -(Cart.m.get(+d.id) || 0)));
    refresh()
  },
  undo() {
    Gateway.call('POST /cart/undo', 'Cart manager · pop from stack', {}, () => {
      Cart.undoLast() && toast('Last cart change undone.')
    });
    refresh()
  },
  wish(d) {
    Gateway.call('POST /wishlist', 'Cart and wishlist manager (hash map)', {}, () => {
      const id = +d.id;
      Wish.has(id) ? Wish.delete(id) : Wish.set(id, true)
    });
    refresh()
  },
  wishall() {
    Gateway.call('POST /wishlist/to-cart', 'Cart and wishlist manager (hash map + stack)', {}, () => {
      Wish.forEach((_, id) => {
        if (DB.byId(id).stock && (Cart.m.get(id) || 0) < DB.byId(id).stock) Cart.add(id)
      });
      toast('Wishlist items added to cart.')
    });
    refresh()
  },
  // Stock check, create the order, enqueue it, link bought-together items in the graph
  checkout() {
    Gateway.call('POST /orders', 'Order processing (queue)', {auth: true}, () => {
      if (!Cart.m.size) return toast('Your cart is empty.');
      for (const[id, q]of Cart.m) {
        const p = DB.byId(id);
        if (p.stock < q) return toast(p.name + ': only ' + p.stock + ' left.')
      }
      const s = Auth.check(),
        items = [...Cart.m].map(([id, q]) => ({id, q, price: DB.byId(id).price}));
      const o = {
        id: 'LS-' + (1001 + DB.orders.length),
        user: s.user,
        items,
        total: Cart.total(),
        status: 'Queued',
        time: Date.now()
      };
      DB.orders.push(o);
      OrderQ.enqueue(o);
      const ids = items.map(i => i.id);
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) Graph.edge(ids[i], ids[j], 2);
      Cart.m.clear();
      Cart.undo = [];
      DB.save();
      trace('Order queue', `${o.id} enqueued at position ${OrderQ.size()}`);
      toast('Order ' + o.id + ' placed.');
      view = 'orders';
      render()
    })
  },
  // Administrator: process the chosen order (or the oldest), re-check stock, then ship or reject
  process(d) {
    Gateway.call('POST /admin/process', 'Order processing (queue, first come first served)', {role: 'admin'}, () => {
      // With an order id: process that order first. Without: the oldest one.
      const o = d && d.id ? OrderQ.remove(OrderQ.items().find(x => x.id === d.id)) : OrderQ.dequeue();
      if (!o) return toast('The queue is empty.');
      const bad = o.items.find(i => DB.byId(i.id).stock < i.q);
      if (bad) {
        o.status = 'Rejected';
        o.note = 'Out of stock: ' + DB.byId(bad.id).name
      } else {
        o.items.forEach(i => {
          const p = DB.byId(i.id);
          p.stock -= i.q;
          p.sold += i.q
        });
        o.status = 'Shipped';
        o.ref = 'PAY-' + Math.random().toString(36).slice(2, 8).toUpperCase()
      }
      DB.save();
      Cache.clear('q:');
      trace('Database', `${o.id} → ${o.status} (SQL write)`);
      toast(o.id + ': ' + o.status + '.');
      render()
    })
  },
  deliver(d) {
    Gateway.call('POST /admin/deliver', 'Order processing (tracking)', {role: 'admin'}, () => {
      const o = DB.orders.find(x => x.id === d.id);
      if (o) {
        o.status = 'Delivered';
        DB.save()
      }
      render()
    })
  },
  saveprod(d) {
    Gateway.call('PUT /admin/product', 'Administrator listing update', {role: 'admin'}, () => {
      const p = DB.byId(+d.id),
        pr = parseFloat($('#pr-' + d.id).value),
        st = parseInt($('#st-' + d.id).value, 10);
      if (!(pr >= 0) || !(st >= 0)) return toast('Enter a valid price and stock.');
      p.price = pr;
      p.stock = st;
      DB.save();
      Cache.clear('q:');
      trace('Database', `product ${p.id} updated; cache invalidated`);
      toast('Saved ' + p.name + '.')
    })
  },
  addprod() {
    Gateway.call('POST /admin/product', 'Administrator listing update', {role: 'admin'}, () => {
      const n = $('#np-n').value.trim(),
        pr = parseFloat($('#np-p').value),
        st = parseInt($('#np-s').value, 10),
        cat = $('#np-c').value;
      if (!n || !(pr >= 0) || !(st >= 0)) return toast('Add a name, price and stock.');
      const id = Math.max(...DB.products.map(p => p.id)) + 1;
      DB.products.push({
        id,
        name: n,
        cat,
        price: pr,
        rating: 4,
        local: $('#np-o').value === 'Local',
        stock: st,
        sold: 0,
        emoji: EMO[cat]
      });
      DB.products.filter(p => p.cat === cat && p.id !== id).forEach(p => Graph.edge(id, p.id, 1));
      DB.save();
      Cache.clear('q:');
      toast('Listing added.');
      render()
    })
  }
};
// Event delegation: one listener handles every button with data-act
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el && A[el.dataset.act]) A[el.dataset.act](el.dataset)
});
let deb;
document.addEventListener('input', e => {
  const k = e.target.dataset.f;
  if (!k) return;
  f[k] = e.target.value;
  clearTimeout(deb);
  deb = setTimeout(renderResults, 200)
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && $('#dlg').open) A.authgo()
});
