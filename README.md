# Repbook — getting started

**Hosting:** Vercel Hobby is only for personal, non-commercial use. Don't use it to operate the gym business or for sales. For commercial use choose a hosting plan that permits it. See https://vercel.com/legal/terms. Supabase and other providers have usage limits, so check their current terms before launch.

## Try the built-in preview

The provided local environment opens a separate sample gym on a local PostgreSQL database. Use the gym menu → Sign out to try a fresh account. Demo records are fictional; don't send messages to sample numbers or use this preview for real member information. Preview records do not move to Supabase. Local preview requires an empty dedicated localhost PostgreSQL database and an admin user to initialise preview-only roles. It is disabled on Vercel and whenever the Supabase URL is configured.

## Set up your own Supabase project

1. Create a free project at https://supabase.com. Choose a region near your gyms, such as Mumbai. Save the database password privately (a long random password with only letters and numbers is easiest for connection links).
2. Open **SQL Editor → New query**. Open `supabase.sql` at the top of this project. Copy the whole file into the editor and click **Run** once on the new database. Run it before signing up any users. Do not run Drizzle push on this project: the SQL file includes policies, permissions, and a trigger in addition to the tables.
3. Keep email/password enabled in **Authentication**. With confirmation enabled, each owner must confirm their email. Supabase's built-in email sender is restricted to team addresses and low volumes. Configure custom SMTP under Authentication for other owners, using a verified sender and an email provider that permits your usage. See https://supabase.com/docs/guides/auth/auth-smtp. Do not disable verification for real accounts.
4. Find the Project URL and **publishable** key under Connect or Project Settings → API Keys. Never use a secret or service-role key for this app.
5. Under **Connect**, copy the shared **Transaction pooler URI** (port 6543). Replace `[YOUR-PASSWORD]` including brackets with your actual database password. URL-encode any special characters in the password. Add `?sslmode=require` to the end (use `&sslmode=require` if there's already a question mark). Treat the whole result as secret.

## Deploy on Vercel

1. Put the project in a private GitHub repository. Never upload `.env` or `.env.local` or your database password. `.gitignore` excludes environment files. Use Node 22 or newer.
2. In Vercel click **Add New → Project**, import the repository, and keep the Next.js defaults. Set a nearby function region. Add the following three environment variables before clicking Deploy:

| Name | Value |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Supabase Project URL |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Publishable key |
| DATABASE_URL | Private transaction pooler URI from step 5 |

3. Deploy. In Supabase → Authentication → URL Configuration, set **Site URL** to the deployed HTTPS address. If changing any environment variable, redeploy. Use a separate test database for development, not your customers' database.
4. Alternatively, to run on your laptop install Node 22 and put the same variables in `.env.local` in the project folder, one NAME=value per line. Run `npm ci`, then `npm run dev` and open http://localhost:3000. For local confirmation redirects use that address as Site URL in your development Supabase project.

## Test before using real records

- Create account A, confirm its email, add gym phone and reminder under Settings. Load samples. Create account B with a different email in a private window. It must start empty. Add a plan and member in B; check A can't see either. Try exporting each gym's CSV. Use only fictional details for tests and store exported files securely; they include personal and health information.
- Each account owns one gym. The signup trigger uses the authenticated user ID as `gym_id`, never a selected gym or editable user metadata. The server verifies Supabase sign-in for each request. Drizzle sets the authenticated role and verified user ID only inside the database transaction. RLS applies to all four tables. Compound foreign keys prevent cross-gym references. Never expose the server's database credentials.
- Create plans before adding real members. Tick Record payment today if collecting money at signup. End dates use calendar days in India. Active means more than 7 days left. Today through 7 days ahead is Expiring. Earlier dates are Expired. The dashboard renewal queue includes the last 7 days of expirations, while the expired count covers all expired members. New joins use the original start date. Renewing does not change it.
- Renew a sample member and verify the end date and payment. Payments do not extend memberships unless entered through Renew. WhatsApp opens a draft only; review before sending. Sample numbers could belong to real people.
- Settings → Clear sample data removes sample members, all their payments, and sample plans not used by your own members. Deleting an individual member removes personal profile details and keeps payment history under Deleted member. Avoid storing personal details in payment notes.
- Before launch, test on actual phones and review backup/restore, privacy, consent, retention, access to shared devices and applicable Indian data protection requirements. Do not share one login across gyms.
