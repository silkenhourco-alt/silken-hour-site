/**
 * Silken Hour — inquiry rules shared by the server function and the tests.
 *
 * If you change an option in the form (public/inquire/index.html), change the
 * matching list below so the server keeps accepting it. `npm run check` will
 * tell you if the two have drifted apart.
 */

export const EVENT_TYPES = [
  "Wedding",
  "Nikkah",
  "Engagement",
  "Reception",
  "Bridal Event",
  "Other Celebration",
  "Other",
];

export const SERVICES = [
  "Behind-the-scenes coverage and candid moments",
  "Edited wedding and event recap videos",
  "Short-form content for Instagram Reels and TikTok",
  "Candid phone and digital photos",
  "Raw footage to keep and revisit",
  "Silken Spotlight guest interviews (add-on)",
  "I’d love help deciding",
];

export const COVERAGE = [
  "Up to 2 hours",
  "2 to 4 hours",
  "4 to 6 hours",
  "6 to 8 hours",
  "8 to 10 hours",
  "More than 10 hours",
  "Not sure yet",
];

export const REFERRALS = [
  "Instagram",
  "TikTok",
  "A friend or family member",
  "A vendor or venue",
  "Search engine",
  "At an event we captured",
  "Other",
];

const DETAIL_EVENT_TYPES = ["Other Celebration", "Other"];

export const LIMITS = {
  name: 120,
  email: 254,
  eventTypeDetail: 160,
  location: 160,
  partnerName: 120,
  phone: 40,
  venue: 200,
  additionalDates: 1000,
  budget: 60,
  referralDetail: 160,
  message: 5000,
};

const MULTILINE = new Set(["additionalDates", "message"]);
const TEXT_FIELDS = [
  "name", "email", "eventType", "eventTypeDetail", "eventDate", "location", "partnerName", "phone",
  "venue", "additionalDates", "coverageHours", "budget", "referral", "referralDetail", "message",
];

export const MIN_FILL_MS = 2500;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[0-9+().\-\s]*(?:(?:ext\.?|x)\s*[0-9]{1,6})?$/i;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/* ------------------------------------------------------------------ parsing */

/** Turn a request body (JSON or url-encoded form) into a plain object. */
export function parseBody(raw, contentType = "") {
  const type = contentType.toLowerCase();
  if (type.includes("application/json")) {
    const parsed = JSON.parse(raw || "{}");
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Body must be a JSON object");
    return parsed;
  }
  if (type.includes("application/x-www-form-urlencoded")) {
    const params = new URLSearchParams(raw);
    const out = {};
    for (const key of new Set(params.keys())) {
      const all = params.getAll(key);
      out[key] = key === "services" ? all : all[0];
    }
    return out;
  }
  throw new Error("Unsupported content type");
}

function cleanText(value, multiline) {
  if (Array.isArray(value)) value = value[0];
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") value = typeof value === "number" ? String(value) : "";
  let s = value.normalize("NFC").replace(/\r\n?/g, "\n");
  // drop control characters (keep newlines and tabs in multi-line fields)
  s = multiline ? s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "") : s.replace(/[\u0000-\u001F\u007F]/g, " ");
  s = multiline ? s.replace(/[ \t]+\n/g, "\n").replace(/\n{4,}/g, "\n\n\n") : s.replace(/\s+/g, " ");
  return s.trim();
}

function toBool(v) {
  if (Array.isArray(v)) v = v[0];
  return v === true || v === 1 || (typeof v === "string" && ["yes", "on", "true", "1"].includes(v.toLowerCase()));
}

/** Normalise raw input into the shape the rest of the code expects. */
export function normalize(input = {}) {
  const data = {};
  for (const key of TEXT_FIELDS) data[key] = cleanText(input[key], MULTILINE.has(key));
  data.dateFlexible = toBool(input.dateFlexible);
  data.locationUndecided = toBool(input.locationUndecided);
  let services = input.services;
  if (typeof services === "string") services = [services];
  data.services = Array.isArray(services)
    ? [...new Set(services.map((s) => cleanText(s, false)).filter(Boolean))].slice(0, 20)
    : [];
  if (!DETAIL_EVENT_TYPES.includes(data.eventType)) data.eventTypeDetail = "";
  if (data.referral !== "Other") data.referralDetail = "";
  data.honeypot = cleanText(input.website_url, false);
  const elapsed = Number(input.elapsedMs);
  data.elapsedMs = Number.isFinite(elapsed) ? elapsed : null;
  data.page = cleanText(input.page, false).slice(0, 200);
  return data;
}

/* ------------------------------------------------------------------- spam */

/**
 * Basic spam checks.
 *  - trap:    the hidden field was filled in (a bot). Accept silently, send nothing.
 *  - tooFast: the form was sent within a couple of seconds of the page loading.
 */
export function checkSpam(data) {
  return {
    trap: data.honeypot.length > 0,
    tooFast: data.elapsedMs !== null && data.elapsedMs >= 0 && data.elapsedMs < MIN_FILL_MS,
  };
}

/* ------------------------------------------------------------- validation */

/** Today's date (YYYY-MM-DD) in the business's time zone. */
export function todayIn(timeZone, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(now)
    .reduce((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function isRealDate(iso) {
  const m = DATE_RE.exec(iso);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

function shiftDays(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Check every rule the form promises. Returns null when everything is fine,
 * or an object of { fieldName: "message shown to the visitor" }.
 */
export function validate(data, { today } = {}) {
  const errors = {};
  const todayIso = today || todayIn("America/Toronto");

  if (!data.name) errors.name = "Enter your name.";

  if (!data.email) errors.email = "Enter your email address.";
  else if (!EMAIL_RE.test(data.email) || data.email.length > LIMITS.email) errors.email = "Enter an email address like name@example.com.";

  if (!data.eventType) errors.eventType = "Choose the type of event.";
  else if (!EVENT_TYPES.includes(data.eventType)) errors.eventType = "Choose one of the event types listed.";

  if (!data.eventDate && !data.dateFlexible) {
    errors.eventDate = "Choose your event date, or tick “Date flexible or still being decided”.";
  } else if (data.eventDate) {
    if (!isRealDate(data.eventDate)) errors.eventDate = "Enter a real date, like 12 June 2027.";
    // one day of grace for visitors in time zones behind the business
    else if (data.eventDate < shiftDays(todayIso, -1)) errors.eventDate = "Choose a date that hasn’t passed yet.";
    else if (data.eventDate > shiftDays(todayIso, 3660)) errors.eventDate = "Choose a date within the next 10 years.";
  }

  if (!data.location && !data.locationUndecided) {
    errors.location = "Enter the city or region, or tick “Still deciding”.";
  }

  if (data.phone && (!PHONE_RE.test(data.phone) || (data.phone.match(/\d/g) || []).length < 7)) {
    errors.phone = "Enter a phone number using numbers, spaces, brackets, dashes or a plus sign.";
  }

  if (data.services.some((s) => !SERVICES.includes(s))) errors.services = "Choose from the services listed.";
  if (data.coverageHours && !COVERAGE.includes(data.coverageHours)) errors.coverageHours = "Choose one of the options listed.";
  if (data.referral && !REFERRALS.includes(data.referral)) errors.referral = "Choose one of the options listed.";

  for (const [key, max] of Object.entries(LIMITS)) {
    if (!errors[key] && data[key] && data[key].length > max) {
      errors[key] = `Keep this under ${max.toLocaleString("en-CA")} characters.`;
    }
  }

  return Object.keys(errors).length ? errors : null;
}

/* ------------------------------------------------------------ formatting */

export function formatEventDate(iso) {
  if (!iso || !isRealDate(iso)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", weekday: "long", year: "numeric", month: "long", day: "numeric" })
    .format(new Date(Date.UTC(y, m - 1, d)));
}

const dash = (v) => (v ? v : "—");

/**
 * The fields sent to Formspree. Formspree stores each submission and emails
 * it to the form's address; the `email` field becomes the Reply-To and
 * `subject` becomes the email subject line.
 */
export function buildSubmission(data, { timeZone = "America/Toronto", now = new Date(), site = "" } = {}) {
  const dateText = data.eventDate
    ? formatEventDate(data.eventDate) + (data.dateFlexible ? " (flexible)" : "")
    : "Flexible or still being decided";
  const eventType = data.eventTypeDetail ? `${data.eventType}: ${data.eventTypeDetail}` : data.eventType;
  const shortDate = data.eventDate ? formatEventDate(data.eventDate).replace(/^[A-Za-z]+, /, "") : "date flexible";
  const referral = data.referralDetail ? `${data.referral}: ${data.referralDetail}` : data.referral;
  const submitted = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
  }).format(now);

  return {
    subject: `New inquiry: ${data.name}, ${data.eventType}, ${shortDate}`,
    email: data.email,
    "Name": data.name,
    "Event type": eventType,
    "Event date": dateText,
    "Event city or region": data.location ? data.location + (data.locationUndecided ? " (still deciding)" : "") : "Still deciding",
    "Partner’s name": dash(data.partnerName),
    "Phone": dash(data.phone),
    "Venue": dash(data.venue),
    "Additional celebration dates": dash(data.additionalDates),
    "Services": data.services.length ? data.services.join("; ") : "—",
    "Estimated coverage hours": dash(data.coverageHours),
    "Estimated budget (CAD)": dash(data.budget),
    "How they heard about us": dash(referral),
    "Anything they’d like us to know": dash(data.message),
    "Submitted": submitted + (site ? ` via ${site}` : ""),
  };
}

/* --------------------------------------------- pages for visitors without JS */

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export function htmlPage(title, bodyHtml) {
  return `<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)} | Silken Hour</title>
<link rel="stylesheet" href="/assets/css/site.css">
</head>
<body class="page-inquire">
<header class="site-header"><a class="wordmark-small" href="/"><img src="/assets/brand/silken-hour-wordmark.svg" alt="Silken Hour home" width="1261" height="436"></a><a class="back-link" href="/">Back to home</a></header>
<main class="inquiry"><div class="inquiry__inner">${bodyHtml}</div></main>
</body>
</html>`;
}
