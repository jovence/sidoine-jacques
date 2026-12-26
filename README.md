# Sidoine & Jacques, 16 janvier 2027

React 19, Vite, Motion. French and English.

    npm install
    npm run dev      # development
    npm run build    # production files in dist/

| File | What it holds |
| --- | --- |
| `src/content.js` | Every fact: times, venues, Mobile Money numbers, contacts, reply deadline, gallery, music (`music`, `musicFrom`, `musicLoop`). Mobile Money numbers left at `null` show as "à venir". |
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
4. The song is `public/melodie.m4a`; keep it only if the couple hold the right to use it. In `src/content.js`, `musicFrom` is the second where it starts and `musicLoop` the second it returns to when it ends. Add `?from=18` to the address to try another start.

## Invitations

A guest asks for an invitation on the site: the request is `pending`. The couple accept or decline it at `/maries/`, and the API tells the guest by WhatsApp. Accepted means every ceremony; nobody picks ceremonies, neither the guest nor the couple. A guest who answers "no" is `not_coming`. A guest the couple add themselves needs no approval. An accepted guest who later asks for more people is `pending` again.

Messages go through [NKUL](https://nkul.helonyxe.com), one at a time, about every 5 seconds, with retries; a refused key (401, 403) is retried for ever, at most 15 minutes apart, and the messages show "en attente" until the key is corrected and the API restarted. The dashboard says a message was passed to WhatsApp; delivery to the phone is not tracked. Settings of the API:

| Name | Value |
| --- | --- |
| `NKUL_API_KEY` | Secret. `nk_test_…` sends nothing, `nk_live_…` really sends. Without a key, messages stay queued and the API warns once at start. |
| `NKUL_URL` | Optional, default `https://nkul.helonyxe.com/v1` |

`docker compose up` passes both from your environment to the API.

## The API

No request lists ceremonies. An answer from the site is `name`, `phone`, `attending`, `guests`, and optionally `message` and `lang`. `seen` is the guest's `updated_at` as the dashboard showed it: if the answer changed since, `accept`, `decline` and `PUT` answer 409. `expect` is the status the dashboard showed (`pending`, `accepted` or `declined`): if it is no longer that, `accept`, `decline` and `resend` answer 409. The overview totals are `answers`, `coming` and `people` (accepted only), `pending`, `pending_people`, `declined` and `absent`.

| Route | Who | What |
| --- | --- | --- |
| `POST /api/rsvp` | everyone | Saves an answer. The same phone number replaces its earlier answer, which stays in the history. |
| `GET /api/messages`, `POST /api/messages` | everyone | The guestbook |
| `PUT /api/messages/:id/reactions` | everyone | Adds or removes a reaction |
| `POST /api/couple/login`, `POST /api/couple/logout` | the couple | Opens or closes the session (a cookie that lasts 30 days) |
| `GET /api/couple/overview` | the couple | Totals, guests and messages |
| `POST /api/couple/guests/:id/accept` | the couple | Accepts a request and queues the WhatsApp message. Body `{seen?, expect?}` |
| `POST /api/couple/guests/:id/decline` | the couple | Declines. Body `{notify?, seen?, expect?}`; `notify: false` sends nothing |
| `POST /api/couple/guests/:id/resend` | the couple | Queues the latest message again. Body `{expect?}` |
| `POST /api/couple/guests`, `PUT`, `DELETE /api/couple/guests/:id`, `GET /api/couple/guests/:id/history` | the couple | The guest list |
| `GET /api/couple/guests.xlsx` | the couple | The guest list as an Excel file: name, phone, status, coming, people, private message, last answer |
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

Its guests have numbers starting with 600 (`+237600…`). The API never sends to them, so the journey can also run against the real site.

The whole journey, with the API running on port 8081 for `PUBLIC_ORIGIN=http://localhost:4173`:

    VITE_API_URL=/api npm run build && FULL_TEST_PASSWORD=the-couple-password npx playwright test tests/full.spec.js

`.gitlab-ci.yml` builds the site, checks its packages for known security problems and tests it in a real browser, on desktop and phone sizes. On `main` it also builds, scans and deploys the images through `helonyxe-gitops`.

`.github/workflows/mirror-to-gitlab.yml` copies each push on GitHub to `wedding3922252/sidoine-jacques` on GitLab. The address is in that file. The key is one Actions secret: `GITLAB_TOKEN` (project access token, role Maintainer, scope `write_repository`) or `GITLAB_SSH_KEY` (deploy key with write permission).
