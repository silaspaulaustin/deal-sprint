# Deal Sprint

40 opportunities a week. 10 minutes to screen them. 3 to look into.

**Live app:** https://deal-sprint10.vercel.app

Why it works this way: [decisions on one page](DECISIONS.md).

## Part 1: Try it on your computer

You don't need any accounts or keys for this. It uses invented listings.

**You need:** Node.js version 22 or newer, from https://nodejs.org (choose "LTS").

1. Unzip the project. In File Explorer, open the `deal-sprint` folder, the one that contains `package.json`.
2. Click the address bar at the top of the window, type `cmd` and press Enter. A Command Prompt opens **in that folder**. Run every command below there.

| Command | What it does | What you should see | If it fails |
|---|---|---|---|
| `node -v` | Checks that Node.js is installed | `v22` or a higher number | "Not recognized": install Node.js, then open a new Command Prompt |
| `npm install` | Downloads the building blocks the app uses. Needed once | `added ... packages` | Check your internet connection. "Could not read package.json" means you are in the wrong folder |
| `npm run demo` | Starts the app with a practice database | `Demo mode. Open http://localhost:3000` | "Already running": close the other window. Anything else: delete the `.demo-data` folder and try again |

3. Open http://localhost:3000 and sign in. The password is always `demo-password`.

| Email | What to try |
|---|---|
| `investor@demo.test` | Start the weekly sprint, pick 3, compare them, message an owner |
| `owner@demo.test` | Reply to the investor, create a listing |
| `admin@demo.test` | Approve a listing, verify an owner, suspend an account |

To use two accounts at once, open the second one in a private browser window.

**See what happens when time runs out:** press Ctrl+C, delete the `.demo-data` folder, then run `npm run demo:fast`. Sprints last 60 seconds instead of 10 minutes.

**Forgot your password?** Works in demo mode too: the reset link appears in the Command Prompt window instead of an email.

**Check the rules:** `npm test` runs 21 tests of the 40-10-3 rules and the permissions. You should see `pass 21` and `fail 0`.

## Part 2: Connect a real database

Demo data stays on your computer. For real accounts you need Supabase, which provides the database, sign-in and file storage.

1. Create an account and a project at https://supabase.com. Keep the database password in a password manager.
2. In your project, open **SQL Editor**. Run the five files from `supabase/migrations` one at a time, in order: `0001`, `0002`, `0003`, `0004`, `0005`. For each one, open it in Notepad, copy everything, paste it in and press Run. You should see "Success". If you get an error, stop there and don't run the next file.
3. Open **Authentication**, then its URL settings. Set the Site URL to `http://localhost:3000` and add two redirect URLs: `http://localhost:3000/auth/callback` and `http://localhost:3000/auth/reset`.
4. In the project folder, run `copy .env.example .env.local`. It makes your private settings file. Then run `notepad .env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`: the Project URL, shown under **Connect**
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the publishable key, under **Settings > API Keys**
5. Run `npm run dev` and open http://localhost:3000. Create an account and open the link in the confirmation email in the same browser.
6. Make yourself the administrator. In the SQL Editor, run this with your own email address:

   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```

**Never paste keys or passwords into a chat, an email or your code.** They belong only in `.env.local` and your hosting settings.

**Want practice listings in this database?** Add `SUPABASE_SECRET_KEY` to `.env.local`, then run `npm run seed`. It prints a random password for the demo accounts. Run `npm run seed:remove` before real people join.

**Want AI analysis?** Add `OPENAI_API_KEY` and `OPENAI_MODEL` (a model from your OpenAI account that supports structured outputs) to `.env.local` and restart. OpenAI charges you for usage. Each person can run 20 analyses a day.

## Part 3: Put it online

Finish Part 2 first. You also need accounts at https://github.com and https://vercel.com, and a domain name if you want to send email.

**1. Fill in the legal details.** Open `lib/legal.ts` and add your company, contact email and country. Have a lawyer check the terms and privacy pages, then set `reviewed` to `true`. Until then, both pages say "Draft".

**2. Check that it builds.** Run `npm test`, then `npm run build`. Both should finish without errors.

**3. Put the code on GitHub.** Create an empty **private** repository there. Then, in the project folder, run these one at a time, with your own repository address:

```
git init -b main
git add .
git status
git commit -m "Deal Sprint"
git remote add origin https://github.com/YOUR-NAME/deal-sprint.git
git push -u origin main
```

Before you commit, check that the `git status` list does **not** include `.env.local`, `.demo-data` or `node_modules`.

**4. Deploy on Vercel.** Choose **Add New > Project** and import the repository. Vercel recognises Next.js, so leave the build settings alone. Add these under **Environment Variables**, then deploy:

| Name | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Same as in `.env.local` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Same as in `.env.local` |
| `NEXT_PUBLIC_SITE_URL` | Your web address, such as `https://deal-sprint.vercel.app`, with no `/` at the end |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Optional, for AI analysis |

**Never add `SUPABASE_SECRET_KEY` to Vercel.** If you only learn your address after deploying, correct `NEXT_PUBLIC_SITE_URL` and choose **Redeploy**. Changed settings take effect only after a new deployment.

**5. Tell Supabase your address.** Under **Authentication**, in the URL settings, set the Site URL to your web address and add these redirect URLs:
   - `https://your-address/auth/callback`
   - `https://your-address/auth/reset`

**6. Set up email for sign-up and password resets.** Supabase's built-in sender is only for testing and allows about 2 emails an hour. Create an account at https://resend.com, verify your domain and create an API key. In Supabase, turn on custom SMTP under **Authentication** and enter:

| Setting | Value |
|---|---|
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | Your Resend API key |
| Sender | An address on your domain, such as `hello@your-domain.com` |

**7. Turn on email for notifications (optional).** This tells owners by email when an investor picks or messages them. In the Supabase SQL Editor, run this with your own values:

```sql
select vault.create_secret('YOUR-RESEND-API-KEY', 'resend_api_key');
select vault.create_secret('Deal Sprint <hello@your-domain.com>', 'email_from');
select vault.create_secret('https://your-address', 'site_url');
```

To check a delivery, run `select status_code, content from net._http_response order by id desc limit 5;`. A 200 means Resend accepted it. To turn these emails off again, run `delete from vault.secrets where name = 'resend_api_key';`.

**8. Try it as a real visitor.** On your live address: create an investor and an owner account, open both confirmation emails, reset a password, submit a listing with a document, approve it as the administrator, and run a sprint. If you added practice listings, run `npm run seed:remove` before inviting anyone.

**Later changes:** `git add .`, `git commit -m "What changed"`, `git push`. Vercel deploys each push by itself. If a change adds a file to `supabase/migrations`, run only that new file in the SQL Editor before you push.

**Costs:** Vercel's free Hobby plan is only for personal, non-commercial use, so a business needs Pro. Before launch, also check in Supabase that your plan includes the backups you need.

## How it works

| Folder | What's inside |
|---|---|
| `supabase/migrations` | The database: tables, permissions and all the 40-10-3 rules |
| `app` | One folder per page. `app/actions` holds what happens when someone presses a button |
| `components` | Reusable pieces. `sprint-board.tsx` is the timed screen |
| `lib` | Sign-in, AI, automatic checks and lists of options |
| `local`, `scripts` | Demo mode only |
| `tests` | Automatic checks of the rules |

**Why the rules live in the database.** Anyone can change what their own browser does. So the browser only *shows* the timer, and the database decides when 10 minutes are over, refuses a fourth pick and controls who can read what.

**How matching works.** Industry counts for 35 points, kind of opportunity 20, and region, stage and risk 15 each. Listings above the investor's budget are left out. Listings they have already been shown never come back.

**Who can see what**

| Information | Who |
|---|---|
| Listing cards | Investors who were dealt that listing, once their sprint starts |
| Full details | Investors who shortlisted it, once their sprint ends |
| Documents | Shortlisting investors the owner chose to share with |
| Owner's contact details | The owner and administrators |

## Not built yet

- Payments with Stripe. The subscriptions table exists, but nothing uses it.
- AI matching. Matching uses the points above, and the "anything else you look for" box doesn't affect it.
- Identity checks. Administrators verify owners by hand.
- Deleting your own account or downloading your data. People have to ask you.
