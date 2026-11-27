async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data;
}
function showError(err) { alert(err.message); }

async function login() {
  try {
    const data = await api('/api/login', { method: 'POST', body: JSON.stringify({
      email: document.getElementById('email').value,
      password: document.getElementById('password').value
    })});
    document.getElementById('account').textContent = `Signed in: ${data.user.name} (${data.user.role})`;
    alert('Signed in');
  } catch (e) { showError(e); }
}
async function logout() {
  await api('/api/logout', { method: 'POST', body: '{}' });
  document.getElementById('account').textContent = 'Not signed in';
}
async function loadProducts(all = false) {
  try {
    const q = all ? '' : document.getElementById('search').value;
    const products = await api('/api/products?q=' + encodeURIComponent(q));
    const target = document.getElementById('products');
    target.innerHTML = '';
    products.forEach(p => {
      const card = document.createElement('article');
      card.className = 'product';
      // Safe text insertion for product catalogue.
      const name = document.createElement('h3'); name.textContent = p.name;
      const desc = document.createElement('p'); desc.textContent = p.description;
      const price = document.createElement('strong'); price.textContent = `$${p.price.toFixed(2)}`;
      card.append(name, desc, price);
      target.appendChild(card);
    });
  } catch (e) { showError(e); }
}
async function lookupOrder() {
  try {
    const id = document.getElementById('orderId').value;
    const data = await api('/api/orders/' + encodeURIComponent(id));
    document.getElementById('orderOutput').textContent = JSON.stringify(data, null, 2);
  } catch (e) { showError(e); }
}
async function myOrders() {
  try {
    const data = await api('/api/my-orders');
    document.getElementById('orderOutput').textContent = JSON.stringify(data, null, 2);
  } catch (e) { showError(e); }
}
async function adminSummary() {
  try {
    const data = await api('/api/admin/summary');
    document.getElementById('adminOutput').textContent = JSON.stringify(data, null, 2);
  } catch (e) { showError(e); }
}
async function submitReview() {
  try {
    await api('/api/reviews', { method: 'POST', body: JSON.stringify({
      productId: document.getElementById('reviewProduct').value,
      body: document.getElementById('reviewText').value
    })});
    await loadReviews();
  } catch (e) { showError(e); }
}
async function loadReviews() {
  const id = document.getElementById('reviewProduct').value;
  const reviews = await api('/api/reviews/' + encodeURIComponent(id));
  const target = document.getElementById('reviews');
  target.innerHTML = '';
  reviews.forEach(r => {
    const item = document.createElement('p');
    // INTENTIONALLY VULNERABLE: stored review content is interpreted as HTML.
    item.innerHTML = `<strong>${r.user_name}:</strong> ${r.body}`;
    target.appendChild(item);
  });
}
loadProducts();
