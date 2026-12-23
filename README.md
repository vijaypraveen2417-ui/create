# Athlete OS 2027

Training, recovery, fuel, habits and plans for 2027 in one place. It is a plain website: no build step, works offline, syncs between phone and laptop, and can read your WHOOP.

- **Dashboard.** Today's advice (push, maintain or recover) with the reasons, plus training, habits, fuel, recovery, sleep, strain, goals, upcoming plans and body weight on one screen.
- **Recovery.** Recovery, HRV, resting heart rate, sleep and strain over 14, 30 or 90 days. From WHOOP or typed in.
- **Train.** Plan and log the week, exercises with sets, reps and weight, and personal records.
- **Fuel.** Protein, calories, water, body weight and daily targets. Snap a meal and a free AI estimates its calories, protein, carbs, fat, fibre, vitamins and minerals.
- **Year, month and day views.** Each month has its own colour, and an emblem with as many petals as its number.
- **Habits.** Choose days, daily targets (such as 5 portions), streaks, a monthly grid, and pause or resume.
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

## Snap a meal

The photo is shrunk on the device and sent through the `meal` Edge Function to Google's Gemini, on its free tier. The planner does not keep the photo. On the free tier Google may use what it receives to improve its products. The answer is an estimate: check the weights before you add the meal.

1. **Get a free key.** Open https://aistudio.google.com/apikey, sign in with Google and create an API key. Leave billing off to stay on the free tier.
2. **Save it in Supabase.** Under **Integrations > Vault > Secrets**, add `GEMINI_API_KEY`. Never put it in the website files or in a chat.
3. **Add the function.** Run `supabase/schema.sql` again, then create an Edge Function named exactly `meal` with the code in `supabase/functions/meal/index.ts`. Leave JWT verification on.

## Connect WHOOP

Do this after login and sync work, and after the site is online. You need a WHOOP membership.

1. **Create a WHOOP app.** Sign in at https://developer-dashboard.whoop.com with your WHOOP account and create an app. Choose the scopes `read:recovery`, `read:cycles`, `read:sleep` and `read:workout`. As the redirect URL, enter the one shown on your site under **Settings > WHOOP** (your site's address, ending in `/`). A new app allows up to 10 people to connect without review.
2. **Save the two keys in Supabase.** Under **Edge Functions > Secrets**, or under **Integrations > Vault > Secrets**, add `WHOOP_CLIENT_ID` and `WHOOP_CLIENT_SECRET`. Never put the secret in the website files or in a chat.
3. **Add the function.** Under **Edge Functions**, create a new function in the dashboard editor, name it exactly `whoop`, replace its code with all of `supabase/functions/whoop/index.ts`, and deploy. Leave JWT verification on.
4. If you ran `supabase/schema.sql` before the WHOOP part was added, run it again. It is safe to repeat.
5. On your site, open **Settings > WHOOP > Connect WHOOP** and approve.

The first update brings in 60 days (from 1 November 2026 at the earliest). After that, new numbers arrive when you open the app, at most every 15 minutes, or when you press **Update now**. A WHOOP workout is joined to a planned session of the same type on the same day.

### How the daily advice works

It starts from WHOOP's zones: green (67% and up) is push, yellow (34 to 66%) is maintain, red is recover. It eases off by one level if any of these is true on a green day, or two or more on a yellow day: HRV more than 15% below your 30-day average, resting heart rate 5 or more beats above it, sleep under 70% of need, or strain of 14 or more on both of the last two days. The suggested strain ranges are this app's own guide, not WHOOP's target. It is not medical advice.

## Files

| Path | What it does |
| --- | --- |
| `js/util.js` | Dates, month colours, categories |
| `js/store.js` | Saved data, streaks and completion rates |
| `js/sync.js` | Login and sync |
| `js/whoop.js` | WHOOP connection in the browser |
| `js/athlete.js` | Dashboard, Recovery, Train and Fuel |
| `js/views.js` | The other pages |
| `supabase/schema.sql` | Database tables and access rules |
| `js/meal.js` | Snap a meal: photo, checking the weights, nutrients |
| `supabase/functions/meal` | Server side of the photo reader |
| `supabase/functions/whoop` | Server side of the WHOOP connection |
| `js/app.js` | Buttons, forms, sample data |
| `sw.js` | Offline use |

`vendor/` holds supabase-js (MIT) and `fonts/` holds Gabarito and Instrument Sans (OFL), each with its licence.
