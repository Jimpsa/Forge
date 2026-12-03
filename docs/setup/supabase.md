# Turning on Voimo accounts (Supabase)

Accounts and cloud backup are built into the app, but stay hidden until a Supabase project is connected.
This takes about 15 minutes. You only need a browser.

## 1. Create the project
1. Sign up at **supabase.com** with your work email (the free plan is enough to start).
2. **New project** → name `voimo` → choose a strong database password and save it in your password manager.
3. **Region:** pick one in the EU, e.g. **Stockholm (eu-north-1)** or **Frankfurt (eu-central-1)**. The privacy policy promises EU hosting.

## 2. Create the database table
1. Open **SQL Editor** → **New query**.
2. Paste the whole file **`supabase/schema.sql`** from this repository and press **Run**. It should say "Success".
   It creates one private table, protected so each user can only reach their own data, plus the functions for saving and deleting an account.

## 3. Sign-in with an email code
1. **Authentication → Sign In / Providers → Email:** make sure Email is enabled.
2. **Authentication → Email Templates:** in both **Magic Link** and **Confirm signup**, replace the message body with something like:

   ```
   <h2>Your Voimo sign-in code</h2>
   <p>Enter this code in the app: <strong style="font-size:24px">{{ .Token }}</strong></p>
   <p>If you didn't ask for this, you can ignore this email.</p>
   ```
   The app asks for the 6-digit code, so the email must contain `{{ .Token }}`.
3. **Before inviting real users:** Supabase's built-in email sender only allows a few emails per hour and is meant for testing.
   Set up your own sender under **Authentication → SMTP Settings** (e.g. Resend or Brevo, both have free tiers),
   sending from an address on your domain such as `noreply@voimoapp.com`. **Note:** Supabase only lets you edit
   the email templates after custom SMTP is set up.
   *Live setup:* Resend, domain voimoapp.com (EU), DNS records in Cloudflare (DKIM `resend._domainkey`,
   CNAMEs `send` and `rsend`, DMARC `_dmarc` monitor-only). SMTP: `smtp.resend.com`, port 465, user `resend`,
   password = a Resend *sending* key, sender `noreply@voimoapp.com`.

## 4. Connect the app
1. **Project Settings → API Keys** (or **API**): copy the **Project URL** and the **anon / publishable** key.
   - These two are public by design (they end up inside the app), and safe to share.
   - **Never** copy the `service_role` / secret key anywhere: not into the app, GitHub, or chat.
2. Put them in **`.env.production`** at the project root (already done for the live project):
   ```
   VITE_SUPABASE_URL=https://<project>.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_...
   ```
   Both are public by design (they ship inside the app); Row Level Security protects the data.
3. Push any change. The next build shows **Profile → Account & backup**.

## 5. Paperwork
- In the Supabase dashboard, accept their **Data Processing Agreement (DPA)** (organization settings → legal documents).
  GDPR requires a DPA with every processor that handles user data.
- Keep a note of the region you chose; it's what the privacy policy describes.

## How it works (for reference)
- The app works fully without an account. Signing in backs the data up and syncs it between phones.
- Each save carries a revision number. If two phones changed things, the app merges them
  (`src/lib/merge.ts`): changes on one side are applied, and if both changed the same thing, the phone you're on wins.
- Deleting the account (Profile → Account & backup → Delete account) removes the account and its cloud copy. The data on the phone stays.
- Tests: `npm test` runs the unit tests and every browser suite, including a two-phone sync test against a fake cloud.
