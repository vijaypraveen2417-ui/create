# Planner 2027

A colourful personal planner for 2027 with a habit tracker. It is a plain website: no build step, works offline, and can sync between devices.

- **Year, month and day views.** Each month has its own colour, and an emblem with as many petals as its number.
- **Habits.** Choose days, daily targets (such as 8 glasses), streaks, a monthly grid, and pause or resume.
- **Tasks and events.** Priorities, moving unfinished tasks to today, repeating and multi-day events.
- **Goals.** Yearly and quarterly, with steps and progress.
- **Journal and mood.** Daily notes and a year-in-colour chart.
- **Stats, search, dark mode, keyboard shortcuts, printing, backup and restore.**

## Try it on your computer

```bash
python3 -m http.server 8000
```

Open http://localhost:8000. Add `?demo` to the address to see a sample year.

Until sync is set up, everything is saved in that one browser.

## Put it online

Upload the whole folder to any static host (GitHub Pages, Netlify, Cloudflare Pages). For GitHub Pages: repository **Settings > Pages > Deploy from a branch**, choose the branch and the `/ (root)` folder. Private repositories need a paid GitHub plan for Pages.

On a phone, open the site and choose **Add to Home Screen** to use it like an app.

## Turn on login and sync

1. Create a free project at https://supabase.com.
2. In **SQL Editor**, paste all of `supabase/schema.sql` and run it.
3. Copy the project URL and the **publishable** (or `anon`) key from the project's API settings into `js/config.js`. That key is meant to be public. Never use the secret or `service_role` key.
4. In **Authentication > URL Configuration**, set the Site URL to your website's address and add the same address to the redirect URLs. Confirmation and password reset emails need this.
5. Open the site, choose **Sign in to sync**, and create your account. Do the same sign-in on your other devices.

If the planner is only for you, turn off new sign-ups in the Authentication settings once your account exists.

Changes are saved on the device first and sent about a second later. Other open devices pick them up within a minute. If the same item is edited on two devices, the newest edit wins.

## Files

| Path | What it does |
| --- | --- |
| `js/util.js` | Dates, month colours, categories |
| `js/store.js` | Saved data, streaks and completion rates |
| `js/sync.js` | Login and sync |
| `js/views.js` | The pages |
| `js/app.js` | Buttons, forms, sample data |
| `sw.js` | Offline use |

`vendor/` holds supabase-js (MIT) and `fonts/` holds Gabarito and Instrument Sans (OFL), each with its licence.
