// Run with:  npm test   (Node 18 or newer, no installs needed)
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, validate, parseBody, checkSpam, buildSubmission, SERVICES } from "../netlify/lib/inquiry.mjs";
import handler, { resolveEndpoint } from "../netlify/functions/inquire.mjs";

const TODAY = "2026-12-03";
const good = {
  name: "Aisha Khan",
  email: "aisha@example.com",
  eventType: "Nikkah",
  eventDate: "2027-06-12",
  location: "Mississauga",
  services: [SERVICES[0], "I’d love help deciding"],
  coverageHours: "4 to 6 hours",
  budget: "2,500–3,000",
  referral: "Instagram",
  message: "We'd love the mehndi night captured too.",
  website_url: "",
  elapsedMs: 45000,
};

/* ---------------- validation ---------------- */

test("a complete inquiry passes", () => {
  assert.equal(validate(normalize(good), { today: TODAY }), null);
});

test("each required field is reported when missing", () => {
  const errors = validate(normalize({}), { today: TODAY });
  assert.deepEqual(Object.keys(errors).sort(), ["email", "eventDate", "eventType", "location", "name"]);
});

test("'Date flexible' and 'Still deciding' make date and location optional", () => {
  const data = normalize({ ...good, eventDate: "", dateFlexible: "yes", location: "", locationUndecided: true });
  assert.equal(validate(data, { today: TODAY }), null);
});

test("dates: past, impossible and far-future dates are rejected; today and yesterday (time-zone grace) pass", () => {
  const v = (eventDate) => validate(normalize({ ...good, eventDate }), { today: TODAY });
  assert.match(v("2026-11-01").eventDate, /passed/);
  assert.match(v("2027-02-30").eventDate, /real date/);
  assert.match(v("2040-01-01").eventDate, /10 years/);
  assert.equal(v("2026-12-03"), null);
  assert.equal(v("2026-12-02"), null);
});

test("email format is checked", () => {
  assert.match(validate(normalize({ ...good, email: "aisha@" }), { today: TODAY }).email, /name@example.com/);
  assert.match(validate(normalize({ ...good, email: "not an email" }), { today: TODAY }).email, /name@example.com/);
});

test("options must come from the lists on the form", () => {
  const errs = validate(normalize({ ...good, eventType: "Rave", coverageHours: "48 hours", referral: "Billboard", services: ["Drone show"] }), { today: TODAY });
  assert.ok(errs.eventType && errs.coverageHours && errs.referral && errs.services);
});

test("phone numbers: common formats pass, junk fails", () => {
  for (const phone of ["416-555-0123", "(647) 555 0199", "+1 905 555 0100", "416.555.0123 ext 12"]) {
    assert.equal(validate(normalize({ ...good, phone }), { today: TODAY }), null, phone);
  }
  for (const phone of ["call me", "12345", "<script>"]) {
    assert.ok(validate(normalize({ ...good, phone }), { today: TODAY }).phone, phone);
  }
});

test("length limits are enforced", () => {
  const errs = validate(normalize({ ...good, message: "x".repeat(5001), name: "y".repeat(121) }), { today: TODAY });
  assert.match(errs.message, /5,000/);
  assert.match(errs.name, /120/);
});

test("form-encoded bodies keep every selected service", () => {
  const body = "name=A&email=a%40b.co&services=" + encodeURIComponent(SERVICES[1]) + "&services=" + encodeURIComponent(SERVICES[2]);
  const parsed = parseBody(body, "application/x-www-form-urlencoded");
  assert.deepEqual(normalize(parsed).services, [SERVICES[1], SERVICES[2]]);
});

test("whitespace and control characters are cleaned", () => {
  const d = normalize({ name: "  Aisha \u0007 Khan  ", message: "Line one\r\nLine two\u0000" });
  assert.equal(d.name, "Aisha Khan");
  assert.equal(d.message, "Line one\nLine two");
});

test("spam checks: honeypot and too-fast submissions", () => {
  assert.equal(checkSpam(normalize({ ...good, website_url: "http://spam" })).trap, true);
  assert.equal(checkSpam(normalize({ ...good, elapsedMs: 800 })).tooFast, true);
  assert.deepEqual(checkSpam(normalize({ ...good, elapsedMs: undefined })), { trap: false, tooFast: false });
});

test("the email to Silken Hour has a clear subject and the client's address for Reply-To", () => {
  const s = buildSubmission(normalize(good), { now: new Date("2026-12-03T23:00:00Z") });
  assert.equal(s.email, "aisha@example.com");
  assert.equal(s.subject, "New inquiry: Aisha Khan, Nikkah, June 12, 2027");
  assert.equal(s["Event date"], "Saturday, June 12, 2027");
  assert.equal(s["Phone"], "—");
});

test("endpoint setting accepts a full URL or a bare form ID", () => {
  assert.equal(resolveEndpoint("abcdwxyz"), "https://formspree.io/f/abcdwxyz");
  assert.equal(resolveEndpoint(" https://formspree.io/f/abcdwxyz "), "https://formspree.io/f/abcdwxyz");
  assert.equal(resolveEndpoint("http://formspree.io/f/abc"), null);
  assert.equal(resolveEndpoint(""), null);
});

/* ---------------- the endpoint itself ---------------- */

function post(body, { type = "application/json", accept = "application/json" } = {}) {
  return new Request("http://localhost/api/inquire", {
    method: "POST",
    headers: { "Content-Type": type, Accept: accept },
    body: type === "application/json" ? JSON.stringify(body) : body,
  });
}

function withFetch(impl, fn) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return impl(url, init); };
  return Promise.resolve(fn(calls)).finally(() => { globalThis.fetch = original; });
}

const futureDate = () => {
  const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d.toISOString().slice(0, 10);
};

test("endpoint: a valid inquiry is forwarded to Formspree and confirmed", async () => {
  process.env.FORMSPREE_ENDPOINT = "https://formspree.io/f/testform";
  await withFetch(() => new Response(JSON.stringify({ ok: true, next: "/thanks" }), { status: 200 }), async (calls) => {
    const res = await handler(post({ ...good, eventDate: futureDate() }));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://formspree.io/f/testform");
    const sent = JSON.parse(calls[0].init.body);
    assert.equal(sent.email, "aisha@example.com");
    assert.match(sent.subject, /^New inquiry: Aisha Khan, Nikkah/);
  });
});

test("endpoint: honeypot hits look successful but send nothing", async () => {
  process.env.FORMSPREE_ENDPOINT = "https://formspree.io/f/testform";
  await withFetch(() => { throw new Error("should not be called"); }, async (calls) => {
    const res = await handler(post({ ...good, eventDate: futureDate(), website_url: "buy now" }));
    assert.equal(res.status, 200);
    assert.equal(calls.length, 0);
  });
});

test("endpoint: invalid answers return 422 with field messages and send nothing", async () => {
  await withFetch(() => { throw new Error("should not be called"); }, async (calls) => {
    const res = await handler(post({ ...good, email: "nope" }));
    assert.equal(res.status, 422);
    const body = await res.json();
    assert.ok(body.errors.email);
    assert.equal(calls.length, 0);
  });
});

test("endpoint: too-fast submissions are turned back", async () => {
  const res = await handler(post({ ...good, eventDate: futureDate(), elapsedMs: 300 }));
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, "too_fast");
});

test("endpoint: a Formspree failure is reported as not sent", async () => {
  process.env.FORMSPREE_ENDPOINT = "https://formspree.io/f/testform";
  await withFetch(() => new Response(JSON.stringify({ error: "Form not found" }), { status: 404 }), async () => {
    const res = await handler(post({ ...good, eventDate: futureDate() }));
    assert.equal(res.status, 502);
    assert.equal((await res.json()).error, "delivery_failed");
  });
});

test("endpoint: a network failure is reported as not sent", async () => {
  process.env.FORMSPREE_ENDPOINT = "https://formspree.io/f/testform";
  await withFetch(() => { throw new TypeError("fetch failed"); }, async () => {
    const res = await handler(post({ ...good, eventDate: futureDate() }));
    assert.equal(res.status, 502);
  });
});

test("endpoint: missing configuration is reported, nothing is lost silently", async () => {
  delete process.env.FORMSPREE_ENDPOINT;
  const res = await handler(post({ ...good, eventDate: futureDate() }));
  assert.equal(res.status, 500);
  assert.equal((await res.json()).error, "not_configured");
});

test("endpoint: visitors without JavaScript get an HTML thank-you page", async () => {
  process.env.FORMSPREE_ENDPOINT = "https://formspree.io/f/testform";
  const form = new URLSearchParams({ name: "Sam Lee", email: "sam@example.com", eventType: "Wedding", dateFlexible: "yes", location: "Ottawa" });
  form.append("services", SERVICES[0]);
  await withFetch(() => new Response(JSON.stringify({ ok: true }), { status: 200 }), async () => {
    const res = await handler(post(form.toString(), { type: "application/x-www-form-urlencoded", accept: "text/html" }));
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /text\/html/);
    assert.match(await res.text(), /We’ve received your inquiry/);
  });
});

test("endpoint: only POST is allowed and oversized bodies are refused", async () => {
  const get = await handler(new Request("http://localhost/api/inquire"));
  assert.equal(get.status, 405);
  const big = await handler(post({ ...good, message: "x".repeat(40000) }));
  assert.equal(big.status, 413);
});
