// Start-up
// Load data, build the product graph, draw the page
DB.init();
DB.orders.filter(o => o.status === 'Queued').forEach(o => OrderQ.enqueue(o));
Graph.init();
render();
// Open the sign-in dialog straight away, and keep it open until the user signs in
if (!Auth.check()) openAuth();
$('#dlg').addEventListener('cancel', e => { if (!Auth.check()) e.preventDefault() });
