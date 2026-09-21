# TTD Booking Assistant

> A modern Chrome extension for managing TTD pilgrim profiles, groups, form detection, autofill assistance, and seva cooldown tracking.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [How It Works](#how-it-works)
- [Pilgrim Profiles](#pilgrim-profiles)
- [Groups Management](#groups-management)
- [Autofill Engine](#autofill-engine)
- [Supported Field Mapping](#supported-field-mapping)
- [Eligibility & Cooldown Tracking](#eligibility--cooldown-tracking)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Installation & Setup](#installation--setup)
- [Testing & Quality Assurance](#testing--quality-assurance)
- [Privacy & Security](#privacy--security)
- [Disclaimer](#disclaimer)

---

## Overview

Securing quota allocations on the official Tirumala Tirupati Devasthanams (TTD) portal can be an intense, time-sensitive process. During major quota drops (such as Special Entry Darshan ₹300, Electronic DIP registrations, Arjitha Sevas, and Accommodation), booking slots often fill up within minutes.

Manually entering multi-field details for several devotees—including full legal names, ages, genders, photo ID proofs, ID numbers, and booking-level contact details—under high server load and tight checkout session timers is slow, stressful, and prone to typographical errors.

**TTD Booking Assistant** is a client-side browser extension that streamlines this process:
- It securely stores devotee profiles and family/pilgrim groups locally in your browser.
- It dynamically inspects active TTD booking forms and determines the available rows and input layouts.
- With one click, it assists in populating devotee details and booking-level general information in the exact requested order.
- It tracks previous darshan/seva **Booked Dates** to estimate applicable service cooldown periods before you book.

> **IMPORTANT SAFETY NOTICE**:  
> **TTD Booking Assistant is strictly a form-filling assistant.** It **never** automatically clicks "Continue", "Submit", or "Pay", never bypasses CAPTCHAs, and never automates financial transactions or ticket bookings. The user remains entirely in control and is personally responsible for reviewing all entered data, solving CAPTCHAs, and manually completing the booking on the official TTD portal.

---

## Key Features

### 1. Pilgrim Profile Management
- Store comprehensive devotee profiles with client-side validation.
- Supports core demographic data: Full Legal Name, Age, Gender (Male, Female, Transgender), Photo ID Proof Type (Aadhaar Card, Passport, Voter ID), and Photo ID Number.
- Supports optional contact/address details: Mobile Number, Email Address, Residential Address, City, State, Country, and Pincode.
- Built-in sensitive data masking (Aadhaar/ID numbers and email addresses are masked in UI views).

### 2. Multi-Pilgrim Selection & Row Ordering
- Select multiple individual devotees with deterministic selection ordering.
- Row order is strictly preserved: the first selected pilgrim maps to TTD Row 1, the second to TTD Row 2, etc.
- Real-time row capacity warnings if the number of selected pilgrims exceeds available TTD form rows.

### 3. Group Management & One-Click Group Autofill
- Organize devotees into reusable groups (e.g., "Family Trip", "Friends Group", "Parents").
- Active group state toggle: designate an active group with one click.
- Direct group autofill: fills all group members directly from the Groups page into the active TTD booking form in exact deterministic sequence.

### 4. TTD Website & Form Detection
- Real-time status detection when browsing official TTD booking domains (`ttdevasthanams.ap.gov.in`, `tirupatibalaji.ap.gov.in`).
- Detects whether the current active tab is an active booking form or an informational page.
- Direct "Open TTD Website" shortcut launcher on the dashboard.

### 5. Adaptive Dynamic Form Detection
- Scans the DOM for available pilgrim rows and field containers without relying on rigid single-selector assumptions.
- Adapts seamlessly to standard horizontal table grid layouts and responsive vertical card containers on compact viewports and mobile-responsive screens.

### 6. Booking-Level General Details Autofill
- Intelligently detects booking-level "General Details" sections (commonly present in Seva registration and Electronic DIP forms) containing fields such as **Email Address**, **City**, **State**, **Country**, and **Pincode**.
- Fills booking-level details strictly once per booking without duplicating them into devotee rows or breaking when the section is absent (e.g., standard ₹300 Special Entry Darshan forms).

### 7. Eligibility & Seva Cooldown Tracking
- Tracks locally recorded previous bookings to monitor cooldown status across **8 official TTD services**.
- Uses the **Booked Date** (the scheduled Darshan/Visit date) to drive calendar arithmetic in Indian Standard Time (IST).
- Multi-identity evaluation across Devotee Profiles, Aadhaar numbers, Photo IDs, and TTD Login Account Email/Mobile contacts.
- Strict advisory-only statuses that clearly inform devotees without claiming absolute backend authority.

### 8. Quota Release Schedules
- Pre-configured reference calendar of monthly TTD quota release rules and typical release timings (e.g., DIP quota on the 18th, General Arjitha on the 20th, ₹300 SED on the 24th, Accommodation on the 24th).

### 9. 100% Client-Side Privacy
- All profiles, groups, and booking history are saved exclusively in Chrome's local storage (`chrome.storage.local`).
- Zero external tracking, zero analytics, zero third-party servers, and zero remote data transmission.

---

## How It Works

```
  1. Open Portal                2. Extension Check             3. Select Devotees
+--------------------+       +-----------------------+       +-------------------+
|  TTD Booking Page  | <---> |  Detects Form & Rows  | <---  |  Select Pilgrims  |
|  (Official Domain) |       |  (Responsive Adapters)|       |  or Saved Group   |
+--------------------+       +-----------------------+       +-------------------+
                                         |
                                         v
                             4. One-Click Autofill
                             +-----------------------+
                             |  - General Details    |
                             |  - Devotee 1 -> Row 1 |
                             |  - Devotee 2 -> Row 2 |
                             |  - Devotee N -> Row N |
                             +-----------------------+
                                         |
                                         v
                             5. Review & Manual Action
                             +-----------------------+
                             |  User verifies data,  |
                             |  solves CAPTCHA, and  |
                             |  manually submits     |
                             +-----------------------+
```

1. **Navigate to the official TTD portal**: Log in and proceed to your desired Darshan, Seva, or Accommodation booking form.
2. **Open the extension popup**: The extension inspects the active browser tab via the content script to detect form readiness.
3. **Choose devotees**: Select individual pilgrim profiles from the **Pilgrims** tab or select a group on the **Groups** tab.
4. **Detect available rows**: The extension counts available input rows on the TTD page and checks if the count matches your selection.
5. **Autofill**: Click **Fill Form** (or **Fill This Group**). The content script populates:
   - General booking details (Email, City, State, Country, Pincode) if the form requests them.
   - Devotee rows sequentially (Row 1 = Pilgrim 1, Row 2 = Pilgrim 2, etc.).
6. **Review and Submit**: Inspect the form on the TTD website, confirm all values, complete the CAPTCHA, and proceed to payment manually.

---

## Pilgrim Profiles

Profiles represent individual devotees. The extension allows you to create, edit, view, and manage unlimited profiles.

### Supported Fields

| Field Name | Description | Mandatory | Validation / Format |
|---|---|---|---|
| **Full Name** | Full legal name as shown on official government ID | Yes | Alphabetic string (max 100 characters) |
| **Age** | Age in completed years | Yes | Integer between 1 and 120 |
| **Gender** | Gender identity | Yes | `Male`, `Female`, `Transgender` |
| **Photo ID Proof** | Government ID type | Yes | `Aadhaar Card`, `Passport`, `Voter ID` |
| **Photo ID Number** | Official identification number | Yes | 12-digit Aadhaar / alphanumeric Passport or Voter ID |
| **Email Address** | Devotee email address | No | Standard email format |
| **Mobile Number** | 10-digit Indian mobile number | No | 10 digits (`6-9` start prefix) |
| **Address** | Street / residential address | No | Text string |
| **City** | City or town of residence | No | Text string |
| **State** | State / province | No | Text string |
| **Country** | Country of residence | No | Defaults to `India` |
| **Pincode** | Postal / PIN code | No | 6-digit postal code |
| **Notes** | Private notes or preferences | No | Free-form text |

Profiles can be selected individually using checkboxes or in bulk via **Select All**. The order in which devotees are selected defines their row assignment during autofill.

---

## Groups Management

For families, travel groups, or regular pilgrim parties, the **Groups** feature allows you to bundle devotees into a single entity.

- **Create & Organize**: Assign a custom group name (e.g., "Family Tirupati Trip") and add saved devotees.
- **Deterministic Member Order**: Reorder members within a group to ensure specific devotees always occupy Row 1, Row 2, etc.
- **Active Group Selection**: Selecting a group sets it as active across the extension, automatically updating devotee selections.
- **Direct Group Autofill**: Trigger autofill directly from the group card on the Groups tab without needing to switch tabs.
- **Capacity Validation**: Automatically verifies whether the target TTD form has enough available rows before initiating autofill.

---

## Autofill Engine

The autofill engine is designed for resilience against the complex, dynamic DOM structures utilized by modern TTD booking pages (built on Angular and modern front-end frameworks).

### Architecture Highlights

- **Dynamic Re-Querying**: Instead of relying on static DOM snapshots, the engine queries the DOM inside isolated row containers right before each field is populated.
- **Synthetic & Native Event Dispatching**: Standard programmatic input assignments are frequently ignored by reactive frameworks (Angular `ControlValueAccessor`). The engine sets the native input property (`HTMLInputElement.prototype.value`) and dispatches bubbling `input`, `change`, and `blur` events to ensure form controls register the data.
- **Select & Radio Fallback Strategies**: Supports native `<select>` dropdowns, custom select wrappers (`mat-select`, `.mat-select-trigger`), and radio buttons (`input[type="radio"]`), matching both value attributes and display text (case-insensitive).
- **Responsive & Small Viewport Support**: Detects and adapts to:
  - Traditional desktop horizontal table rows (`table tbody tr`, `.row`, `.pilgrim-row`).
  - Mobile-responsive vertical card containers (`.card`, `.devotee-card`, `.pilgrim-card`, `.mat-card`).
- **Safety Guarantee (FILL ONLY)**: The engine exclusively writes values into input controls. It contains zero logic to click submission buttons, navigate pages, or trigger automated transactions.

---

## Supported Field Mapping

The extension dynamically detects fields present on the active page and fills only what is requested:

### Core Pilgrim Row Mapping (Every Devotee Row)

| Pilgrim Profile Property | TTD Form Control Attribute / Selector | Target Input Type |
|---|---|---|
| `profile.fullName` | `name`, `fullName`, `devoteeName`, `[formcontrolname*="name"]` | Text input |
| `profile.age` | `age`, `[formcontrolname*="age"]` | Number / Text input |
| `profile.gender` | `gender`, `[formcontrolname*="gender"]`, radio buttons | Select dropdown or Radio button |
| `profile.idType` | `idType`, `photoIdProof`, `[formcontrolname*="proof"]` | Select dropdown |
| `profile.idNumber` | `idNumber`, `photoIdNumber`, `[formcontrolname*="idNumber"]` | Text input |

### Optional Booking-Level General Details (Detected Seva Forms)

| Booking General Details | TTD Form Control Attribute / Selector | Description |
|---|---|---|
| `generalDetails.email` | `email`, `emailAddress`, `[formcontrolname*="email"]` | Booking confirmation email |
| `generalDetails.city` | `city`, `town`, `[formcontrolname*="city"]` | City of residence |
| `generalDetails.state` | `state`, `province`, `[formcontrolname*="state"]` | State of residence |
| `generalDetails.country` | `country`, `[formcontrolname*="country"]` | Country of residence |
| `generalDetails.pincode` | `pincode`, `pinCode`, `zip`, `[formcontrolname*="pin"]` | Postal PIN code |

*Note: General Details are filled strictly once per booking at the top of the form, while pilgrim fields are filled row-by-row.*

---

## Eligibility & Cooldown Tracking

TTD enforces cooldown intervals on several darshan and seva categories to ensure equitable distribution among devotees. The extension provides a local tracking engine to record and evaluate eligibility before entering a booking queue.

### The Meaning of "Booked Date"

> **IMPORTANT**:  
> In TTD Booking Assistant, **Booked Date** refers strictly to the **scheduled Darshan/Visit date** for which the seva or ticket was booked.  
> It is **NOT** the date the ticket was purchased. Cooldown calculations start on the scheduled Darshan date.

*Example*: If a devotee purchased a ticket on August 1, 2026 for a Darshan date of August 17, 2026, the **Booked Date** is `2026-08-17`. Any cooldown interval (e.g., 7 days) starts from August 17, 2026.

### Configured TTD Service Rules

| Service Name | Service Identifier | Configured Cooldown | Identity Check Scope |
|---|---|---|---|
| **Arjitha Sevas — Electronic Dip** | `srv_dip_sevas` | 180 Days (6 Months) | Pilgrim + Aadhaar + Account Email + Mobile |
| **General Arjitha Sevas** | `srv_general_arjitha` | 180 Days (6 Months) | Pilgrim + Aadhaar + Account Email + Mobile |
| **Special Entry Darshan (₹300)** | `srv_sed_300` | No Technical Cooldown | Transaction / quota limit based |
| **Tirumala Accommodation** | `srv_accommodation_tirumala` | 90 Days (3 Months) | Pilgrim + Aadhaar + Mobile + Account |
| **Tirupati Accommodation** | `srv_accommodation_tirupati` | 90 Days (3 Months) | Pilgrim + Aadhaar + Mobile + Account |
| **SRIVANI Trust Darshan** | `srv_srivani` | 7 Days | Pilgrim + Aadhaar + Photo ID |
| **Angapradakshinam Tokens** | `srv_angapradakshinam` | 180 Days (6 Months) | Pilgrim + Aadhaar |
| **Senior Citizen / Differently Abled** | `srv_senior_differently_abled` | 90 Days (3 Months) | Pilgrim + Aadhaar + Photo ID |

### Advisory Status Terminology

All eligibility assessments are strictly informational advisories based on locally recorded history:

- `✓ No Active Local Restriction`: The recorded cooldown period has elapsed.
- `⏳ Cooldown Active`: Cooldown is currently active (displays remaining calendar days and end date).
- `⚠ History Missing`: No previous booking for this service is recorded in local storage.
- `ⓘ Account Check Required`: Service cooldown is tied to TTD account credentials (email/mobile).
- `✓ No Configured Cooldown`: Service does not impose a calendar-day cooldown (e.g., ₹300 SED).

---

## Architecture

The project is built using modern web technologies and adheres to Chrome Extension Manifest V3 standards:

- **Language**: [TypeScript](https://www.typescriptlang.org/) (Strict mode, full type-safety)
- **UI Framework**: [React 19](https://react.dev/)
- **Build System**: [Vite 6](https://vitejs.dev/) with multi-target configuration
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Testing**: [Vitest](https://vitest.dev/) with [jsdom](https://github.com/jsdom/jsdom)

### Subsystem Overview

```
                      +----------------------------------+
                      |         Chrome Extension         |
                      |            Manifest V3           |
                      +----------------------------------+
                                        |
       +--------------------------------+--------------------------------+
       |                                |                                |
       v                                v                                v
+---------------+               +---------------+               +-----------------+
|   Popup UI    |               |  Background   |               | Content Script  |
|  (React 19)   |               |Service Worker |               | (DOM Engine)    |
+---------------+               +---------------+               +-----------------+
       |                                |                                |
       |-- App.tsx                      +-- Lifecycle                    |-- RealTTDDOM
       |-- Navigation / Header          +-- Tab updates                  |   Adapter
       |-- Pilgrims / Groups            +-- Permissions                  |-- Dynamic Form
       |-- Autofill / Eligibility                                        |   Detector
       |                                                                 +-- Event Relay
       +--------------------------------+--------------------------------+
                                        |
                                        v
                      +----------------------------------+
                      |          Storage Service         |
                      |     (chrome.storage.local)       |
                      +----------------------------------+
                                        |
                                        v
                      +----------------------------------+
                      |        Eligibility Engine        |
                      |    (Pure IST Date Arithmetic)    |
                      +----------------------------------+
```

1. **Popup Application (`src/popup.tsx`, `src/App.tsx`)**:
   - Manages extension tabs: Dashboard, Pilgrims, Groups, Releases, Eligibility, and Autofill.
   - Communicates with the active web tab via `chrome.tabs.sendMessage`.
2. **Content Script (`src/content/index.ts`)**:
   - Injected into supported TTD domains.
   - Listens for inspection and fill requests from the popup.
   - Executes DOM querying and form population via `RealTTDDOMAdapter`.
3. **Background Service Worker (`src/background/index.ts`)**:
   - Coordinates extension installation, lifecycle events, and tab monitoring.
4. **Autofill Engine (`src/services/autofillEngine.ts`)**:
   - Contains `RealTTDDOMAdapter` with multi-strategy selectors for inputs, dropdowns, and radio elements.
5. **Storage Layer (`src/storage/storageService.ts`)**:
   - Implements schema migration, versioning (`StorageSchemaV1`), and immutable CRUD operations over `chrome.storage.local`.
6. **Eligibility Service (`src/services/eligibilityService.ts`)**:
   - Pure, idempotent calculation functions performing calendar-day arithmetic in IST.

---

## Project Structure

```
ttd-booking-assistant/
├── public/
│   ├── manifest.json              # Chrome Extension Manifest V3 configuration
│   └── icon.png                   # Extension toolbar and dashboard icons
├── src/
│   ├── __tests__/                 # Vitest automated test suites
│   │   ├── autofillFieldMappingRegression.test.ts
│   │   ├── directGroupAutofill.test.ts
│   │   ├── dynamicFormDetection.test.ts
│   │   ├── eligibilityService.test.ts
│   │   ├── foundation.test.ts
│   │   ├── generalDetailsPersistence.test.ts
│   │   ├── groupActiveStateUI.test.tsx
│   │   ├── groupManagement.test.ts
│   │   └── responsiveAutofill.test.ts
│   ├── background/
│   │   └── index.ts               # Background service worker entry
│   ├── components/
│   │   └── layout/                # Common layout components (Header, Navigation)
│   ├── config/
│   │   └── constants.ts           # Storage keys, limits, and defaults
│   ├── content/
│   │   └── index.ts               # Injected content script entry point
│   ├── domain/
│   │   ├── bookingHistory.ts      # Booking history and identity check models
│   │   └── ttdServiceRules.ts     # 8 TTD services catalog and cooldown rules
│   ├── features/
│   │   ├── autofill/              # Autofill status and action cards
│   │   ├── eligibility/           # Devotee & group eligibility modals, account card
│   │   ├── groups/                # Group modal and group card components
│   │   └── pilgrims/              # Add/edit pilgrim modal, general details card
│   ├── pages/
│   │   ├── AutofillPage.tsx       # Live form inspection & autofill execution
│   │   ├── DashboardPage.tsx      # Welcome overview & quick TTD portal link
│   │   ├── EligibilityPage.tsx    # Devotee eligibility search, filter & status
│   │   ├── GroupsPage.tsx         # Group management, member reordering & autofill
│   │   ├── PilgrimsPage.tsx       # Devotee profile management & general details
│   │   └── ReleasesPage.tsx       # Quota release schedule calendar
│   ├── services/
│   │   ├── autofillEngine.ts      # RealTTDDOMAdapter & form automation logic
│   │   ├── eligibilityService.ts  # Pure cooldown & eligibility calculations
│   │   ├── ensureContentScript.ts # Content script dynamic injection fallback
│   │   └── ttdClient.ts           # Chrome messaging bridge to content script
│   ├── storage/
│   │   ├── initialData.ts         # Default services and initial storage state
│   │   ├── storageAdapter.ts      # chrome.storage.local abstraction layer
│   │   └── storageService.ts      # Schema migration, caching & CRUD operations
│   ├── types/                     # TypeScript domain interfaces
│   ├── utils/
│   │   ├── dateTime.ts            # IST date formatting and arithmetic
│   │   ├── id.ts                  # Unique ID generator
│   │   └── validators.ts          # Aadhaar, email, mobile, and age validators
│   ├── App.tsx                    # Root application component
│   └── popup.tsx                  # Popup mounting point
├── .gitignore                     # Git exclusion rules (node_modules, dist, etc.)
├── index.html                     # Extension popup HTML entry
├── package.json                   # Project dependencies and npm scripts
├── tsconfig.json                  # TypeScript compiler options
├── vite.config.ts                 # Main Vite config for popup and background
└── vite.content.config.ts         # Dedicated Vite config for content script IIFE
```

---

## Installation & Setup

### Prerequisites

- [Node.js](https://nodejs.org/) (version 18.0.0 or higher recommended)
- [npm](https://www.npmjs.com/) (version 9.0.0 or higher)
- Google Chrome or any Chromium-based browser (Brave, Edge, Opera, etc.)

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/ttd-booking-assistant.git
cd ttd-booking-assistant
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Build the Extension

Compile the TypeScript source code and build the production bundles:

```bash
npm run build
```

This compiles both the popup/background bundles and the content script bundle into the `dist/` directory.

### 4. Load the Extension in Google Chrome

1. Open Google Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode** using the toggle switch in the top-right corner.
3. Click the **Load unpacked** button in the top-left corner.
4. Select the `dist/` folder inside your cloned `ttd-booking-assistant` project directory.
5. The **TTD Booking Assistant** icon will now appear in your browser's extension toolbar. Pin it for quick access.

---

## Testing & Quality Assurance

The project includes an automated test suite with **182 unit and integration tests** across 9 test suites using [Vitest](https://vitest.dev/) and [jsdom](https://github.com/jsdom/jsdom).

### Run Test Suite

```bash
npm test
```

### Run TypeScript Type Check

```bash
npm run typecheck
```

### Test Coverage Areas

- **Autofill DOM Interaction**: Verifies real TTD DOM row detection, multi-row filling, and non-submission safety invariants.
- **Responsive Layouts**: Validates vertical card containers and compact mobile-responsive layouts.
- **Field-to-Data Mapping**: Asserts correct placement of Full Name, Age, Gender, Photo ID Proof, and Photo ID Number without value swapping.
- **Booking-Level General Details**: Verifies that Email, City, State, Country, and Pincode are filled strictly once per booking.
- **Eligibility & Cooldown**: Verifies 180-day, 90-day, and 7-day cooldown calculations from scheduled Darshan Booked Dates.
- **Storage & Migrations**: Verifies schema upgrades, legacy field migration, and data integrity.

---

## Privacy & Security

- **Strictly Local Storage**: All devotee profiles, identification numbers, and booking history remain on your local machine in Chrome's sandboxed storage.
- **No Remote Telemetry**: The extension contains no external network requests, third-party analytics, or remote logging.
- **Sensitive Data Masking**: Aadhaar numbers and photo ID numbers are automatically masked in overview screens to prevent shoulder surfing.
- **Minimal Permissions**: The extension only requests `storage`, `activeTab`, and `scripting` permissions on official TTD domains (`ttdevasthanams.ap.gov.in` and `tirupatibalaji.ap.gov.in`).

---

## Disclaimer

This extension is an independent, open-source tool developed to assist devotees with form filling and profile management. It is **not** affiliated with, endorsed by, authorized by, or in any way officially connected with the **Tirumala Tirupati Devasthanams (TTD)** or any government organization.

The official TTD booking portal is located at [https://ttdevasthanams.ap.gov.in](https://ttdevasthanams.ap.gov.in).
