// Shared helpers
const $ = s => document.querySelector(s);
// Escape text before it goes into HTML
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
// Format a number as dollars
const money = n => '$' + Number(n).toFixed(2);
// Pop-up message at the bottom of the screen
let tt;
function toast(m) {
  const t = $('#toast');
  t.textContent = m;
  t.classList.add('show');
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('show'), 2600)
}
