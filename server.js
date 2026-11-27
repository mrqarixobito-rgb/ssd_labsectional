const express = require('express');
const session = require('express-session');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);
const db = new sqlite3.Database(path.join(dataDir, 'shop.db'));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// INTENTIONALLY INSECURE: weak development secret and default cookie protections.
app.use(session({
  secret: 'shop-secret',
  resave: false,
  saveUninitialized: true
}));
app.use(express.static(path.join(__dirname, 'public')));

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY, name TEXT, email TEXT, password TEXT, role TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY, name TEXT, description TEXT, price REAL, stock INTEGER, seller_id INTEGER
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY, customer_id INTEGER, product_id INTEGER, quantity INTEGER,
    total REAL, status TEXT, delivery_address TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY, product_id INTEGER, user_name TEXT, body TEXT
  )`);
  db.get('SELECT COUNT(*) AS n FROM users', (err, row) => {
    if (!err && row.n === 0) {
      const u = db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)');
      [
        [1,'Alice Customer','alice@example.test','password123','customer'],
        [2,'Bob Customer','bob@example.test','password123','customer'],
        [3,'Sam Seller','seller@example.test','seller123','seller'],
        [4,'Admin User','admin@example.test','admin123','admin'],
        [5,'Rita Rider','rider@example.test','rider123','delivery']
      ].forEach(x => u.run(x));
      u.finalize();
      const p = db.prepare('INSERT INTO products VALUES (?, ?, ?, ?, ?, ?)');
      [
        [1,'Wireless Mouse','Ergonomic wireless mouse',18.50,30,3],
        [2,'Mechanical Keyboard','Compact mechanical keyboard',49.00,12,3],
        [3,'USB-C Hub','Seven-port USB-C hub',29.99,20,3],
        [4,'Laptop Stand','Adjustable aluminium stand',35.00,8,3]
      ].forEach(x => p.run(x));
      p.finalize();
      const o = db.prepare('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?)');
      [
        [1001,1,1,2,37.00,'Processing','12 Example Street'],
        [1002,2,2,1,49.00,'Shipped','88 Sample Avenue']
      ].forEach(x => o.run(x));
      o.finalize();
    }
  });
});

function currentUser(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Login required' });
  next();
}

// INTENTIONALLY VULNERABLE: plaintext password comparison; no rate limiting.
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  db.get(`SELECT id, name, email, role FROM users WHERE email = '${email}' AND password = '${password}'`,
    (err, user) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (!user) return res.status(401).json({ error: 'Invalid credentials' });
      // INTENTIONALLY VULNERABLE: session ID is not regenerated after authentication.
      req.session.user = user;
      res.json({ user });
    });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/me', (req, res) => res.json({ user: req.session.user || null }));

// INTENTIONALLY VULNERABLE: SQL query is built using untrusted search input.
app.get('/api/products', (req, res) => {
  const q = req.query.q || '';
  db.all(`SELECT id, name, description, price, stock FROM products WHERE name LIKE '%${q}%'`,
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Search failed' });
      res.json(rows);
    });
});

// INTENTIONALLY VULNERABLE: no role check; any authenticated account can see admin data.
app.get('/api/admin/summary', currentUser, (req, res) => {
  db.get('SELECT COUNT(*) AS users FROM users', (e, users) => {
    db.get('SELECT COUNT(*) AS orders FROM orders', (e2, orders) => {
      res.json({ users: users.users, orders: orders.orders, requestedBy: req.session.user.email });
    });
  });
});

// INTENTIONALLY VULNERABLE: IDOR; authenticated user can request any order ID.
app.get('/api/orders/:id', currentUser, (req, res) => {
  db.get('SELECT * FROM orders WHERE id = ?', [req.params.id], (err, order) => {
    if (err) return res.status(500).json({ error: 'Order lookup failed' });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(order);
  });
});

app.get('/api/my-orders', currentUser, (req, res) => {
  db.all('SELECT * FROM orders WHERE customer_id = ?', [req.session.user.id],
    (err, rows) => res.json(rows || []));
});

// INTENTIONALLY VULNERABLE: trusts client-supplied price and quantity; no stock enforcement.
app.post('/api/orders', currentUser, (req, res) => {
  const { productId, quantity, unitPrice, deliveryAddress } = req.body;
  const total = Number(unitPrice) * Number(quantity);
  db.run(`INSERT INTO orders (customer_id, product_id, quantity, total, status, delivery_address)
          VALUES (?, ?, ?, ?, 'Processing', ?)`,
    [req.session.user.id, productId, quantity, total, deliveryAddress],
    function(err) {
      if (err) return res.status(500).json({ error: 'Order failed' });
      res.json({ orderId: this.lastID, total });
    });
});

// INTENTIONALLY VULNERABLE: seller identity and ownership are not checked.
app.post('/api/products', currentUser, (req, res) => {
  const { name, description, price, stock, sellerId } = req.body;
  db.run('INSERT INTO products (name, description, price, stock, seller_id) VALUES (?, ?, ?, ?, ?)',
    [name, description, price, stock, sellerId || req.session.user.id],
    function(err) {
      if (err) return res.status(500).json({ error: 'Product creation failed' });
      res.json({ productId: this.lastID });
    });
});

// INTENTIONALLY VULNERABLE: stored review is returned as data and rendered unsafely by app.js.
app.post('/api/reviews', currentUser, (req, res) => {
  const { productId, body } = req.body;
  db.run('INSERT INTO reviews (product_id, user_name, body) VALUES (?, ?, ?)',
    [productId, req.session.user.name, body], function(err) {
      if (err) return res.status(500).json({ error: 'Review failed' });
      res.json({ reviewId: this.lastID });
    });
});
app.get('/api/reviews/:productId', (req, res) => {
  db.all('SELECT id, product_id, user_name, body FROM reviews WHERE product_id = ?',
    [req.params.productId], (err, rows) => res.json(rows || []));
});

// INTENTIONALLY VULNERABLE: no delivery-role check or assignment verification.
app.patch('/api/orders/:id/status', currentUser, (req, res) => {
  db.run('UPDATE orders SET status = ? WHERE id = ?',
    [req.body.status, req.params.id], function(err) {
      if (err) return res.status(500).json({ error: 'Update failed' });
      res.json({ updated: this.changes });
    });
});

app.get('/health', (req, res) => res.json({ status: 'local training app' }));
app.listen(PORT, '127.0.0.1', () => {
  console.log(`Training app running at http://localhost:${PORT}`);
});
