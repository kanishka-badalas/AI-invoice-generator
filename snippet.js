const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Support Render Persistent Disk (/var/data/invoice_app.db) or local fallback
const dbPath = process.env.DATABASE_PATH || path.resolve(__dirname, 'invoice_app.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Failed to connect to SQLite database:', err.message);
  } else {
    console.log('Connected to SQLite database at:', dbPath);
  }
});

// Initialize database schema with foreign keys and check constraints
db.serialize(() => {
  // clients(id, owner_id, name, email, address)
  db.run(`
    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      address TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // invoices(id, owner_id, number, client_id, date, status, tax_rate, discount_paise, payment_method)
  db.run(`
    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id TEXT NOT NULL,
      number TEXT UNIQUE NOT NULL,
      client_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Pending', 'Paid')),
      payment_method TEXT NOT NULL CHECK(payment_method IN ('Online', 'Cash')),
      tax_rate REAL DEFAULT 0,
      discount_paise INTEGER DEFAULT 0,
      subtotal_paise INTEGER NOT NULL,
      total_paise INTEGER NOT NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
    )
  `);

  // line_items(id, invoice_id, description, quantity, unit_price_paise)
  db.run(`
    CREATE TABLE IF NOT EXISTS line_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL,
      description TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price_paise INTEGER NOT NULL,
      line_total_paise INTEGER NOT NULL,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
    )
  `);
});

module.exports = db;
