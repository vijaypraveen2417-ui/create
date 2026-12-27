# Gratitude Garden 2027

One good thing a day, grown into a year of flowers. Each entry becomes a flower drawn from its own words, each month fills a glass jar, and on 31 December the twelve jars open into one meadow.

It is a plain web app with no build step and no server. Entries stay in the phone's own storage and are never sent anywhere.

## Use it on an iPhone

1. Open the site in Safari, tap Share, then Add to Home Screen.
2. Open Garden from the Home Screen and always write there. Safari keeps separate storage.
3. In Settings, add the daily reminder to Calendar, and save a backup from time to time.

Add `?sample` to the address to see a finished sample year.

## Work on it

```bash
python3 -m http.server 8000
```

```bash
npm test
```

After changing any app file, raise `VERSION` in `sw.js` so phones pick up the new copy. `node scripts/make-reminders.mjs` rebuilds the calendar files.

Fonts: Averia Libre, under the SIL Open Font License (`fonts/LICENSE.txt`).
