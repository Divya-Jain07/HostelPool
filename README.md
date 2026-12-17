# HostelPool

**HostelPool** is a full-stack **MERN** peer-to-peer resource-sharing platform built for college hostel communities. Instead of buying expensive items you only need for a few days—like a scientific calculator for midsems, a blazer for placement interviews, textbooks, or a bicycle—students can borrow and lend physical items directly within their campus.

To keep peer-to-peer lending safe without payment gateways, HostelPool uses a **Cash-on-Delivery (COD) style deposit custody workflow** with 4-digit handover verification codes, **deterministic category-based deposits**, and an **adaptive trust score system** that rewards timely returns and protects lenders. It also supports **Gemini-powered semantic search** (so queries like *"formal coat for interview"* match a blazer) with automatic keyword fallback.

---

## Features
- **Student Auth (`JWT` + `bcryptjs`):** Register and log in with `collegeId`, `name`, `hostelBlock`, `roomNumber`, and password.
- **Semantic Search + Keyword Fallback:** Uses Gemini API embeddings (`gemini-embedding-001`, 256d L2-normalized) with automatic fallback to case-insensitive MongoDB `$regex` filtering.
- **Deterministic Cash Deposits & Adaptive Trust Tiers:**
  - Category risk factors: `book` (`20%`), `calculator` (`30%`), `blazer` (`25%`), `cycle` (`15%`), rounded to the nearest whole unit.
  - Trust tiers: `>= 90` (max `5` borrows, `1.0x` deposit), `60–89` (max `3` borrows, `1.25x` deposit), `< 60` (blocked).
- **Two-Sided COD Cash Custody Workflow:**
  - Atomic stock & borrow-limit checks on request.
  - Lender confirms cash receipt via 4-digit `handoverCode`; borrower confirms item receipt.
  - Cancel support while `pending_handover`.
  - Lender processes return (`good` `+2`, `late` `-10` / auto-flagged past `dueDate`, `damaged` `-25`) with clamped deductions; borrower confirms cash refund.

---

## Project Structure
```text
HostelPool/
├── client/   # React (Vite) + Axios frontend
└── server/   # Express + Mongoose + Gemini embedding service
```

---

## Prerequisites
- **Node.js** (v18+ recommended)
- **MongoDB Atlas** connection string (`MONGO_URI`)
- **Gemini API Key** (`GEMINI_API_KEY`) *(optional — falls back to keyword search if omitted)*

---

## Setup & Run Instructions

### 1. Configure Environment Variables
Create `HostelPool/server/.env` (you can copy `HostelPool/server/.env.example`):

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
MONGO_DB_NAME=hostelpool
JWT_SECRET=replace_with_a_long_random_secret
GEMINI_API_KEY=replace_with_your_gemini_api_key
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
```

### 2. Start the Backend Server
```powershell
cd HostelPool\server
npm install
npm run dev
```
The server starts on `http://localhost:5000` and connects to the `hostelpool` database in MongoDB Atlas.

### 3. Start the Frontend Client
Open a second terminal:
```powershell
cd HostelPool\client
npm install
npm run dev
```
The Vite dev server starts on `http://localhost:5173` and proxies `/api` requests to `http://localhost:5000`.

---

## Key API Endpoints
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Resources:** `GET /api/resources?q=&category=&availableOnly=`, `GET /api/resources/mine`, `POST /api/resources`
- **Borrow & Custody:**
  - `GET /api/borrow/my-borrows`, `GET /api/borrow/my-lendings`
  - `POST /api/borrow/:resourceId`
  - `POST /api/borrow/:borrowId/cancel`
  - `POST /api/borrow/:borrowId/confirm-cash`
  - `POST /api/borrow/:borrowId/confirm-receive`
  - `POST /api/borrow/:borrowId/return`
  - `POST /api/borrow/:borrowId/confirm-refund`

---

## Demo Flow
1. **Register 2 Students:** Create Student A (Lender) and Student B (Borrower) using the Register tab.
2. **List an Item:** As Student A, open **+ List Resource**, add a physical item (e.g., *"Navy Placement Blazer"*, category `blazer`, value `3000`, optional PNG/JPG photo), and publish. Base deposit (`₹750`) and a Gemini embedding are generated automatically.
3. **Semantic Search & Borrow:** Log in as Student B, search `"formal coat for interview"` in **Explore**, click the card to open the detail overlay, and click **Borrow (Cash Deposit)**. Note the 4-digit `handoverCode`.
4. **Two-Sided Handover:**
   - As Student A (**My Items → My Lendings**), enter the `handoverCode` and click **Confirm Cash Received**.
   - As Student B (**My Items → My Borrows**), click **Confirm Item Received**. The item status moves to `issued`.
5. **Return & Cash Refund:**
   - As Student A, submit **Process Return** (`good`, `late`, or `damaged` with optional deduction). Trust score updates automatically (`+2`, `-10`, or `-25`).
   - As Student B, click **Confirm Cash Refunded** to complete the cash-custody lifecycle.
