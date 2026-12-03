// DSA integration points: merge sort, binary search, max heap, queue
/* ===== DSA integration points ===== */
// Stable merge sort: split in half, sort each half, merge. O(n log n)
function mergeSort(a, cmp) {
  if (a.length < 2) return a.slice();
  const m = a.length >> 1,
    l = mergeSort(a.slice(0, m), cmp),
    r = mergeSort(a.slice(m), cmp),
    o = [];
  let i = 0,
    j = 0;
  while (i < l.length && j < r.length) o.push(cmp(l[i], r[j]) <= 0 ? l[i++] : r[j++]);
  return o.concat(l.slice(i), r.slice(j))
}

// Binary search: first index whose price is >= v (list must be sorted by price)
function lowerBound(a, v) {
  let lo = 0,
    hi = a.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    a[m].price < v ? lo = m + 1 : hi = m
  }
  return lo
}

// Binary search: first index whose price is > v
function upperBound(a, v) {
  let lo = 0,
    hi = a.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    a[m].price <= v ? lo = m + 1 : hi = m
  }
  return lo
}

// Max heap in an array: the biggest [score, id] pair is always at index 0
class MaxHeap {
  constructor() {
    this.a = []
  }
  size() {
    return this.a.length
  }
  push(x) {
    const a = this.a;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] >= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p
    }
  }
  pop() {
    const a = this.a,
      t = a[0],
      e = a.pop();
    if (a.length) {
      a[0] = e;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1,
          r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] > a[m][0]) m = l;
        if (r < a.length && a[r][0] > a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m
      }
    }
    return t
  }
}

// FIFO queue: add at the back, take from the front (a head pointer avoids slow shifts)
class Queue {
  constructor() {
    this.a = [];
    this.h = 0
  }
  enqueue(x) {
    this.a.push(x)
  }
  dequeue() {
    return this.h < this.a.length ? this.a[this.h++] : undefined
  }
  size() {
    return this.a.length - this.h
  }
  items() {
    return this.a.slice(this.h)
  }
  // Take one specific order out of the queue (the admin chooses who goes first)
  remove(x) {
    const i = this.a.indexOf(x, this.h);
    if (i === -1) return undefined;
    return this.a.splice(i, 1)[0]
  }
}