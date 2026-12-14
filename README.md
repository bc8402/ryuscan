# RyuScan

A buylist app for graded slabs. Sellers scan a slab's barcode or QR code with their phone camera (or type the cert number), build a batch, and submit it for offers. You review submissions in a buying inbox, send offers, mark cards received, and record payouts.

- **Sellers** (`/scan`, `/cards`): live camera scanning, manual cert entry, support for handheld Bluetooth or USB scanners, accepting or declining offers, adding tracking.
- **Buyer** (`/buyer`): inbox with tabs for each stage, offers, private comps, links to the PSA cert page and eBay sold listings, shop settings.
- **PSA lookup:** when a PSA cert is scanned, the server looks it up with the PSA Public API and fills in the card and grade. Each cert is cached, so it uses at most one API call. The free PSA plan allows 100 calls a day.

Stack: Next.js (App Router), Supabase (database and email sign-in), `@zxing/browser` (barcode reading). Deployed on Vercel.

## Setup (about 30 minutes)

### 1. Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor → New query**, paste everything in `supabase/schema.sql`, and click **Run**.
3. Go to **Authentication → Emails → Magic Link** and make sure the email includes the code by adding this line to the template:
   `<p>Or enter this code: {{ .Token }}</p>`
   Phones often open email links in a different browser, so the code is the most reliable way to sign in.
4. Go to **Authentication → URL Configuration**. Set **Site URL** to your Vercel address, such as `https://ryuscan.vercel.app`, and add `https://ryuscan.vercel.app/auth/callback` under **Redirect URLs**.
5. Go to **Project Settings → API** and copy the Project URL, the `anon` public key, and the `service_role` secret key for step 3.

Supabase's built-in email is rate limited and meant for testing. Before you invite many sellers, set up custom SMTP under **Authentication → Emails → SMTP Settings**. Resend, Postmark, and similar services have free tiers.

### 2. PSA Public API (optional, recommended)

Sign in at [psacard.com/publicapi](https://www.psacard.com/publicapi) and generate an access token. Without it, scanning still works, but card names and grades aren't filled in automatically.

### 3. Vercel

1. At [vercel.com](https://vercel.com), click **Add New → Project** and import this GitHub repo.
2. Under **Environment Variables**, add the variables from `.env.example`:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase `anon` key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase `service_role` key (secret) |
   | `PSA_API_TOKEN` | Your PSA access token |
   | `BUYER_EMAILS` | The email you'll sign in with as the buyer (comma-separate several) |

3. Click **Deploy**. Every push to `main` redeploys automatically.

Keep the service role key and PSA token secret. Enter them only in Vercel's settings. They are never sent to the browser.

### 4. Try it

1. Open your Vercel URL and sign in with the email in `BUYER_EMAILS`. You land in the buying inbox.
2. Tap **Open scanner** to try the seller side yourself.
3. Send sellers the site link. They sign in with their own email and land on the scanner.

## How it works

- The browser never touches the database directly. Row level security is on with no policies, and every read and write goes through the API routes in `app/api`. Those routes check who is signed in and what they're allowed to do.
- Sellers only ever receive their own submissions, and never your comps or notes.
- The camera needs HTTPS, which Vercel provides. On iPhone it works in Safari and in a home-screen web app.
- Prices come from you. The app doesn't scrape Card Ladder or any other price site, because their terms don't allow it.

## Local development

```bash
npm install
cp .env.example .env.local   # fill it in
npm run dev
```

The camera only works on `localhost` or over HTTPS.
