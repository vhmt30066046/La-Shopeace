// Data access and storage layer: database and cache
/* ===== Data access and storage layer: database + cache ===== */
// Starter catalog: [id, name, category, price, rating, isLocal, stock, sold, emoji]
const SEED = [
  [1, 'Bamboo Railway desk lamp', 'Home', 34.9, 4.6, 1, 25, 80, '💡'],
  [2, 'LoTam Limited Ceramic teacup set', 'Kitchen', 48, 4.8, 0, 14, 120, '☕'],
  [3, 'Lone Trail running shoes', 'Sport', 89, 4.4, 0, 30, 200, '👟'],
  [4, 'Mambas tote bag', 'Fashion', 18.5, 4.2, 1, 60, 150, '👜'],
  [5, 'JBD earbuds', 'Tech', 59, 4.3, 0, 40, 310, '🎧'],
  [6, 'Unbreakable iron skillet', 'Kitchen', 42, 4.9, 1, 18, 95, '🍳'],
  [7, 'Linear T-shirt', 'Fashion', 52, 4.5, 0, 22, 70, '👕'],
  [8, 'Yomost Yoga mat', 'Sport', 28, 4.6, 1, 35, 140, '🧘'],
  [9, 'KPI Gaming keyboard', 'Tech', 99, 4.7, 0, 12, 180, '⌨️'],
  [10, 'Harry Potted fern', 'Home', 15, 4.1, 1, 50, 60, '🌿'],
  [11, 'MasterChef’s knife set', 'Kitchen', 65, 4.8, 0, 16, 110, '🔪'],
  [12, '2nd Smartest water dispenser', 'Tech', 24, 3.9, 1, 45, 40, '🥤'],
  [13, 'Gluttonous Bagpack', 'Fashion', 74, 4.5, 1, 20, 130, '🎒'],
  [14, 'N-0 Resistance bands', 'Sport', 14, 4.3, 1, 70, 90, '🏋️'],
  [15, 'Machine Learning blanket', 'Home', 39, 4.7, 0, 26, 85, '🧣'],
  [16, '0k webcam', 'Tech', 45, 4, 0, 28, 55, '📷'],
  [17, 'Authentic Ceramic vase', 'Home', 22, 4.2, 1, 32, 75, '🏺'],
  [18, 'Stainless steel water bottle', 'Kitchen', 19, 4.6, 1, 40, 100, '🥛'],
  [19, 'Foldable Wireless charging pad', 'Tech', 29, 4.4, 0, 25, 90, '🔌'],
  [20, 'Yomost Yoga block set', 'Sport', 15, 4.5, 1, 50, 120, '🧘‍♂️'],
  [21, 'Ethereal Leather wallet', 'Fashion', 49, 4.3, 0, 30, 80, '👛'],
  [22, 'Tuesdays coffee mug', 'Kitchen', 12, 4.7, 1, 60, 150, '☕'],
  [23, 'Lavista Bluetooth speaker', 'Tech', 39, 4.6, 0, 20, 70, '🔊'],
  [24, 'Nice Running clothes', 'Sport', 25, 4.2, 1, 40, 110, '🏃'],
  [25, "JoyToy's plushie", 'Toys', 59, 4.5, 0, 18, 90, '🧸'],
  [26, 'Puzzle of the Babel', 'Toys', 22, 4.3, 1, 35, 60, '🧩'],

];

const CATS = ['Home', 'Kitchen', 'Sport', 'Fashion', 'Tech', 'Toys'],
  HUE = {Home: 150, Kitchen: 35, Sport: 200, Fashion: 330, Tech: 250, Toys: 30},
  EMO = {Home: '🏠', Kitchen: '🍽️', Sport: '⚽', Fashion: '👗', Tech: '🔌', Toys: '🧸'};
// Database: users, products and orders, saved to browser storage
const DB = {
  users: new Map(),
  products: [],
  orders: [],
  init() {
    let s = null;
    try {
      s = JSON.parse(localStorage.getItem('shopeace-v1'))
    } catch (e) {}
    if (s && s.products) {
      this.products = s.products;
      this.orders = s.orders || [];
      (s.users || []).forEach(u => this.users.set(u.name.toLowerCase(), u));
    } else {
      this.products = SEED.map(([id, name, cat, price, rating, local, stock, sold, emoji]) => ({id, name, cat, price, rating, local: !!local, stock, sold, emoji, also: []}));
      [{name: 'demo', pw: 'demo123', role: 'customer'}, {name: 'admin', pw: 'admin123', role: 'admin'}].forEach(u => this.users.set(u.name, u));
    }
  },
  save() {
    try {
      localStorage.setItem('shopeace-v1', JSON.stringify({products: this.products, orders: this.orders, users: [...this.users.values()]}));
    } catch (e) {}
  },
  byId(id) {
    return this.products.find(p => p.id === id);
  }
};
// Cache service: key to value with an expiry time, counting hits and misses
const Cache = {
  m: new Map(),
  hits: 0,
  miss: 0,
  get(k) {
    const e = this.m.get(k);
    if (e && e.t > Date.now()) {
      this.hits++;
      return e.v
    }
    this.miss++;
    return undefined
  },
  set(k, v, ttl = 30000) {
    this.m.set(k, {v, t: Date.now() + ttl})
  },
  clear(p) {
    for (const k of [...this.m.keys()]) if (k.startsWith(p)) this.m.delete(k)
  }
};
