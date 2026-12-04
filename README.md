# Silken Hour website

Two pages and a working inquiry form:

| Address | What it is |
|---|---|
| `/` | Homepage: opening reveal, About, What we capture, Silken Spotlight, a hidden portfolio, and the “Tell us what you’re celebrating.” invitation |
| `/inquire` | The inquiry form, with the thank-you message shown on the same page once the inquiry is received |
| `/api/inquire` | The form backend. It isn’t a page; the form sends answers here |

**How an inquiry travels:** the visitor sends the form → the Netlify function at `/api/inquire` checks every answer on the server and filters spam → it passes the inquiry to **Formspree** → Formspree **saves it** in your Formspree dashboard and **emails it to silkenhour.co@gmail.com**, with the client’s address as **Reply-To** → only then does the visitor see the thank-you message. If anything fails along the way, the visitor sees an error, their answers stay in the form, and they can try again.

Hosting (Netlify) and the form service (Formspree) both have free plans that cover a new business. Setup takes about 30 minutes.

---

## What you need

- A **GitHub** account (free): stores the site files. → https://github.com/signup
- A **Netlify** account (free): publishes the site and runs the form backend. → https://app.netlify.com/signup (choose “Sign up with GitHub”)
- A **Formspree** account (free): saves inquiries and emails them to you. → https://formspree.io/register

---

## Step 1: Put the files on GitHub

1. Unzip `silken-hour-site.zip`. You’ll get a folder named `silken-hour` containing `public`, `netlify`, `scripts`, `tests`, `netlify.toml`, `package.json` and this README.
2. On GitHub, select **+** (top right) → **New repository**.
   - Repository name: `silken-hour-site`
   - Choose **Private**
   - Leave every other option unticked, then select **Create repository**.
3. On the empty repository page, select the link **uploading an existing file**.
4. Open the unzipped `silken-hour` folder, select **everything inside it** (not the folder itself), and drag it all into the GitHub upload area. Use Chrome, Edge or Firefox; they upload folders correctly.
5. Wait for every file to finish uploading, then select **Commit changes**.
6. Check: the repository’s main page should list `netlify.toml` and `README.md` at the top level, next to the `public` and `netlify` folders. If you see a single `silken-hour` folder instead, delete the repository and repeat step 4 with the folder’s contents.

## Step 2: Publish on Netlify

1. In Netlify, go to your team’s **Projects** page and select **Add new project** → **Import an existing project**.
2. Choose **GitHub**, approve access if asked, and pick `silken-hour-site`.
3. On the settings screen, leave everything as it is. The included `netlify.toml` tells Netlify there is no build command, that the site lives in `public`, and where the form backend is.
4. Select **Deploy**. After about a minute your site is live at an address like `https://random-name-12345.netlify.app`.
5. (Optional) Change that address: **Project configuration** → **General** → **Project details** → **Change project name**, e.g. `silkenhour` → `https://silkenhour.netlify.app`.

The site works now, but the form will say it isn’t connected yet. That’s expected until Step 4.

## Step 3: Create the Formspree form and verify silkenhour.co@gmail.com

1. Sign up at https://formspree.io/register **using silkenhour.co@gmail.com**.
2. Open the confirmation email Formspree sends to silkenhour.co@gmail.com and select the verification link. **This is the verification step:** Formspree only delivers inquiries to addresses that have been verified.
   - If you signed up with a different address, go to **Account** → **Linked emails**, add silkenhour.co@gmail.com, and select the link in the verification email that arrives there.
3. In the Formspree dashboard, select **+** → **New Form**.
   - Form name: `Silken Hour inquiries`
   - Send emails to (Formspree may call this the target email): `silkenhour.co@gmail.com`
   - Select **Create Form**.
4. Open the form’s **Integration** tab. Copy the address under **“Your form’s endpoint is”**. It looks like `https://formspree.io/f/abcdwxyz`.
5. Open the form’s **Settings** tab. Under **Spam protection**, turn **CAPTCHA off**. Inquiries reach Formspree from your own server, which already filters spam, so a CAPTCHA would block real inquiries.

You don’t need to set Reply-To anywhere. The site sends the client’s address in Formspree’s `email` field, which Formspree uses as the Reply-To automatically.

## Step 4: Connect the form to Netlify

1. In Netlify, open your project → **Project configuration** → **Environment variables** → **Add a variable** → **Add a single variable**.
2. Key: `FORMSPREE_ENDPOINT`
   Value: the endpoint you copied, e.g. `https://formspree.io/f/abcdwxyz`
   Leave scopes and deploy contexts at their defaults (all), then select **Create variable**.
3. Go to **Deploys** → **Trigger deploy** → **Deploy project**. Environment variables only take effect after a fresh deploy. Wait until the deploy shows **Published**.

Optional: add `SITE_TIMEZONE` (default `America/Toronto`). It sets the time zone for the “Submitted” time in each email and for deciding which event dates have already passed.

## Step 5: Send a test inquiry and confirm it arrives

1. On your phone or computer, open `https://YOUR-SITE.netlify.app/inquire`.
2. Fill in the form using **a personal email address that isn’t silkenhour.co@gmail.com** (so you can test Reply-To). Tick a couple of services and write a short message.
3. Select **Send my inquiry**. The button shows **Sending…**, then the page shows:
   > Thank you for reaching out to Silken Hour. We’ve received your inquiry and will be in touch by email.
4. In Formspree, open the form → **Submissions**. Your test inquiry should be listed.
5. In Gmail (silkenhour.co@gmail.com), find the email with the subject **New inquiry: [name], [event type], [date]**. Check **Spam** and **Promotions** if it isn’t in the inbox. If it’s in Spam, open it and select **Report not spam** so future inquiries land in the inbox.
6. Select **Reply** on that email. The **To** line should show the personal address you used in step 2. That confirms Reply-To works.
7. Optional: in Formspree, delete the test submission.

If something doesn’t work, see **Troubleshooting** below.

## Step 6: Use your own domain (optional)

1. In Netlify: **Domain management** → **Add a domain** → enter your domain (e.g. `silkenhour.ca`) and follow the prompts.
2. Netlify will either ask you to point your domain’s nameservers to Netlify (simplest) or give you DNS records to add at your domain registrar.
3. HTTPS is set up automatically once the domain connects. This can take from a few minutes up to a day.
4. Afterwards, run Step 5 again on the new domain.

---

## Making changes

Every change follows the same pattern. On GitHub, open the file, select the **pencil icon** (Edit), make your change, then select **Commit changes**. Netlify republishes the site automatically in about a minute.

### The settings file: `public/site-config.js`

Most of what you’ll change lives here, with instructions inside the file:

| To… | Change |
|---|---|
| **Hide the launch date** after launch | `launchDate: { show: false, … }` |
| **Change the launch-date text** | `text: "January 1, 2027"` |
| **Replace the wordmark** with an original logo file | The site uses your wordmark traced from the launch graphic (`public/assets/brand/silken-hour-wordmark.svg`, plus an ivory copy for the dark footer). For an even sharper result, get the original logo file from whoever designed it. On GitHub, open the `public/assets/brand` folder → **Add file** → **Upload files**, then point `logo.src` (espresso version, for the ivory pages) and `logo.srcOnDark` (ivory version, for the footer) at your files. SVG is best; otherwise a transparent PNG at least 1600px wide. |
| **Change the veil** | Upload your image to `public/assets/images/` and set `veil: { src: "/assets/images/your-veil.png", fit: "cover" }`. Use `fit: "stretch"` for artwork that should reshape to the screen (like the included SVG) and `fit: "cover"` for photos. Transparent PNG or WebP works best. |
| **Add social links** | Fill in the `url` for Instagram or TikTok, or add a line like `{ label: "Pinterest", url: "https://…" }`. Links with no url stay hidden. |
| **Show the portfolio** | Upload photos into the `public/assets/portfolio` folder the same way, list them in `portfolio.items` (the file shows an example), and set `show: true`. |

Keep the quotes and commas exactly as they are. If the homepage suddenly loses its launch date or social links after an edit, a missing comma or quote in this file is the usual cause.

### Wordmark text and page copy

- All homepage copy is in `public/index.html`, and the inquiry page copy is in `public/inquire/index.html`. Comments in each file mark the sections.
- **Pricing, testimonials, turnaround times and service area are deliberately not published.** A comment in `public/index.html` marks where to add them.

### Form options

To add or rename an option (an event type, a service, a coverage range, or a “How did you hear about us?” choice), change it in **both** places:

1. `public/inquire/index.html`, the form
2. `netlify/lib/inquiry.mjs`, the lists the server accepts (`EVENT_TYPES`, `SERVICES`, `COVERAGE`, `REFERRALS`)

If you can run commands, `npm run check` confirms the two match. If they don’t match, the server will reject that option with “Choose one of the options listed”.

---

## Troubleshooting

| What you see | What it means and what to do |
|---|---|
| “Our inquiry form isn’t connected yet…” | `FORMSPREE_ENDPOINT` is missing or mistyped. Redo Step 4, including the redeploy. |
| “We couldn’t deliver your inquiry just now…” | Formspree turned the inquiry away. Check that CAPTCHA is off (Step 3.5), that the endpoint is copied exactly, and that you haven’t passed the month’s submission limit. Netlify shows the exact reason in your project’s function logs: **Logs & metrics** → **Functions** → **inquire**. |
| Thank-you message appears, but no email | Look in Formspree **Submissions**. If the inquiry is there, check Gmail’s Spam and Promotions folders, and confirm the form’s **Send emails to** is silkenhour.co@gmail.com and verified. If it isn’t there either, look in Formspree’s **Spam** folder and mark it as not spam. |
| “Several inquiries were sent from this connection…” | The built-in limit (6 per minute from one visitor) was reached. Wait a minute. |
| Form changes don’t appear | Wait for Netlify’s deploy to finish, then refresh. On phones, close and reopen the tab. |

---

## Free plan limits

- **Formspree Free:** 50 submissions a month, and 30 days of submission history in the dashboard. Every inquiry is also in your Gmail, which keeps it permanently. Formspree emails you as you approach the monthly limit; the paid plans raise it.
- **Netlify Free:** 300 credits a month. Each published change (production deploy) uses about 15 credits, so group several edits into one commit when you can. Site visits and the form use very little.

Plans change. Check https://formspree.io/plans and https://www.netlify.com/pricing for current details.

---

## For whoever maintains the code

```
public/                    the website (Netlify publishes this folder)
  index.html               homepage
  inquire/index.html       inquiry page
  site-config.js           owner-editable settings
  assets/css/site.css      all styles; brand tokens at the top
  assets/js/boot.js        runs before paint: applies settings, enables motion
  assets/js/site.js        settings: launch date, logo/veil swaps, socials, portfolio
  assets/js/inquire.js     form: validation, loading state, errors, draft, submission
  assets/brand/            wordmark (espresso + ivory SVG, traced from the launch graphic)
  assets/images/veil.svg   veil artwork (separate from the wordmark)
  assets/images/og-image.jpg  social sharing preview, cropped from the launch graphic
netlify/functions/inquire.mjs  POST /api/inquire: spam checks, validation, Formspree delivery
netlify/lib/inquiry.mjs        validation rules and option lists, shared with the tests
scripts/dev-server.mjs         local preview with a pretend Formspree
scripts/check-form.mjs         confirms the form options match the server’s lists
tests/inquiry.test.mjs         22 automated tests for validation and the endpoint
```

- **Preview locally** (Node 20 or newer, nothing to install): `npm run dev` → http://localhost:8888. Inquiries print in the terminal instead of being emailed. Use `FORMSPREE_ENDPOINT=https://formspree.io/f/… npm run dev` to send real test emails, or `MOCK_FORMSPREE=fail npm run dev` to see the “not sent” state.
- **Test:** `npm test` or `npm run check`.
- **Fonts:** loaded from Google Fonts. Cormorant Garamond for headings, Cormorant Upright for the Silken Spotlight title, Jost for body text. The wordmark is an image, so it doesn't depend on fonts.
- **Motion:** the opening reveal is pure CSS. It plays once per page load, never blocks scrolling, and is skipped for visitors who have reduced motion turned on, who see the finished composition instead.
- **Spam protection:** a hidden honeypot field (filled-in submissions are quietly dropped), a minimum fill time of 2.5 seconds, Netlify’s rate limit (6 requests per minute per visitor), payload size limits, strict server-side validation, plus Formspree’s own spam filter.
- **Without JavaScript** the form still posts normally, and the server replies with a simple thank-you page or a list of problems.
- **Privacy:** inquiries are stored by Formspree and Gmail. Consider adding a short privacy note to the inquiry page explaining how you use client details.
