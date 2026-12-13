# Security Policy

## Overview

ASSET is an early-warning **prototype** for smoke/fire detection. It is not a
certified fire or gas detection system and must not be used as a life-safety
guarantee. This document describes how to report vulnerabilities and how the
project handles secrets and authentication.

## Supported Versions

Security fixes are provided for the latest state of the `main` branch.

| Version | Supported |
| ------- | --------- |
| Latest `main` | ✅ Yes |
| Older revisions / tags | ❌ No |

## Reporting a Vulnerability

**Do not open public issues for security vulnerabilities.**

Preferred: open a private **GitHub Security Advisory** on this repository
(*Security → Advisories → New draft advisory*).

If that is not possible, contact the maintainer through the profile at
<https://github.com/msahhf>. Please include:

- The affected component (node firmware, hub firmware, backend, bridge, dashboard)
- A description of the vulnerability and its impact
- Steps to reproduce
- A suggested fix, if you have one

Acknowledgment is targeted within 72 hours and triage within 7 days.

## Secret & Credential Management

Never commit real credentials. The repository tracks only template files.

| Secret | Purpose | Where it lives |
| ------ | ------- | -------------- |
| `MONGODB_URI` | Database connection | `backend/.env` (gitignored) |
| `JWT_SECRET` | User session signing | `backend/.env` |
| `INGEST_API_KEY` | Bridge/hardware → backend ingest | `backend/.env` |
| `ADMIN_API_KEY` | Admin API + admin Socket.IO room | `backend/.env` |
| `NODE_KEYS_JSON` | Per-node BLE PSKs (production) | environment only |
| `FIREBASE_*`, `TWILIO_*` | Optional notifications | `backend/.env` |

- Use `backend/.env.example` as the template: `cp backend/.env.example backend/.env`.
- Default per-node PSKs in the firmware sources are **development values**. They
  are rejected when `ASSET_PRODUCTION_BUILD` / `NODE_ENV=production` is set;
  production builds require explicit keys (`PROD_NODE_PSK`, `NODE_KEYS_JSON`).

## Authentication & Protocol Security

- **Ingest** (`/api/sensors/ingest`) requires the `x-api-key` header.
- **Admin routes and the admin Socket.IO room** require the admin key
  (timing-safe comparison). The server fails closed (HTTP 503) if the key is unset.
- **BLE packets (schema v3)** are 24 bytes with an 80-bit HMAC-SHA256 tag over the
  first 14 bytes, computed with a per-node PSK. The hub verifies the tag in
  constant time and enforces a monotonic `(boot_counter, 24-bit seq_no)` replay
  guard persisted in NVS.
- **Production downgrade protection:** unsigned/legacy packets and the legacy
  `/api/sensors/data` path are rejected in production.

## Reporting Scope & Known Limitations

- The MQ-2 requires field calibration; thresholds are tolerant defaults, not
  calibrated gas concentrations.
- Battery percentage is currently a fixed value (no voltage measurement).
- Wireless threshold updates to battery-powered nodes are not implemented; only
  the backend decision and USB-connected nodes can be calibrated.
- Offline-node detection and notification delivery are partially implemented.

Security-relevant fixes should be reported privately and will be credited in the
release notes once a fix is available.