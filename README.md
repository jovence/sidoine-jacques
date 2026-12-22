# Sidoine & Jacques, 16 janvier 2027

React 19, Vite, Motion. French and English.

    npm install
    npm run dev      # development
    npm run build    # production files in dist/

| File | What it holds |
| --- | --- |
| `src/content.js` | Every fact: times, venues, Mobile Money numbers, contacts, reply deadline, gallery, music. A value left at `null` shows as "à confirmer". |
| `src/i18n.js` | All texts, in both languages |
| `src/story.jsx` | Hero, invitation, the big 16, the day's three skies, dress code, questions, footer |
| `src/gallery.jsx` | Photo columns and full-screen viewer |
| `src/guests.jsx` | Reply form with its live pass, gifts, guestbook |
| `src/chrome.jsx` | The sun that opens the invitation, top bar, dock |
| `src/ui.jsx` | Shared pieces: titles, scroll-lit sentence, waves |
| `src/styles.css` | Colours, type and layout. The palette is in the first lines. |
| `src/api.js` | Sending answers |

## Before going live

1. Fill in `src/content.js`.
2. Set `VITE_API_URL`. The server receives `POST /rsvp` (name, phone, attending, ceremonies, guests, message, lang) and `POST /words-out` (name, message), and answers in JSON. Use the phone number as the unique key so that a second answer replaces the first. The guestbook also needs a route that lists the messages, which the page does not read yet.
3. In `index.html`, make the `og:image` address absolute so WhatsApp shows the preview.
4. Replace `public/melodie.mp3` with the couple's song, if they hold the right to use it.

## Docker

    docker compose up --build     # http://localhost:8080

Or without compose:

    docker build -t sidoine-jacques .
    docker run --rm -p 8080:8080 --read-only --tmpfs /tmp --cap-drop ALL sidoine-jacques

The image holds nginx and the built files only. It runs as user 101, listens on 8080 and answers `ok` on `/healthz`. It works with a read-only filesystem as long as `/tmp` is writable. `VITE_API_URL` is a build argument, so changing it means building the image again.

## Tests and pipeline

    npm run build && npm test

`.gitlab-ci.yml` builds the site, checks its packages for known security problems and tests it in a real browser, on desktop and phone sizes. On `main`, press play on the `pages` job to update GitLab Pages.

`.github/workflows/mirror-to-gitlab.yml` copies each push on GitHub to `wedding3922252/sidoine-jacques` on GitLab. The address is in that file. The key is one Actions secret: `GITLAB_TOKEN` (project access token, role Maintainer, scope `write_repository`) or `GITLAB_SSH_KEY` (deploy key with write permission).
