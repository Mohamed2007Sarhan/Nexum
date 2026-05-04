# NEXUM — حيث تحكم الملكات | Where Queens Reign

> A cinematic, dark-anime lifestyle community platform with full end-to-end encryption and dual Arabic/English support.

---

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + React Router v6 |
| Backend | PHP 8.x REST API |
| Database | MySQL |
| Encryption | Web Crypto API (ECDH P-256 + AES-GCM-256) |
| Auth | JWT tokens |
| Map | Leaflet.js + CartoDB Dark tiles (free, no API key) |

---

## Quick Start

### 1. Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

### 2. Backend (requires PHP + MySQL)

**a) Create the database:**
```bash
mysql -u root -p < backend/config/schema.sql
```

**b) Configure credentials:**
Edit `backend/config/database.php` (host, username, password).

**c) Serve with Apache/PHP built-in:**
```bash
cd backend
php -S localhost:8000
```
Or place `backend/` in your Apache `htdocs/nexum/backend/` and enable `mod_rewrite`.

**d) Update frontend API base URL:**
Edit `frontend/src/api/client.js`:
```js
const API_BASE = 'http://localhost:8000'; // or your Apache URL
```

---

## E2E Encryption Architecture

```
Register → Browser generates ECDH P-256 key pair
         → Public key stored in DB (server sees this)
         → Private key stored in localStorage ONLY (server NEVER sees this)

Send Message → Browser derives shared AES-256-GCM key via ECDH
             → Encrypts message with AES-GCM + random IV
             → Sends {encrypted_content, iv} to server
             → Server stores ONLY the ciphertext — cannot read it

Receive → Fetch encrypted blob from server
        → Decrypt locally with private key
```

---

## Pages

| Route | Description |
|---|---|
| `/` | Cinematic landing with particle canvas, sakura petals, sigil |
| `/auth` | Login/Register with role selection + E2E key generation |
| `/rules` | Ethics gate — must accept before joining |
| `/feed` | Social feed with ritual/event posts + reaction system |
| `/chat` | E2E encrypted real-time chambers + room creation |
| `/profile` | Role, bio, reputation, location privacy controls |
| `/map` | World map showing public/approximate users (Leaflet) |

---

## Roles

| Role | Icon | Description |
|---|---|---|
| Queen ♛ | Gold | Ultimate authority — to be worshipped |
| King ♚ | Crimson | Protective masculine dominance |
| Servant ⚙ | Silver | Voluntary total loyalty |
| Maid ✦ | Purple | Grace, care, devotion |
| Free ∞ | White | No bonds — self-defined |

---

## Features

- ✅ Dual language (Arabic RTL / English LTR) with instant switching
- ✅ ECDH P-256 + AES-GCM-256 end-to-end encryption
- ✅ Dark anime gothic visual theme (crimson + gold + sakura)
- ✅ Animated particles + sakura petals on landing
- ✅ Role badges with reputation system
- ✅ Social feed with post types (regular/ritual/announcement/event)
- ✅ 5-reaction system (Worship / Crown / Bow / Loyal / Heart)
- ✅ Event ticker on feed
- ✅ Encrypted chat rooms/chambers
- ✅ World map with privacy-respecting location display
- ✅ Location privacy: Private / Approximate / Public
- ✅ Anonymous mode
- ✅ Rules & ethics consent gate
- ✅ Responsive + mobile bottom nav
- ✅ JWT authentication
- ✅ PHP REST API backend

---

## Privacy Notice

> Your location remains **private by default**. The map only displays users who explicitly chose public or approximate visibility. The server **never** receives private keys — all decryption happens in your browser.
