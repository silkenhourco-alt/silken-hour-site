/**
 * Checks that the options in the inquiry form match the lists the server
 * accepts (netlify/lib/inquiry.mjs). Run:  npm run check
 */
import { readFile } from "node:fs/promises";
import { EVENT_TYPES, SERVICES, COVERAGE, REFERRALS } from "../netlify/lib/inquiry.mjs";

const html = await readFile(new URL("../public/inquire/index.html", import.meta.url), "utf8");
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim();

function selectOptions(name) {
  const m = html.match(new RegExp(`<select[^>]*name="${name}"[^>]*>([\\s\\S]*?)</select>`));
  if (!m) return null;
  return [...m[1].matchAll(/<option(?:\s+value="([^"]*)")?[^>]*>([^<]*)<\/option>/g)]
    .map(([, value, text]) => decode(value !== undefined ? value : text))
    .filter(Boolean);
}
const services = [...html.matchAll(/name="services"\s+value="([^"]+)"/g)].map((m) => decode(m[1]));

const checks = [
  ["Event type (eventType)", selectOptions("eventType"), EVENT_TYPES],
  ["Coverage hours (coverageHours)", selectOptions("coverageHours"), COVERAGE],
  ["How you heard (referral)", selectOptions("referral"), REFERRALS],
  ["Services (services)", services, SERVICES],
];

let ok = true;
for (const [label, form, server] of checks) {
  const missing = (form || []).filter((o) => !server.includes(o));
  const extra = server.filter((o) => !(form || []).includes(o));
  if (!form || missing.length || extra.length) {
    ok = false;
    console.error(`✗ ${label}`);
    if (missing.length) console.error(`   In the form but not accepted by the server: ${missing.join(" | ")}`);
    if (extra.length) console.error(`   Accepted by the server but not in the form: ${extra.join(" | ")}`);
  } else {
    console.log(`✓ ${label}`);
  }
}
if (!ok) {
  console.error("\nUpdate netlify/lib/inquiry.mjs so its lists match the form, then run this again.");
  process.exit(1);
}
