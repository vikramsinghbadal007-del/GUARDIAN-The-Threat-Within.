# GUARDIAN – THE THREAT WITHIN

**Your Safety. Your Control.**

GUARDIAN is a full-stack digital women's safety and emergency response platform built with React, Vite, Tailwind CSS, Framer Motion, Node.js, Express, and MongoDB/Mongoose.

## Architecture Overview

- **Frontend (`client/`)**: React 18, Vite, Tailwind CSS, Framer Motion, Lucide Icons, custom 3D icon components, Recharts analytics, Leaflet (OpenStreetMap) + Overpass API (with optional Google Maps & Places API support), and English/Hindi (`en`/`hi`) localization.
- **Backend (`server/`)**: Express.js REST APIs, Zod input validation, bcrypt password hashing, MongoDB-backed session tokens (`HttpOnly` cookies + `Session` revocation), RBAC (`user`, `responder`, `admin`), background escalation & safety-timer scheduler, and audit logging.
- **Database (`MongoDB`)**: 11 Mongoose collections (`User`, `Session`, `LoginHistory`, `TrustedContact`, `Emergency`, `LocationHistory`, `Notification`, `SafetyTimer`, `Responder`, `IncidentAcknowledgement`, `UserSettings`, `AuditLog`).

## Environment Variables

Copy `.env.example` to `server/.env` and `client/.env`.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string (falls back to persistent embedded MongoDB if `USE_EMBEDDED_MONGO=true`) |
| `JWT_ACCESS_SECRET` | Secret key for signing session tokens |
| `GOOGLE_MAPS_API_KEY` / `VITE_GOOGLE_MAPS_API_KEY` | Optional Google Maps & Places API key (uses OpenStreetMap + Overpass API when omitted) |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | Optional Twilio SMS gateway credentials |
| `FIREBASE_SERVICE_ACCOUNT_JSON` / `FIREBASE_SERVICE_ACCOUNT_PATH` | Optional Firebase Cloud Messaging credentials |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Optional SMTP email gateway credentials |

> GUARDIAN never fakes external SMS, email, or push delivery. Unconfigured channels explicitly report `not_configured` and provide manual fallback options including India emergency number `112`.

## Running Locally

```bash
# 1. Seed sample member, responder, and admin accounts
npm run seed

# 2. Start backend server (http://localhost:5000)
npm run dev:server

# 3. Start frontend client (http://localhost:5173)
npm run dev:client

# 4. Run automated integration tests
npm test
```

## Seeded Accounts (`npm run seed`)

- **Member**: `ananya@guardian.local` / `Guardian@2026`
- **Responder**: `responder@guardian.local` / `Guardian@2026`
- **Admin**: `admin@guardian.local` / `Guardian@2026`
