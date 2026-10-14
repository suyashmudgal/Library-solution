# CardMaker — The Complete Project Handbook & Operational Blueprint
**Comprehensive System Architecture, User Workflows, Google Sheets Backend, and Administration Manual**

---

## Table of Contents
1. [Executive Summary & Vision](#1-executive-summary--vision)
2. [Core Problem & The CardMaker Solution](#2-core-problem--the-cardmaker-solution)
3. [System Architecture & Technology Stack](#3-system-architecture--technology-stack)
4. [End-to-End User Journeys (Step-by-Step)](#4-end-to-end-user-journeys-step-by-step)
   - [4.1 The Member Journey (Walk-in to Verified Pass)](#41-the-member-journey-walk-in-to-verified-pass)
   - [4.2 The Administrator Journey (Review to Approval)](#42-the-administrator-journey-review-to-approval)
5. [Digital Membership Card Anatomy & PDF Engine](#5-digital-membership-card-anatomy--pdf-engine)
6. [QR Standee Generator & Reception Onboarding](#6-qr-standee-generator--reception-onboarding)
7. [Backend Architecture: Google Sheets & Apps Script](#7-backend-architecture-google-sheets--apps-script)
   - [7.1 Database Schema (Columns A to O)](#71-database-schema-columns-a-to-o)
   - [7.2 Serverless REST API Endpoints (`Code.gs`)](#72-serverless-rest-api-endpoints-codegs)
   - [7.3 Resilience & Dual-Mode Fallback](#73-resilience--dual-mode-fallback)
8. [Security, Authentication & Data Integrity](#8-security-authentication--data-integrity)
9. [Step-by-Step Deployment & Configuration Guide](#9-step-by-step-deployment--configuration-guide)
10. [Maintenance, Troubleshooting & Operational FAQs](#10-maintenance-troubleshooting--operational-faqs)

---

## 1. Executive Summary & Vision

**CardMaker** (also deployed as *Study Room Digital Card Platform* / *Library's Solution*) is a modern, full-stack, contactless digital membership and student credentialing platform. It empowers study rooms, reading libraries, coaching institutes, fitness gyms, and community spaces to transition from archaic paper registers and costly printed plastic cards into a **100% digital, instant-verification ecosystem**.

### Key Highlights
- **Zero Ongoing Cloud Database Bills**: Uses Google Sheets as a high-reliability, zero-cost cloud database via Google Apps Script serverless webhooks.
- **30-Second QR Onboarding**: Students and patrons scan an on-premise reception QR standee and submit their application immediately on their smartphones.
- **One-Click Instant Verification**: Admins review fees, allot seat numbers, and approve with a single click.
- **Tamper-Resistant Digital Pass**: Automatic calculation of expiry dates (`Joining Date + Plan duration`), dynamic `ACTIVE` / `EXPIRED` status badges, high-resolution PDF download, and browser printing.
- **Enterprise-Grade UI/UX**: Built with React 19, Tailwind CSS v4, Lucide icons, Dark/Light modes, and micro-animations.

```mermaid
graph LR
    A[Patron Walk-in] -->|Scans Reception QR| B[Mobile Registration Form]
    B -->|Webhook POST| C[Google Apps Script]
    C -->|Auto-saves| D[(Google Sheet: LIBRARY'S DATA)]
    E[Admin Panel] -->|Fetches Live Queue| C
    E -->|1-Click Approval| C
    D -->|Status: APPROVED| F[Verified Digital Card]
    F -->|1-Click Export| G[PDF Pass / Phone Wallet / Print]
```

---

## 2. Core Problem & The CardMaker Solution

| The Traditional Way (Pain Points) | The CardMaker Solution |
|---|---|
| **Manual Paper Registers**: Names, phone numbers, and seat numbers entered by hand; messy, unsearchable, prone to damage or spills. | **Instant Structured Cloud Storage**: Clean web form directly enters records into cloud Google Sheets with timestamps. |
| **Expensive Plastic/Paper ID Printing**: ₹30–₹80 per card, 3–7 day delivery delays, unusable if student changes seat or plan. | **Zero Printing Cost**: Instant digital pass generated on student's mobile screen in under 5 seconds. |
| **Fake or Expired Passes**: No way to verify if a student sitting at a desk paid for this month without cross-referencing registers. | **Dynamic Expiry Status**: Automated date calculation marks cards `ACTIVE` (green pulse) or `EXPIRED` (red alert). |
| **Lost or Forgotten Cards**: Students frequently misplace physical cards, creating friction and reception bottlenecks. | **Always on Phone**: Permanent web link (`/card/MEMBER_ID`) accessible anytime, anywhere, and shareable via WhatsApp. |
| **Costly Specialized Software**: Traditional ERPs charge ₹2,000–₹10,000/month plus complex database server upkeep. | **₹0 Infrastructure Cost**: Hosted on Vercel/Netlify for free, backed by Google's global infrastructure. |

---

## 3. System Architecture & Technology Stack

CardMaker is built with modern, battle-tested technologies designed for rapid rendering, minimal bundle overhead, and zero backend maintenance.

### Architecture Overview

```mermaid
flowchart TD
    subgraph Client Layer [Frontend Client: React 19 + Vite]
        UI[User Interface & Dark/Light Theme]
        Router[React Router DOM v7]
        Canvas[HTML-to-Image & jsPDF Engine]
        QRGen[QRCode Generator Client]
    end

    subgraph Service Layer [Client Services]
        AuthSvc[authService: Session & Token Storage]
        MemSvc[membershipService: API & LocalStorage Cache]
    end

    subgraph Serverless Backend [Google Cloud / Apps Script]
        GAS[Google Apps Script Web App: Code.gs]
        SheetAuth[Drive / SpreadsheetApp API]
    end

    subgraph Storage Layer [Google Workspace]
        GSheet[(Google Sheet: LIBRARY'S DATA)]
    end

    UI --> Router
    Router --> MemSvc
    MemSvc <-->|JSON GET/POST Webhooks| GAS
    GAS <--> SheetAuth
    SheetAuth <--> GSheet
    MemSvc -.->|Offline Fallback| LocalStorage[(Browser LocalStorage)]
    Canvas -->|Generates Client-side| PDF[Vector A4 PDF / PNG Passes]
```

### Technology Breakdown

| Component | Technology | Rationale |
|---|---|---|
| **Frontend Framework** | **React 19** | Modern concurrent rendering, ultra-fast state handling, forwardRef support for DOM canvas rendering. |
| **Build Tool & Bundler** | **Vite 8** | Sub-second Hot Module Replacement (HMR) and optimized minified production builds. |
| **Styling & Design System** | **Tailwind CSS v4** | Modern utility-first styling with native dark/light theme switching and custom ambient glows. |
| **Icons & Visual Language** | **Lucide React** | Clean, consistent, lightweight SVG icon suite. |
| **PDF Generation Engine** | **jsPDF (v4) + html-to-image** | Renders exact DOM elements directly into print-ready A4 PDF documents client-side without heavy server dependencies. |
| **QR Code Engine** | **qrcode (npm)** | Generates high-error-correction (`Level H`, 30% tolerance) vector QR data URLs for both posters and cards. |
| **Celebration FX** | **canvas-confetti** | Micro-interaction fireworks on submission and approval to boost student satisfaction. |
| **Backend & REST API** | **Google Apps Script (`Code.gs`)** | Serverless JavaScript runtime operating as a Web App accepting HTTP `doGet` and `doPost`. |
| **Database** | **Google Sheets (`LIBRARY'S DATA`)** | Live spreadsheet with 15 strict columns; accessible by non-technical staff directly on Google Drive. |

---

## 4. End-to-End User Journeys (Step-by-Step)

### 4.1 The Member Journey (Walk-in to Verified Pass)

```mermaid
sequenceDiagram
    autonumber
    actor Member as Student / Member
    participant Standee as Reception QR Standee
    participant App as CardMaker Web Portal
    participant Backend as Apps Script & Sheet
    actor Admin as Reception Desk Admin

    Member->>Standee: Scans QR code with camera or Google Lens
    Standee-->>Member: Opens /register directly
    Member->>App: Fills Name, Father Name, Mobile, Plan & Fee
    Member->>App: Clicks "Submit Registration"
    App->>Backend: POST /exec (action: 'register')
    Backend-->>App: Generates Member ID (e.g., SR-2026-00042)
    App-->>Member: Navigates to /application-submitted with live polling
    Note over Member,App: Real-time Polling every 5s for approval
    Admin->>App: Opens Admin Dashboard & clicks "Approve"
    App->>Backend: POST /exec (action: 'approve')
    Backend-->>App: Status updated to APPROVED, CardStatus to ACTIVE
    App-->>Member: Screen auto-refreshes -> Shows confetti & "View Card" button
    Member->>App: Opens /card/SR-2026-00042
    Member->>App: Clicks "Download PDF" or "Print"
```

#### Detailed Steps for Member:
1. **QR Scan**: Student walks into the venue, notices the CardMaker reception standee, and points their phone camera at the QR code.
2. **Instant Form (`/register`)**:
   - **Student Full Name**: (e.g., `Suyash Mudgal`)
   - **Father's Name**: (e.g., `Rajesh Mudgal`)
   - **Mobile Number**: 10-digit Indian mobile number (validated against regex `/^[6-9]\d{9}$/`).
   - **Membership Plan**: Selection from `1 Month`, `3 Months`, `6 Months`, or `12 Months`.
   - **Fee Paid (₹)**: Amount paid at desk (e.g., `₹800`).
   - **Joining Date**: Defaults to today, editable if pre-booking.
   - **Preferred Seat / Desk Number**: Optional preferred desk (e.g., `Desk 14`).
3. **Submission & Acknowledgment (`/application-submitted`)**:
   - Receives unique Member ID format: `SR-YYYY-XXXXX`.
   - Real-time polling indicator keeps listening for admin action without page refresh.
4. **Self-Service Status Lookup (`/status`)**:
   - If the student closes their browser, they can re-open CardMaker, click **Check Status**, and input either their 10-digit phone number or Member ID to locate their active record.
5. **Access & Storage (`/card/:memberId`)**:
   - The verified digital membership card displays immediately with high-contrast credentials, allotted seat number, validity dates, and authorized signature.
   - 1-click **Download PDF** creates an offline printable card.
   - 1-click **Share** copies or triggers Android/iOS native Web Share sheet.

---

### 4.2 The Administrator Journey (Review to Approval)

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Reception Desk Admin
    participant Portal as /admin Portal
    participant Backend as Apps Script & Sheet

    Admin->>Portal: Navigates to /admin/login & enters security key
    Portal-->>Admin: Authenticated session stored in sessionStorage
    Portal->>Backend: GET /exec?action=members
    Backend-->>Portal: Returns all records (Pending, Active, Expired)
    Admin->>Portal: Filters by "Pending" tab
    Admin->>Portal: Clicks "Review Details" on student card
    Admin->>Portal: Confirms cash/UPI fee & assigns specific seat number
    Admin->>Portal: Clicks "Approve Membership"
    Portal->>Backend: POST /exec (action: 'approve', memberId: '...')
    Backend-->>Portal: Returns success; updates row status in Google Sheet
    Portal-->>Admin: Green toast alert & moves student to "Active" list
    Admin->>Portal: (Optional) Clicks "Google Sheet" to view master sheet
```

#### Detailed Admin Workflow:
1. **Accessing the Portal**:
   - Admin goes to `/admin/login`. Default master credentials grant immediate session tokens.
2. **Dashboard Overview**:
   - **KPI Cards**: Real-time counters showing Total Members, Pending Requests, Active Members, and Expired Memberships.
   - **Category Tabs**: Instant filtering by `ALL`, `PENDING`, `ACTIVE`, `EXPIRED`, and `REJECTED`.
   - **Live Search**: Instant debounced search filtering by student name, father name, mobile number, or seat number.
3. **One-Click Actions**:
   - **Approve**: Immediately calculates `Valid Till`, flips status to `APPROVED`, card status to `READY/ACTIVE`, and stamps approval time.
   - **Reject**: Rejects fraudulent or unpaid submissions with explicit reason logging.
   - **Seat Allocation**: Seat number can be reassigned on the fly during review.
   - **Delete**: Safely purges obsolete or duplicate test records from both UI and Google Sheet.
4. **Direct Google Sheet Link**:
   - A single click on the green **"Open Google Sheet"** button opens the live spreadsheet in Google Drive for direct exports, bulk printing, or accounting audits.

---

## 5. Digital Membership Card Anatomy & PDF Engine

The CardMaker digital card is engineered to mimic the visual prestige of a physical laminated card while maintaining 100% digital convenience.

### Visual Architecture of the Card

```
+------------------------------------------------------------------------+
| [LOGO] Balaji Library / CardMaker                [ACTIVE / EXPIRED]    |
| (Orange Gradient Header)   Ph: 9806248236, 9630852930                  |
+------------------------------------------------------------------------+
|  Name: Suyash Mudgal                       [ Member ID: SR-2026-00042 ]|
|  Father's Name: Rajesh Mudgal                                          |
|  Date of Joining: 14/10/2026               [ Plan: 3 Months | Fee: 800]|
|  Seat: #14 (High-contrast gold badge)                                  |
|  Mob.: +91 9806248236                      [ VALID TILL: 14/01/2027 ]  |
|                                                                        |
|                                            Suyash Mudgal               |
|                                            --------------------------- |
|                                            Authorized Sign.            |
+------------------------------------------------------------------------+
|  कंसाना टावर, प्री सैनिक स्कूल के पास, गुड़ी-गुड़ा का नाका             |
|  (Green Emerald Footer Band)                                           |
+------------------------------------------------------------------------+
```

### High-Fidelity PDF Generation Engine (`cardUtils.js`)
- Utilizes `html-to-image` (`toPng`) with a pixel ratio multiplier of **2.0–3.0x** to ensure razor-sharp text reproduction even when printed on standard inkjet or laser printers.
- Encapsulates the image in `jsPDF` using standard credit card / ID-1 dimensions (85.6mm × 54mm aspect ratio), perfectly centered on an A4 page or formatted as a standalone wallet card.
- Retains custom Hindi fonts (e.g., `'Noto Sans Devanagari'`) through vector canvas font embedding.

---

## 6. QR Standee Generator & Reception Onboarding

Located at `/admin/qr`, CardMaker includes a built-in **Printable Reception Standee Studio**.

### Standee Features:
- **Zero Design Tool Needed**: No need for Canva or Photoshop; the system automatically builds an official branded standee with the venue's live domain embedded in the QR.
- **High-Density Vector QR**: Rendered at 800×800px with `Level H` error correction, ensuring it can be scanned even if the paper gets slightly wrinkled, stained, or viewed through phone glass glare.
- **Multiple Export Options**:
  1. **Print Standee (Direct)**: Uses CSS `@media print` rules to hide UI chrome and print an exact A4 poster directly to any connected printer.
  2. **Download PDF**: Formats an A4 portrait PDF (210mm × 297mm) centered with margins.
  3. **Download PNG**: High-resolution image for sharing on WhatsApp status or sending to flex banner printers.
  4. **Copy Link**: Copies the direct registration URL to share across broadcast lists.

---

## 7. Backend Architecture: Google Sheets & Apps Script

### 7.1 Database Schema (Columns A to O)

The Google Sheet titled **`LIBRARY'S DATA`** operates with a strict 15-column schema:

| Column | Header | Type | Example | Description |
|---|---|---|---|---|
| **A** | `Member ID` | String | `SR-2026-00042` | Unique auto-increment or UUID hash generated on submission |
| **B** | `Name` | String | `Suyash Mudgal` | Student's full registered name |
| **C** | `Father's Name` | String | `Rajesh Mudgal` | Guardian / father's name |
| **D** | `Mobile Number` | String | `9806248236` | 10-digit Indian phone number |
| **E** | `Seat Number` | String | `14` | Assigned study hall desk or seat number |
| **F** | `Membership Plan` | String | `3 Months` | `1 Month`, `3 Months`, `6 Months`, or `12 Months` |
| **G** | `Fee Paid` | Number | `800` | Payment received in INR (₹) |
| **H** | `Payment Date` | Date (ISO) | `2026-10-14` | Date payment was collected |
| **I** | `Joining Date` | Date (ISO) | `2026-10-14` | Date access commences |
| **J** | `Valid Till` | Date (ISO) | `2027-01-14` | Calculated automatically (`Joining Date + Plan duration`) |
| **K** | `Status` | Enum | `APPROVED` | `PENDING`, `APPROVED`, or `REJECTED` |
| **L** | `Card Status` | Enum | `READY` | `PENDING`, `READY`, `EXPIRED`, or `REJECTED` |
| **M** | `Card File URL` | String | `/card/SR-2026-00042`| Direct web URL to access digital card |
| **N** | `Created At` | ISO Timestamp | `2026-10-14T15:56:42.120Z` | Precise timestamp of form submission |
| **O** | `Approved At` | ISO Timestamp | `2026-10-14T16:02:10.450Z` | Precise timestamp of admin approval |

---

### 7.2 Serverless REST API Endpoints (`Code.gs`)

Google Apps Script deploys as an HTTP Web App accepting `doGet` and `doPost` requests:

#### `GET` Endpoints:
- `?action=ping`: Health check; returns connection status, sheet URL, and verified column schema.
- `?action=members`: Returns complete JSON array of all member records for the admin dashboard.
- `?action=member&memberId=SR-2026-XXXXX`: Returns details of a specific member.
- `?action=status&query=9806248236`: Searches active records by phone number or ID.

#### `POST` Endpoints (JSON or Form URL-encoded):
- `{ "action": "register", ...formData }`: Appends new row to `LIBRARY'S DATA`, generates `Member ID`, sets status to `PENDING`.
- `{ "action": "approve", "memberId": "..." }`: Locates matching row, updates Column K to `APPROVED`, Column L to `READY`, Column O to current timestamp.
- `{ "action": "reject", "memberId": "..." }`: Updates Column K to `REJECTED`.
- `{ "action": "delete", "memberId": "..." }`: Deletes row from Google Sheet.

---

### 7.3 Resilience & Dual-Mode Fallback

To guarantee zero downtime, CardMaker employs a **Dual-Mode Architecture**:
1. **Live Google Sheet Mode**: When `VITE_GOOGLE_APPS_SCRIPT_URL` is set, all reads and writes synchronize with Google Cloud in real time.
2. **Local Storage Fallback Mode**: If network connectivity drops or the Web App is undergoing maintenance, the client automatically falls back to browser `localStorage` and memory caching, ensuring no patron walk-in is ever lost or turned away.

---

## 8. Security, Authentication & Data Integrity

- **Admin Route Guarding**: Protected routes (`/admin`, `/admin/qr`) are guarded by `AdminAuthGuard.jsx`. Unauthorized direct URL entries are redirected to `/admin/login`.
- **CORS Handling**: `Code.gs` returns standard `ContentService.MimeType.JSON` with cross-origin allowances, avoiding browser pre-flight blocks.
- **Input Sanitization**: Phone numbers are stripped of non-numeric characters; names are trimmed and normalized before Google Sheet insertion.
- **No Direct Sheet Credential Exposure**: Google Sheet Service Account keys or OAuth passwords are never bundled into the client build. All communication flows through the Apps Script execution endpoint.

---

## 9. Step-by-Step Deployment & Configuration Guide

### Step 1: Deploy Google Apps Script Backend
1. Open Google Sheets and create a sheet named **`LIBRARY'S DATA`**.
2. Put the 15 headers into Row 1 (Cols A to O) as specified in [Section 7.1](#71-database-schema-columns-a-to-o).
3. Click **Extensions** > **Apps Script**.
4. Paste the code from `google-apps-script/Code.gs` and click **Save**.
5. Click **Deploy** > **New deployment** > Select **Web app**.
   - **Execute as**: `Me`
   - **Who has access**: `Anyone` *(Allows student phones to submit without Google logins)*
6. Copy the resulting Web App URL (`https://script.google.com/macros/s/.../exec`).

### Step 2: Configure Web Application
Create a `.env` file in the project root:
```env
VITE_GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec
VITE_APP_URL=https://your-domain.vercel.app
```
*(Or simply open `/admin`, click **"Connect Google Sheet"**, paste the URL, and click **Save & Connect**).*

### Step 3: Deploy Frontend to Vercel / Netlify
Run standard production build:
```bash
npm run build
```
Deploy the generated `dist/` directory or connect your GitHub repository directly to Vercel.

---

## 10. Maintenance, Troubleshooting & Operational FAQs

### Q1: What happens if an admin modifies a cell directly in Google Sheets?
**A**: Any edits made directly in the Google Sheet (e.g., updating a seat number or correcting a misspelled name) are immediately reflected in CardMaker upon dashboard refresh or status search!

### Q2: What if a student loses their digital card link?
**A**: They don't need to panic. They can navigate to `/status`, type their mobile phone number, and immediately re-open their live digital card and re-download the PDF.

### Q3: How do we update pricing or membership plans?
**A**: Plans (`1 Month`, `3 Months`, `6 Months`, `12 Months`) and fee inputs can be configured in `MembershipForm.jsx` or adjusted directly during admin review.

---
*Document Version: 2.4.0 — Maintained for CardMaker / Library's Solution.*
