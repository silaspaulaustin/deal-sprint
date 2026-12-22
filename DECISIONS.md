# Deal Sprint: decisions on one page

**The problem.** Investors see more opportunities than they can read properly, and the good ones get lost.

**The idea.** Each week an investor gets up to 40 reviewed listings, has 10 minutes to screen them, and picks 3 to look into. The time limit covers only the first screening. Reading the details and talking to owners has no timer.

## Main decisions

| Decision | Why | What it costs |
|---|---|---|
| **The rules live in the database**, not the browser | People can change what their own browser does. The database keeps the time, refuses a fourth pick and controls who can read what | Rule changes need a database update, not just a new version of the site |
| **An administrator approves every listing**, and any edit needs a new approval | Approved text can't be swapped for something else later | Someone has to do the reviews, and owners wait |
| **Details open in stages:** card, then full details after a shortlist, then documents if the owner agrees | Owners keep control of sensitive information | Investors choose their 3 from a summary |
| **Checked facts and owners' claims look different** everywhere, including in what the AI receives | An unchecked revenue figure should never look verified | Administrators must do the checking by hand |
| **Listings never repeat, and gaps aren't filled** | A smaller honest set is better than padding | Full sets need 40 new listings a week for each investor |
| **Matching is a simple points system**, not AI | Anyone can see why a listing was shown | It ignores what investors write in their own words |
| **AI analysis is optional and gives no advice** | The app works without it, and people make the decision | Without an AI key, only the automatic checks appear |
| **Next.js, Supabase and Vercel** | One codebase, with sign-in, database and file storage managed for us | We depend on these companies and their prices |

## Where it stands

- **Working:** accounts, password reset, listings and reviews, the weekly sprint, comparing picks, messages, document sharing and the administrator tools. 21 automatic tests cover the rules and permissions.
- **Not built yet:** payments, AI matching, automatic identity checks, and deleting your own account.
- **Before real investors join:** legal review of the service, terms and privacy policy, and enough approved listings to fill weekly sets.

Deal Sprint doesn't give investment advice, handle investments or hold money.

To try it with invented listings, see Part 1 of the [README](README.md).
