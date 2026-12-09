require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Session owner helper (multi-tenant permission model)
const getSessionOwnerId = (req) => req.headers['x-owner-id'] || 'owner_student_2025';

// --- CLIENTS REST API ---

// 1. Get all clients for owner
app.get('/api/clients', (req, res) => {
  const ownerId = getSessionOwnerId(req);
  db.all('SELECT * FROM clients WHERE owner_id = ? ORDER BY name ASC', [ownerId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// 2. Create client
app.post('/api/clients', (req, res) => {
  const ownerId = getSessionOwnerId(req);
  const { name, email, address } = req.body;
  if (!name || !email || !address) {
    return res.status(400).json({ error: 'Name, email, and address are required' });
  }

  const query = 'INSERT INTO clients (owner_id, name, email, address) VALUES (?, ?, ?, ?)';
  db.run(query, [ownerId, name.trim(), email.trim(), address.trim()], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID, owner_id: ownerId, name, email, address });
  });
});

// 3. Update client
app.put('/api/clients/:id', (req, res) => {
  const ownerId = getSessionOwnerId(req);
  const { name, email, address } = req.body;
  const { id } = req.params;

  const query = 'UPDATE clients SET name = ?, email = ?, address = ? WHERE id = ? AND owner_id = ?';
  db.run(query, [name.trim(), email.trim(), address.trim(), id, ownerId], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Client not found or unauthorized' });
    res.json({ message: 'Client updated successfully' });
  });
});

// 4. Delete client
app.delete('/api/clients/:id', (req, res) => {
  const ownerId = getSessionOwnerId(req);
  const { id } = req.params;

  db.run('DELETE FROM clients WHERE id = ? AND owner_id = ?', [id, ownerId], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Client not found' });
    res.json({ message: 'Client deleted successfully' });
  });
});

// --- INVOICES REST API ---

// 1. Get all invoices with client details
app.get('/api/invoices', (req, res) => {
  const ownerId = getSessionOwnerId(req);
  const query = `
    SELECT 
      invoices.*, 
      clients.name AS client_name, 
      clients.email AS client_email, 
      clients.address AS client_address 
    FROM invoices 
    JOIN clients ON invoices.client_id = clients.id 
    WHERE invoices.owner_id = ?
    ORDER BY invoices.id DESC
  `;

  db.all(query, [ownerId], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// 2. Save new invoice with line items
app.post('/api/invoices', (req, res) => {
  const ownerId = getSessionOwnerId(req);
  const { number, date, client_id, status, payment_method, tax_rate, discount_paise, notes, items } = req.body;

  if (!number || !date || !client_id || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Invoice number, date, client, and at least one item are required' });
  }

  // Calculate integer paise totals on backend
  let subtotal_paise = 0;
  const processedItems = items.map(it => {
    const qty = parseInt(it.quantity, 10) || 1;
    const pricePaise = parseInt(it.unit_price_paise, 10) || Math.round((parseFloat(it.unit_price_rupees) || 0) * 100);
    const lineTotalPaise = qty * pricePaise;
    subtotal_paise += lineTotalPaise;
    return {
      description: it.description || 'Service Line Item',
      quantity: qty,
      unit_price_paise: pricePaise,
      line_total_paise: lineTotalPaise
    };
  });

  const parsedTaxRate = parseFloat(tax_rate) || 0;
  const parsedDiscountPaise = parseInt(discount_paise, 10) || 0;

  const subtotalAfterDiscount = Math.max(0, subtotal_paise - parsedDiscountPaise);
  const tax_paise = Math.round(subtotalAfterDiscount * (parsedTaxRate / 100));
  const total_paise = subtotalAfterDiscount + tax_paise;

  const insertInvoiceQuery = `
    INSERT INTO invoices (
      owner_id, number, client_id, date, status, payment_method, 
      tax_rate, discount_paise, subtotal_paise, total_paise, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.run(
    insertInvoiceQuery,
    [
      ownerId,
      number.trim(),
      client_id,
      date,
      status === 'Paid' ? 'Paid' : 'Pending',
      payment_method === 'Cash' ? 'Cash' : 'Online',
      parsedTaxRate,
      parsedDiscountPaise,
      subtotal_paise,
      total_paise,
      notes || ''
    ],
    function (err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
          return res.status(400).json({ error: 'Invoice number already exists. Please choose a unique number.' });
        }
        return res.status(500).json({ error: err.message });
      }

      const invoiceId = this.lastID;
      const insertItemQuery = `
        INSERT INTO line_items (invoice_id, description, quantity, unit_price_paise, line_total_paise)
        VALUES (?, ?, ?, ?, ?)
      `;

      let completed = 0;
      processedItems.forEach(it => {
        db.run(insertItemQuery, [invoiceId, it.description, it.quantity, it.unit_price_paise, it.line_total_paise], (itemErr) => {
          completed++;
          if (completed === processedItems.length) {
            res.status(201).json({
              message: 'Invoice created successfully',
              invoice_id: invoiceId,
              total_paise
            });
          }
        });
      });
    }
  );
});

// --- SERVER-SIDE GEMINI AI ENDPOINT ---
app.post('/api/ai/improve-description', async (req, res) => {
  const { prompt } = req.body;
  if (!prompt || !prompt.trim()) {
    return res.status(400).json({ error: 'Prompt description required' });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return res.json({
      enhanced_description: `Professional provision of: ${prompt.trim()} with standard quality assurance, client revisions, and milestone delivery.`,
      is_mock: true,
      note: 'Demo Mock Mode active. Set GEMINI_API_KEY in backend/.env for live Gemini model calls.'
    });
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `You are an AI invoicing assistant. Rewrite the following brief line item into 1 concise, professional sentence suitable for an invoice: "${prompt.trim()}"`
            }]
          }]
        })
      }
    );
    const data = await response.json();
    if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
      return res.json({
        enhanced_description: data.candidates[0].content.parts[0].text.trim(),
        is_mock: false
      });
    } else {
      throw new Error('Invalid response from AI provider');
    }
  } catch (err) {
    return res.json({
      enhanced_description: `Professional provision of: ${prompt.trim()} with standard scope and revisions.`,
      is_mock: true
    });
  }
});

app.listen(PORT, () => {
  console.log(`Backend Server running on http://localhost:${PORT}`);
});
