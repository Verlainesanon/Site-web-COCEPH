# COCPEH Site - Agent Context

## Project Overview
- **Type**: Vanilla HTML/CSS/JS + Express backend + SQLite
- **Purpose**: French NGO website for Haiti development (multilingual: fr/en/ht)
- **Stack**: Express.js, SQLite, Phosphor Icons (CDN), Chart.js (CDN), Leaflet (CDN)

## Code Quality Ratings (on 100 scale)

| Area | Score | Notes |
|------|-------|-------|
| Frontend | 65 | Vanilla JS with shared state; lacks modern patterns |
| Backend | 60 | Functional but basic Express setup |
| UI/UX | 55 | Solid but dated design; limited interactivity |
| Security | 40 | Critical issues need fixing |

## Architecture
- **Frontend**: Vanilla HTML/CSS/JS with shared main.js
- **Backend**: Express.js REST API on port 3001
- **Database**: SQLite with WAL journal mode (9 tables)
- **Admin**: JWT-protected panel with 12h token expiration
- **Images**: Base64 stored in database (project_images table)

## Critical Security Issues

### High Priority
1. **Hardcoded JWT secret** (`backend/routes/admin.js:9`)
   - Secret: `'cocpeh-super-secret-key-2026'`
   - Fix: Use environment variable

2. **Base64 image storage** (`backend/routes/projects.js`)
   - No file size limit validation
   - Fix: Add file upload to filesystem with validation

3. **Rate limiting on admin login** (`backend/server.js`)
   - Only 5 attempts/15min
   - Consider adding CAPTCHA

### Medium Priority
- No input sanitization on contact form (nodemailer)
- No CSRF protection on forms
- Database path exposed in error messages

## Dependencies (CDN)
- Phosphor Icons: unpkg
- Chart.js: jsdelivr
- Leaflet: unpkg

## Routes
- `/api/projects` - CRUD
- `/api/content` - Multilingual content
- `/api/contact` - Form submissions
- `/api/volunteer` - Volunteer signups
- `/api/newsletter` - Subscriptions
- `/api/donations` - Donation handling
- `/api/news` - News management
- `/api/admin/*` - Protected admin endpoints
- `/api/settings` - Key-value store

## Development Notes
- Port: 3001 (or PORT env var)
- Database: `backend/db/data.db`
- Admin panel: `/admin` route
- Multilingual: `data-i18n` attributes
