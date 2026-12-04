/**
 * Silken Hour — inquiry endpoint  (POST /api/inquire)
 *
 * 1. Accepts the form as JSON (from the page's script) or as a normal form post
 *    (visitors without JavaScript).
 * 2. Spam checks: hidden honeypot field, minimum fill time, and Netlify's
 *    per-visitor rate limit (see `config` at the bottom).
 * 3. Server-side validation of every field.
 * 4. Forwards the inquiry to Formspree, which saves it to your Formspree
 *    dashboard and emails it to silkenhour.co@gmail.com with the client's
 *    address as Reply-To.
 * 5. Only reports success after Formspree has accepted the inquiry.
 *
 * Settings (Netlify → Project configuration → Environment variables):
 *   FORMSPREE_ENDPOINT  required. Your form's endpoint, e.g. https://formspree.io/f/abcdwxyz
 *                       (the form ID on its own, e.g. abcdwxyz, also works)
 *   SITE_TIMEZONE       optional. Defaults to America/Toronto.
 */
import {
  parseBody, normalize, checkSpam, validate, buildSubmission, todayIn, htmlPage, escapeHtml,
} from "../lib/inquiry.mjs";

const MAX_BYTES = 32 * 1024;
const UPSTREAM_TIMEOUT_MS = 8000;

function env(name) {
  try {
    const v = globalThis.Netlify?.env?.get?.(name);
    if (v) return v;
  } catch { /* not running on Netlify */ }
  return process.env[name];
}

export function resolveEndpoint(value) {
  const v = (value || "").trim();
  if (!v) return null;
  if (/^[A-Za-z0-9]{6,}$/.test(v)) return `https://formspree.io/f/${v}`;
  try {
    const url = new URL(v);
    return url.protocol === "https:" || url.hostname === "localhost" || url.hostname === "127.0.0.1" ? url.toString() : null;
  } catch {
    return null;
  }
}

function reply(status, body, { json, extraHeaders = {} } = {}) {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", ...extraHeaders };
  if (json) {
    return new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json; charset=utf-8" } });
  }
  // A simple page for visitors whose browsers don't run the form script
  let html;
  if (body.ok) {
    html = htmlPage("Thank you", `
      <div class="thanks">
        <h1 class="thanks__title">Inquiry received.</h1>
        <p>Thank you for reaching out to Silken Hour. We’ve received your inquiry and will be in touch by email.</p>
        <p class="thanks__actions"><a class="button" href="/">Back to home</a></p>
      </div>`);
  } else if (body.errors) {
    const items = Object.values(body.errors).map((m) => `<li>${escapeHtml(m)}</li>`).join("");
    html = htmlPage("Check your answers", `
      <h1 class="inquiry__title">Check your answers.</h1>
      <div class="form-alert form-alert--error" style="margin-top:2rem">
        <p class="form-alert__title">Your inquiry wasn’t sent yet.</p>
        <ul>${items}</ul>
      </div>
      <p style="margin-top:1.5rem">Use your browser’s back button to return to the form. Your answers should still be there.</p>`);
  } else {
    html = htmlPage("Not sent", `
      <h1 class="inquiry__title">Your inquiry wasn’t sent.</h1>
      <div class="form-alert form-alert--error" style="margin-top:2rem"><p>${escapeHtml(body.message || "Something went wrong on our side.")}</p></div>
      <p style="margin-top:1.5rem">Use your browser’s back button to return to your answers and try again.</p>`);
  }
  return new Response(html, { status, headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}

export default async function handler(req) {
  const contentType = req.headers.get("content-type") || "";
  const json = contentType.includes("application/json") || (req.headers.get("accept") || "").includes("application/json");

  if (req.method !== "POST") {
    return reply(405, { ok: false, error: "method_not_allowed", message: "Send the inquiry form to this address." }, { json: true, extraHeaders: { Allow: "POST" } });
  }

  if (Number(req.headers.get("content-length") || 0) > MAX_BYTES) {
    return reply(413, { ok: false, error: "too_large", message: "That inquiry is too long to send. Shorten your message and try again." }, { json });
  }

  let input;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BYTES) {
      return reply(413, { ok: false, error: "too_large", message: "That inquiry is too long to send. Shorten your message and try again." }, { json });
    }
    input = parseBody(raw, contentType);
  } catch {
    return reply(400, { ok: false, error: "bad_request", message: "The form didn’t arrive in a format we recognise. Reload the page and try again." }, { json });
  }

  const data = normalize(input);

  // Spam checks
  const spam = checkSpam(data);
  if (spam.trap) {
    // Pretend everything worked so automated senders learn nothing. Nothing is sent.
    return reply(200, { ok: true }, { json });
  }
  if (spam.tooFast) {
    return reply(400, { ok: false, error: "too_fast", message: "That was sent very quickly. Take a moment to check your answers, then select “Send my inquiry” again." }, { json });
  }

  // Server-side validation
  const timeZone = env("SITE_TIMEZONE") || "America/Toronto";
  const errors = validate(data, { today: todayIn(timeZone) });
  if (errors) {
    return reply(422, { ok: false, error: "invalid", errors, message: "Some answers need a look." }, { json });
  }

  // Delivery
  const endpoint = resolveEndpoint(env("FORMSPREE_ENDPOINT"));
  if (!endpoint) {
    console.error("[inquire] FORMSPREE_ENDPOINT is missing or invalid. Add it under Project configuration → Environment variables, then redeploy.");
    return reply(500, { ok: false, error: "not_configured", message: "Our inquiry form isn’t connected yet, so nothing was sent. Your answers are still here. Please try again later." }, { json });
  }

  const site = env("URL") || "";
  const submission = buildSubmission(data, { timeZone, site: site.replace(/^https?:\/\//, "") });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(site ? { Referer: site.endsWith("/") ? site + "inquire" : site + "/inquire" } : {}),
      },
      body: JSON.stringify(submission),
      signal: controller.signal,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.ok === false || body.error) {
      console.error(`[inquire] Formspree rejected the inquiry: HTTP ${res.status}`, JSON.stringify(body).slice(0, 500));
      return reply(502, { ok: false, error: "delivery_failed", message: "We couldn’t deliver your inquiry just now, so nothing was sent. Your answers are still here. Try again in a few minutes." }, { json });
    }
  } catch (err) {
    console.error("[inquire] Could not reach Formspree:", err && err.name === "AbortError" ? "timed out" : String(err));
    return reply(502, { ok: false, error: "delivery_failed", message: "We couldn’t deliver your inquiry just now, so nothing was sent. Your answers are still here. Try again in a few minutes." }, { json });
  } finally {
    clearTimeout(timer);
  }

  return reply(200, { ok: true }, { json });
}

export const config = {
  path: "/api/inquire",
  // Basic flood protection: at most 6 requests per minute from one visitor.
  rateLimit: {
    windowLimit: 6,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
