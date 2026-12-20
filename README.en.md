**Language:** [فارسی](README.md) | English

# Azmayar App 🩺🔬

> **An intelligent, secure and advanced system for reading and professionally interpreting medical lab reports in plain, easy-to-understand Persian**  
> *Combining a deterministic clinical rules engine with generative AI to raise patient awareness and support healthcare professionals*

🌐 **Live website:** [azmayarapp.ir](https://azmayarapp.ir)

---

[![Node.js](https://img.shields.io/badge/Node.js-20+-68a063?style=flat-square&logo=node.js)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?style=flat-square&logo=vite)](https://vitejs.dev/)
[![Expo](https://img.shields.io/badge/Expo-SDK%2058-000020?style=flat-square&logo=expo)](mobile/)
[![Tests](https://img.shields.io/badge/Tests-1580%2B%20Passing-brightgreen?style=flat-square)](khanesh-server/)
[![Clinical Engine](https://img.shields.io/badge/Clinical%20Engine-Deterministic-0284c7?style=flat-square)](khanesh-server/rules/)
[![Security](https://img.shields.io/badge/Security-Policy%20%26%20Zero%20Leak-success?style=flat-square)](SECURITY.md)
[![License](https://img.shields.io/badge/License-Fair--Source%20%2F%20Noncommercial-blueviolet?style=flat-square)](LICENSE)

---

## Table of Contents

- [About Azmayar App](#about-azmayar-app)
- [Core Clinical Principle: Why AI Does Not Judge](#core-clinical-principle-why-ai-does-not-judge)
- [Key Features](#key-features)
  - [1. Multi-Channel Reading (Image, PDF and Manual Entry)](#1-multi-channel-reading-image-pdf-and-manual-entry)
  - [2. Powerful Clinical Engine Covering More Than 300 Markers](#2-powerful-clinical-engine-covering-more-than-300-markers)
  - [3. Dual View: Simple (Patient) and Expert (Healthcare Professionals)](#3-dual-view-simple-patient-and-expert-healthcare-professionals)
  - [4. Phenotypic Biological Age Calculation (Levine PhenoAge)](#4-phenotypic-biological-age-calculation-levine-phenoage)
  - [5. History Tracking and Smart Visit Comparison Based on RCV](#5-history-tracking-and-smart-visit-comparison-based-on-rcv)
  - [6. Colour, Standard PDF Report Generation](#6-colour-standard-pdf-report-generation)
- [Repository Structure and Modules](#repository-structure-and-modules)
- [Tech Stack](#tech-stack)
- [Local Setup and Running (Quick Start)](#local-setup-and-running-quick-start)
  - [Prerequisites](#prerequisites)
  - [Backend Setup](#backend-setup)
  - [Frontend Setup](#frontend-setup)
  - [Mobile App Setup](#mobile-app-setup)
- [Mobile App (Expo / React Native)](#mobile-app-expo--react-native)
- [Quality, Tests and Validation Gates](#quality-tests-and-validation-gates)
- [Scientific Sources and Clinical References](#scientific-sources-and-clinical-references)
- [Privacy and Data Security](#privacy-and-data-security)
- [Medical Disclaimer](#medical-disclaimer)
- [Software License, Security and Copyright Boundaries](#software-license-security-and-copyright-boundaries)

---

## About Azmayar App

Medical lab reports are full of abbreviations, complex units and confusing numbers. In many cases, patients either suffer needless anxiety from general internet searches while waiting to see their doctor, or conversely overlook genuine warning signs.

**Azmayar App** combines clinical medical knowledge, precise mathematical computation and modern AI to read the lab report, assess each parameter against the reference range appropriate to the user's age and sex, track multi-marker patterns, and finally present a clear, reassuring, evidence-based and categorised interpretation in Persian.

---

## Core Clinical Principle: Why AI Does Not Judge

> **The project's golden rule:** large language models (LLMs) never, under any circumstances, judge whether numbers are normal or abnormal, how severe a deviation is, or whether referral is necessary.

Language models are prone to hallucination in numerical computation, memorising laboratory ranges and grasping clinical sensitivities. That is why, in Azmayar App:

```
┌──────────────────────────────────────────────────────────┐
│  User input (report photo / PDF file / manual entry)     │
└────────────────────────────┬─────────────────────────────┘
                             ▼
┌──────────────────────────────────────────────────────────┐
│  Value extraction and unified name/unit mapping          │
└────────────────────────────┬─────────────────────────────┘
                             ▼
┌──────────────────────────────────────────────────────────┐
│  Deterministic clinical rules engine                     │
│  - Precise range matching by age, sex and pregnancy      │
│  - Multi-marker pattern detection                        │
│  - Derived indices (eGFR, Mentzer, FIB-4, AIP, ...)      │
│  - Referral urgency (emergency, soon, this_week, ...)    │
│  - Mandatory statements (must_say) and key clinical notes│
└────────────────────────────┬─────────────────────────────┘
                             ▼
┌──────────────────────────────────────────────────────────┐
│  AI model (only as a writing pen / Formatter)            │
│  - Rewrites precomputed statements in fluent Persian     │
│  - Preserves all numbers and clinical factors unchanged  │
│  - Orders paragraphs by clinical importance              │
└────────────────────────────┬─────────────────────────────┘
                             ▼
┌──────────────────────────────────────────────────────────┐
│  Final display in the interactive dashboard              │
│  (simple and expert views)                               │
└──────────────────────────────────────────────────────────┘
```

---

## Key Features

### 1. Multi-Channel Reading (Image, PDF and Manual Entry)
- **Smart OCR with machine vision:** direct reading of phone photos or scanned reports, noise correction, rotation fixing, and conversion of Persian digits and complex laboratory tables.
- **Direct PDF upload:** direct extraction of text layers and standardisation with `pdf.js` for laboratories that provide digital reports.
- **Advanced manual entry form:** direct entry of 46 common numeric tests and 10 urinalysis rows, with digit validation and reference-range preview (alongside a guide to ~300 tests on the web and engine support for hundreds of names and markers in photo/PDF reading).

### 2. Powerful Clinical Engine Covering More Than 300 Markers
The Azmayar clinical engine (`khanesh-server/rules/`) covers broad domains:
- **Haematology and blood:** complete CBC, red-cell indices (MCV, MCH, MCHC, RDW), peripheral blood smear, platelets and WBC differential count.
- **Biochemistry and metabolic:** blood glucose (fasting, random, HbA1c, two-step pregnancy test), lipids (cholesterol, TG, LDL, HDL, ApoB, Lp(a)), urea, creatinine, uric acid.
- **Liver and gastrointestinal:** liver enzymes (ALT, AST, ALP, GGT), total and direct bilirubin, albumin, total protein, hepatitis tests and faecal occult blood (FIT/FOBT).
- **Electrolytes and blood gases:** sodium, potassium, chloride, calcium, phosphorus, magnesium, blood gases and anion gap.
- **Endocrine and hormones:** thyroid (TSH, Free T4, T3, Anti-TPO, Anti-Tg), vitamin D, iron and ferritin, cortisol, prolactin, testosterone, estradiol, FSH, LH.
- **Urine, body fluids and serology:** complete urinalysis (dipstick and microscopic), 24-hour urine, synovial and pleural fluid, rheumatoid factors and autoimmune antibodies (ANA, Anti-dsDNA, Anti-CCP).
- **Derived indices and clinical formulas:**
  - Mentzer Index to distinguish iron deficiency from thalassaemia minor
  - Kidney function estimation with eGFR (CKD-EPI 2021)
  - Corrected calcium and corrected sodium in hyperglycaemia
  - Liver fibrosis index FIB-4 and atherogenic index of plasma AIP

### 3. Dual View: Simple (Patient) and Expert (Healthcare Professionals)
- **Simple view (patient):** aimed at reducing anxiety and educating; contains a clear summary, highlighting of items needing action, a transparent timeline for seeing a doctor, and answers to common questions.
- **Expert view:** for physicians and healthcare professionals; includes CTCAE deviation grades, pathophysiological mechanism explanation, drug-interaction warnings and direct references to clinical guidelines.

### 4. Phenotypic Biological Age Calculation (Levine PhenoAge)
The biological-age module, based on the validated formula from **Yale University and Dr Morgan Levine (Levine et al., 2018)** with 9 biomarkers (albumin, creatinine, glucose, CRP/hs-CRP, lymphocytes, WBC, MCV, ALP and RDW), assesses the body's physiological wear relative to chronological age.

### 5. History Tracking and Smart Visit Comparison Based on RCV
Azmayar lets users compare their lab visits over time. Comparison is not done with a simple percentage, but measured against the **Reference Change Value (RCV)** threshold, so that changes from the body's natural fluctuations are separated from genuine clinical changes.

### 6. Colour, Standard PDF Report Generation
The ability to download a beautiful, clean and structured PDF of the result and interpretation summary for printing or presenting directly to the treating physician.

---

## Repository Structure and Modules

This repository contains the following independent yet integrated parts:

```text
khanesh-project/
├── khanesh/                  # Modern application frontend (React 19 + Vite)
│   ├── src/
│   │   ├── onboarding/       # User entry flow, SMS authentication and profile
│   │   ├── content/          # Knowledge base of 300 tests, drug interactions and pre-analytical errors
│   │   ├── App.jsx           # Route management, dynamic SEO and status codes
│   │   ├── Landing.jsx       # Interactive, modern, fully responsive landing page
│   │   ├── Tafsir.jsx        # Main interpretation page, score dashboard and results display
│   │   ├── ContactPage.jsx   # Support contact page and message submission
│   │   └── ResultReport.jsx  # Colour report and PDF print generation module
│   └── scripts/              # Sitemap generation and static SEO pre-render scripts
│
├── khanesh-server/           # Application backend (Node.js + Express)
│   ├── rules/                # Deterministic clinical core (Rules Engine)
│   │   ├── patterns_*.js     # Rule modules separated by clinical specialty
│   │   ├── score.js          # Unified lab-report scoring system
│   │   ├── pheno_age.js      # Levine phenotypic biological-age calculator
│   │   ├── history.js        # Time-series analysis with RCV thresholds
│   │   └── guidelines.js     # Registry of sources, guidelines and medical evidence
│   ├── avalaiClient.js       # Client for vision and language models (with error handling)
│   ├── database.js           # SQLite database management with secure local storage
│   ├── notifier.js           # System notifications and support messages to Telegram and email
│   ├── auth.js               # Token authentication and verification-code sending via SMS.ir
│   └── server.js             # Main API server and analysis pipeline
│
├── mobile/                   # Android/iOS mobile app (Expo SDK 58 + React Native + expo-router)
│   ├── src/app/              File-based screens: home, history, tests, challenges, profile, interpretation, result
│   ├── src/lib/              API client (startJob/pollJob) · engine (server-output display) · history, challenges, payment, theme
│   ├── src/content/khanesh/  ⚙️ Generated from khanesh/src by scripts/sync-content.mjs — do not edit manually
│   └── README.md             Setup, EAS build and app development rules
├── deploy/                   # Production deployment scripts, Nginx, SSL and systemd services
├── MEDICAL_RULES.md          # Clinical document and medical decision log (Single Source of Truth)
└── CLAUDE.md                 # Engineering incident log and detailed project rules guide
```

---

## Tech Stack

### Frontend (Client-Side)
- **Framework:** React 19 with a no-heavy-dependencies approach (Pure CSS Tokens & Modern Hooks)
- **Build tool:** fast Vite 8 with chunk optimisation
- **Routing and SEO:** React Router 7 + automatic generation of 305 SEO-optimised static pages and a dynamic sitemap
- **Visual design:** standard RTL styles, eye-pleasing typography with the Vazirmatn and Estedad fonts, OLED/Dark and Jade Laboratory colour systems
- **Document processing:** standard PDF.js with WebAssembly support for local file processing

### Backend (Server-Side)
- **Runtime:** Node.js v20+ / ESM
- **Framework:** Express.js with rate limiting and input validation
- **Database:** SQLite3 in WAL mode with user-data protection
- **Clinical rules engine:** dedicated pure-JS architecture with no overhead, layered coverage
- **AI communication:** AvalAI API (Gemini 2.5 Flash and GPT-4o-mini models for OCR and formatting)
- **Auxiliary services:** SMS.ir verification SMS gateway, Telegram support bot and email SMTP service

### Mobile App (Client — Android / iOS)
- **Framework:** Expo SDK 58 + React Native 0.88 + React 19, routing with expo-router (typed routes) and React Compiler
- **Language and direction:** Persian with forced RTL (`expo-localization` with `forcesRTL`), Vazirmatn font, light/dark palettes
- **Document processing:** PDF.js inside the app (no CDN and no Worker) — the server only receives images
- **Local storage:** history and challenges on device (AsyncStorage; SQLite only for the theme key), login token in `expo-secure-store`
- **Output:** APK (`preview` profile) and AAB for Google Play (`production` profile) with EAS — details: [`mobile/README.md`](mobile/README.md)

---

## Local Setup and Running (Quick Start)

### Prerequisites
- **Node.js** version 20 or higher
- **Git**
- **npm** package manager

### Backend Setup

```bash
cd khanesh-server

# Install packages
npm install

# Create the environment variables file
cp .env.example .env   # or create .env manually
```

Sample `khanesh-server/.env` settings:
```env
PORT=8787
AVALAI_API_KEY=your_avalai_api_key_here
AVALAI_BASE_URL=https://api.avalai.ir/v1
TEXT_MODEL=gpt-4o-mini
VISION_MODEL=gemini-2.5-flash
JWT_SECRET=your_secure_random_jwt_secret
AUTH_REQUIRED=false
SMSIR_API_KEY=your_sms_ir_key
SMSIR_TEMPLATE_ID=your_template_id
TELEGRAM_NOTIFY_BOT_TOKEN=your_telegram_bot_token
TELEGRAM_NOTIFY_CHAT_ID=your_telegram_chat_id
```

Run the server:
```bash
npm start
# or in development mode with automatic restart:
npm run dev
```

### Frontend Setup

In a separate terminal:

```bash
cd khanesh

# Install packages
npm install

# Run the Vite development server
npm run dev
```
The application will be available at `http://localhost:5173` and forwards `/api/*` requests to the backend on port `8787`.

### Mobile App Setup

```bash
cd mobile
npm install
cp .env.example .env.local   # EXPO_PUBLIC_API_URL — release builds accept https:// only
npx expo start
```

The Android emulator sees the host at `http://10.0.2.2:8787`; for a real phone, provide the Windows local-network IP. `prestart` syncs the knowledge-base data from `khanesh/src`. Build APK/AAB with the `eas.json` profiles (details: [`mobile/README.md`](mobile/README.md)).

---

## Mobile App (Expo / React Native)

The official Android/iOS client of Azmayar App is in the [`mobile/`](mobile/) folder: **Expo SDK 58, React Native 0.88, React 19, expo-router**, fully Persian and RTL, with the identifier `ir.azmayarapp.app`; the latest published APK is version `1.0.7`.

| | |
|---|---|
| **Features** | Photo / PDF / manual-entry reading · report score, organ radar and biological age · on-device history with trends and stability charts · habit challenges · test knowledge base · PDF report · plans and payment · light/dark theme |
| **Clinical boundary** | The same rule as the website: the app creates no threshold, range or urgency and only displays `khanesh-server` output |
| **Patient data** | History and challenges only on device; login token in SecureStore; `android.allowBackup` off |
| **Install and release** | APK from the `preview` profile (ARM only, R8 and shrink on), AAB for Google Play from the `production` profile |

**APK download:** [Azmayar App 1.0.7](https://github.com/behroozk67/khanesh/releases/latest) (Android, 59 MB, ZarinPal payment; the same file as [azmayarapp.ir/downloads/azmayar.apk](https://azmayarapp.ir/downloads/azmayar.apk)) — release notes and SHA-256 in [Releases](https://github.com/behroozk67/khanesh/releases).

Complete guide to running, building and development rules: [`mobile/README.md`](mobile/README.md).

---

## Quality, Tests and Validation Gates

One of the Azmayar project's proudest engineering achievements is adherence to the highest standards of patient safety and code quality:

- **More than 1,580 active clinical tests:** comprehensive regression tests, paediatric and geriatric boundary scenarios, deterministic tests, contract validation and unit-conversion correctness checks.
- **Metamorphic testing:** testing engine stability against name permutations, date-format changes and different page orderings.
- **Smart pre-commit hook:** before every commit, the project's dedicated hook runs the backend tests and frontend linter on the staged content (Index) and prevents the commit if there is even the smallest error.

Run the backend tests:
```bash
cd khanesh-server
npm test
```

Run the frontend linter:
```bash
cd khanesh
npm run lint
```

---

## Scientific Sources and Clinical References

All diagnostic rules, reference ranges and precautionary recommendations are based on authoritative global references:

1. **Henry's Clinical Diagnosis and Management by Laboratory Methods (24th Edition)** — the main reference for biochemistry, haematology and urinalysis.
2. **Tietz Textbook of Laboratory Medicine (7th Edition)** — biochemistry, electrolyte and renal test ranges.
3. **CALIPER Pediatric Reference Intervals (Hospital for Sick Children)** — reference ranges for newborns, children and adolescents.
4. **ADA Standards of Care in Diabetes (2024–2026)** — diagnostic criteria for prediabetes, diabetes and gestational diabetes.
5. **ACG Clinical Guidelines** — evaluation of liver-enzyme abnormalities and gastrointestinal tests.
6. **Merck Manual Professional Version (2025)** — kidney and metabolic disease patterns.
7. **EFLM Biological Variation Database** — authoritative biological-variation data for RCV calculation in visit tracking.

---

## Privacy and Data Security

- **Separation of the OCR image from the text prompt:** in photo or PDF reading, the whole report image (which may include a name or national ID printed on the report) is sent to the vision model to extract the numbers — if you wish, you can cover the top of the report before photographing it, or use manual entry. The report-writing text model receives no image and sees only the rules engine's structured findings, without name or national ID.
- **Encrypted communication:** all client–server communication and transactions run over secure HTTPS.
- **Full account deletion:** the user can permanently erase all of their records and history from the system with one click, at any time.

---

## Medical Disclaimer

> ⚠️ **Important reminder:** Azmayar App is an educational aid and a tool for raising patient awareness and facilitating lab-report review. This system is under no circumstances a substitute for the treating physician's opinion, examination, specialist diagnosis or treatment plan. For any treatment decision, medication use or definitive interpretation of results, consulting a specialist physician is essential.

---

## Software License, Security and Copyright Boundaries

This project is published with a **Fair-Source / Source-Available** approach for educational purposes, transparent clinical auditing and community-health research:

- 🔬 **Clinical transparency and open auditing:** all medical rules, algorithms and validation tests are transparently available to the health community so that clinical correctness and the absence of patient-data leakage can be fully reviewed and audited.
- 🚫 **No commercial turnkey cloning:** any commercial use, resale, packaging as a paid or cloud service (SaaS), or launching competing commercial versions without formal written permission from the rights holder (`behroozk67`) is strictly prohibited.
- 🛡️ **Exclusive brand and commercial-identity rights:** the “Azmayar” and “Azmayar App” trademarks, logos, the `azmayarapp.ir` domain name and the product's visual assets are not granted under the software license and remain exclusive rights.
- 📋 For details, see the [LICENSE](LICENSE) and [SECURITY.md](SECURITY.md) files.

---

<div align="center">
  <sub>Designed and built with ❤️ to improve community health and awareness</sub>
</div>
