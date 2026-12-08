<<<<<<< HEAD
# DataShadow Web — Zero-Trust Personal Data Architecture

Solution for **SNH-WD-03: DataShadow Web: Zero-Trust Personal Data Architecture**.

## Architecture Overview

Traditional web applications transmit raw personal profiles to centralized servers. **DataShadow** flips that assumption with a browser-first Zero-Trust pipeline:

1. **Sensitive-Data Classifier (`src/engine/classifier.ts`)**  
   Inspects field keys and value patterns (SSN/PAN/Aadhaar, emails, payment cards, API secrets/JWTs, financial metrics, health vitals, locations) and assigns sensitivity tiers (`CRITICAL_PII`, `HIGH_SENSITIVE`, `MODERATE`, `PUBLIC`) plus a recommended privacy transform.

2. **Computation Classifier & Execution Decision Engine (`src/engine/decisionEngine.ts`)**  
   Automatically routes every computation task across:
   - `LOCAL_ONLY` (e.g., DTI calculation, vitals risk flagging, Web Crypto SHA-256 tokenization)
   - `LOCAL_TRANSFORM` (e.g., k-anonymity bucketing, boolean threshold proofs, geo prefix coarsening)
   - `REMOTE_MINIMAL` (only cross-population cohort lookup, receiving zero raw PII)
   - `LOCAL_FALLBACK_QUEUED` (instant local cache fallback + deferred minimal sync under `Offline` / `Restricted` connectivity)
   - `LOCAL_RECONSTRUCT` (reconstructs exact personalized results in browser RAM)

3. **Data Minimization Transformer (`src/engine/transformer.ts`)**  
   Transforms raw payloads before wire transmission using browser Web Crypto SHA-256 salted hashing, interval bucketing, boolean threshold proofs, and 3-digit geo prefix coarsening—and computes byte & PII reduction metrics.

4. **Client-Side Result Reconstructor (`src/engine/reconstructor.ts`)**  
   Merges minimal remote cohort benchmarks/rules with local raw private inputs inside browser memory (e.g., exact APR & monthly EMI, exact cardiometabolic delta) without exposing raw inputs to the server.

5. **Zero-Trust Server & Audit Guard (`server/index.js`)**  
   Express API (`POST /api/evaluate`, `GET /api/audit`, `GET /api/health`) that computes cohort rules from derived representations and verifies via a server-side PII guard whether any raw PII leaked (demonstrated by switching between **Strict Zero-Trust**, **Balanced**, and **Legacy (Unsafe)** modes).

6. **Offline & Restricted Connectivity Resilience (`src/engine/offlineQueue.ts`, `public/sw.js`)**  
   Service Worker + local cohort cache + persistent sync queue ensure core workflows stay functional offline and sync minimal derived proofs once online.

## Quick Start

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- Zero-Trust API Server: `http://localhost:3001`

### Production Build & Serve

```bash
npm run build
npm start
```

### Run Tests

```bash
npm test
```
=======
# DataShadow
DataShadow Web is an advanced privacy-focused web application designed to protect sensitive personal information by minimizing unnecessary data transmission between users and centralized servers. Traditional web applications often send raw user data to remote servers for processing, creating potential privacy and security risks.
>>>>>>> 1374eac267a31571948c5dfcf698ba63d5550634
