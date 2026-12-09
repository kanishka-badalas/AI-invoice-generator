import React, { useState, useEffect } from 'react';

const API_BASE = process.env.REACT_APP_API_BASE || 'http://localhost:5000/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('create');
  const [clients, setClients] = useState([]);
  const [invoices, setInvoices] = useState([]);

  // Client form state
  const [clientForm, setClientForm] = useState({ id: null, name: '', email: '', phone: '', address: '' });

  // Invoice form state
  const [invoiceNumber, setInvoiceNumber] = useState('INV-1001');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedClientId, setSelectedClientId] = useState('');
  const [status, setStatus] = useState('Pending');
  const [paymentMethod, setPaymentMethod] = useState('Online');
  const [taxRate, setTaxRate] = useState(0);
  const [discountRupees, setDiscountRupees] = useState(0);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([
    { description: 'Website Design & Development', quantity: 1, unit_price_rupees: 5.00 }
  ]);

  const [previewInvoice, setPreviewInvoice] = useState(null);

  useEffect(() => {
    fetchClients();
    fetchInvoices();
  }, []);

  const fetchClients = async () => {
    try {
      const res = await fetch(`${API_BASE}/clients`);
      const data = await res.json();
      setClients(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch clients:', err);
    }
  };

  const fetchInvoices = async () => {
    try {
      const res = await fetch(`${API_BASE}/invoices`);
      const data = await res.json();
      setInvoices(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch invoices:', err);
    }
  };

  const calculateSubtotal = () => {
    return items.reduce((sum, it) => sum + ((parseInt(it.quantity, 10) || 0) * (parseFloat(it.unit_price_rupees) || 0)), 0);
  };

  const calculateGrandTotal = () => {
    const subtotal = calculateSubtotal();
    const subAfterDisc = Math.max(0, subtotal - (parseFloat(discountRupees) || 0));
    const tax = subAfterDisc * ((parseFloat(taxRate) || 0) / 100);
    return subAfterDisc + tax;
  };

  // Indian Numbering Amount in Words
  const convertAmountToWords = (amount) => {
    const totalPaiseCombined = Math.round(amount * 100);
    if (totalPaiseCombined === 0) return 'Zero Rupees Only';
    const rupees = Math.floor(totalPaiseCombined / 100);
    const paise = totalPaiseCombined % 100;

    function numberToWords(n) {
      const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
        'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
      const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

      if (n < 20) return units[n];
      if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + units[n % 10] : '');
      if (n < 1000) return units[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' ' + numberToWords(n % 100) : '');
      if (n < 100000) return numberToWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' + numberToWords(n % 1000) : '');
      if (n < 10000000) return numberToWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' + numberToWords(n % 100000) : '');
      return numberToWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' + numberToWords(n % 10000000) : '');
    }

    let result = '';
    if (rupees > 0) result += numberToWords(rupees) + ' Rupee' + (rupees > 1 ? 's' : '');
    if (paise > 0) {
      if (result.length > 0) result += ' and ';
      result += numberToWords(paise) + ' Paise';
    }
    return result + ' Only';
  };

  const handleSaveInvoice = async (e) => {
    e.preventDefault();
    if (!selectedClientId) {
      alert('Please select a customer.');
      return;
    }

    const payload = {
      number: invoiceNumber,
      date: invoiceDate,
      client_id: selectedClientId,
      status,
      payment_method: paymentMethod,
      tax_rate: parseFloat(taxRate) || 0,
      discount_paise: Math.round((parseFloat(discountRupees) || 0) * 100),
      notes,
      items: items.map(it => ({
        description: it.description,
        quantity: it.quantity,
        unit_price_paise: Math.round((parseFloat(it.unit_price_rupees) || 0) * 100)
      }))
    };

    try {
      const res = await fetch(`${API_BASE}/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        fetchInvoices();
        const client = clients.find(c => c.id === parseInt(selectedClientId, 10));
        setPreviewInvoice({
          ...payload,
          client_name: client ? client.name : 'Customer',
          client_email: client ? client.email : '',
          client_phone: client ? client.phone : '',
          client_address: client ? client.address : '',
          total_rupees: calculateGrandTotal(),
          amount_in_words: convertAmountToWords(calculateGrandTotal())
        });
        setActiveTab('preview');
      }
    } catch (err) {
      alert('Error saving invoice.');
    }
  };

  return (
    <div className="container">
      <header className="app-header no-print">
        <div className="brand">
          <div className="brand-icon">🧾</div>
          <div className="brand-text">
            <h1>AI Invoice Generator</h1>
            <p>For Student Freelancers & Small Service Providers</p>
          </div>
        </div>
        <nav className="nav-tabs">
          <button className={activeTab === 'create' ? 'active' : ''} onClick={() => setActiveTab('create')}>➕ Create Invoice</button>
          <button className={activeTab === 'clients' ? 'active' : ''} onClick={() => setActiveTab('clients')}>👥 Customers</button>
          <button className={activeTab === 'history' ? 'active' : ''} onClick={() => setActiveTab('history')}>📚 History</button>
          {previewInvoice && (
            <button className={activeTab === 'preview' ? 'active' : ''} onClick={() => setActiveTab('preview')}>👁️ Receipt</button>
          )}
        </nav>
      </header>

      {/* Main Content Area */}
      {activeTab === 'create' && (
        <div className="card no-print">
          <h2>New Invoice Form</h2>
          <form onSubmit={handleSaveInvoice}>
            <div className="form-grid">
              <div>
                <label>Invoice Number *</label>
                <input type="text" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} required />
              </div>
              <div>
                <label>Invoice Date *</label>
                <input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} required />
              </div>
              <div>
                <label>Select Customer *</label>
                <select value={selectedClientId} onChange={(e) => setSelectedClientId(e.target.value)} required>
                  <option value="">-- Choose Customer --</option>
                  {clients.map(c => <option key={c.id} value={c.id}>👤 {c.name} — 📧 {c.email}</option>)}
                </select>
              </div>
              <div>
                <label>Status *</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                </select>
              </div>
              <div>
                <label>Payment Method *</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <option value="Online">Online (UPI QR)</option>
                  <option value="Cash">Cash (No QR)</option>
                </select>
              </div>
            </div>

            {/* Calculations Box */}
            <div className="calc-box">
              <div>Subtotal: ₹{calculateSubtotal().toFixed(2)}</div>
              <div>Final Total: ₹{calculateGrandTotal().toFixed(2)}</div>
              <div>Amount in Words: {convertAmountToWords(calculateGrandTotal())}</div>
            </div>

            <button type="submit" className="btn-primary" style={{ marginTop: '16px' }}>💾 Save & Preview Receipt</button>
          </form>
        </div>
      )}

      {/* Receipt Preview Tab */}
      {activeTab === 'preview' && previewInvoice && (
        <div>
          <div className="no-print" style={{ marginBottom: '16px' }}>
            <button className="btn-primary" onClick={() => window.print()}>🖨️ Print / Save as PDF</button>
          </div>
          <div className="receipt-paper">
            <h2>INVOICE RECEIPT</h2>
            <p>Receipt #: {previewInvoice.number}</p>
            <p>Billed To: {previewInvoice.client_name} ({previewInvoice.client_email})</p>
            <p>Status: {previewInvoice.status} | Method: {previewInvoice.payment_method}</p>
            <h3>Total Amount: ₹{previewInvoice.total_rupees?.toFixed(2)}</h3>
            <p><strong>Amount in Words:</strong> {previewInvoice.amount_in_words}</p>
          </div>
        </div>
      )}
    </div>
  );
}
