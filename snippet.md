# AI Invoice Generator

An interactive, production-ready invoice generator application for student freelancers and small service providers built with React, Node.js, Express, and SQLite.

## 🌟 Key Features
- **Client Management (CRUD)**: Add, view, edit, and delete client profiles (`clients(id, owner_id, name, email, address)`).
- **Invoice Generation**: Form with auto-incrementing invoice numbers, date pickers, client selection, payment status (`Pending` / `Paid`), and payment methods (`Online` / `Cash`).
- **Paise Precision**: All monetary calculations happen in integer paise (1 Rupee = 100 paise) to prevent floating-point rounding errors while displaying formatted INR (₹) on screen.
- **Dynamic UPI QR Code**: Generates a dynamic QR code for the exact invoice total when `Payment Method === 'Online'` and `Payment Status === 'Pending'`. Hides the QR code when `Paid` or `Cash`.
- **Amount in Words**: Converts total invoice amounts into words in Indian numbering format (Crores, Lakhs, Thousands, Rupees & Paise).
- **Mall-Style Receipt & PDF**: Clean, printable A4 paper receipt layout (`@media print`).
- **Server-Side AI Assistant**: Express endpoint (`/api/ai/improve-description`) calling Gemini API with fallback demo mock mode.

## 🛠️ Local Setup
```bash
# 1. Setup Backend
cd backend
npm install
node server.js

# 2. Setup Frontend
cd ../frontend
npm install
npm start
