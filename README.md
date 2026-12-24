# Sidoine & Jacques, 16 janvier 2027

React 19, Vite, Motion. French and English.

    npm install
    npm run dev      # development
    npm run build    # production files in dist/

| File | What it holds |
| --- | --- |
| `src/content.js` | Every fact: times, venues, Mobile Money numbers, contacts, reply deadline, gallery, music. Mobile Money numbers left at `null` show as "à venir". |
| `src/i18n.js` | All texts, in both languages |
| `src/sections.jsx` | The sections, in page order |
| `src/chrome.jsx` | Opening cover, top bar, bottom navbar with the music button |
| `src/ui.jsx` | Shared pieces: titles, lit text, ribbon, seal, rose, pagne wave |
| `src/styles.css` | Colours, type and layout. The palette is in the first lines. |
| `src/assets/` | The pagne and the rose, drawn by `tools/draw_pagne.py` |
| `src/api.js` | Talking to the API |
| `src/couple/`, `maries/` | The couple's private page, at `/maries/` |
| `api/` | The API: NestJS and PostgreSQL |
| `deploy/kubernetes/` | Kubernetes files for the API |
| `docs/INFRASTRUCTURE.md` | How to put the API online, step by step |

## Before going live

1. Fill in `src/content.js`.
2. Put the API online: `docs/INFRASTRUCTURE.md` explains every step.
3. In `index.html`, make the `og:image` address absolute so WhatsApp shows the preview.
4. Replace `public/melodie.mp3` with the couple's song, if they hold the right to use it.

## The API

| Route | Who | What |
| --- | --- | --- |
| `POST /api/rsvp` | everyone | Saves an answer. The same phone number replaces its earlier answer, which stays in the history. |
| `GET /api/messages`, `POST /api/messages` | everyone | The guestbook |
| `PUT /api/messages/:id/reactions` | everyone | Adds or removes a reaction |
| `POST /api/couple/login`, `POST /api/couple/logout` | the couple | Opens or closes the session (a cookie that lasts 30 days) |
| `GET /api/couple/overview` | the couple | Totals, guests and messages |
| `POST /api/couple/guests`, `PUT`, `DELETE /api/couple/guests/:id`, `GET /api/couple/guests/:id/history` | the couple | The guest list |
| `GET /api/couple/guests.xlsx` | the couple | The guest list as an Excel file |
| `PATCH`, `DELETE /api/couple/messages/:id` | the couple | Hides, shows or deletes a guestbook message |
| `GET /api/health/live`, `GET /api/health/ready` | Kubernetes | Program running, database ready |

Work on it with `cd api && npm install`, a `.env` made from `.env.example`, then `npm run dev`. In a second terminal, `VITE_API_URL=/api npm run dev` starts the site and sends `/api` to port 8081.

To change the database, add a new file in `api/migrations/`. Never edit one that was already applied: the API refuses it.

## Docker

    docker compose up --build     # http://localhost:8080, couple's page at /maries/

This starts the site, the API and a PostgreSQL. Both images are multi-stage, run without root, listen on 8080 and work with a read-only filesystem as long as `/tmp` is writable. `VITE_API_URL` is a build argument of the site, so changing it means building the site's image again.

## Tests and pipeline

    npm run build && npm test                 # the site alone
    cd api && TEST_DATABASE_URL=postgresql://user:password@localhost:5432/wedding_test npm test

The whole journey, with the API running on port 8081 for `PUBLIC_ORIGIN=http://localhost:4173`:

    VITE_API_URL=/api npm run build && FULL_TEST_PASSWORD=the-couple-password npx playwright test tests/full.spec.js

`.gitlab-ci.yml` builds the site, checks its packages for known security problems and tests it in a real browser, on desktop and phone sizes. On `main` it also builds, scans and deploys the images through `helonyxe-gitops`.

`.github/workflows/mirror-to-gitlab.yml` copies each push on GitHub to `wedding3922252/sidoine-jacques` on GitLab. The address is in that file. The key is one Actions secret: `GITLAB_TOKEN` (project access token, role Maintainer, scope `write_repository`) or `GITLAB_SSH_KEY` (deploy key with write permission).
