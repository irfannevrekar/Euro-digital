import assert from "node:assert/strict";
import { test } from "node:test";
import handler, { resetForTests } from "../api/voice/whatsapp.ts";
import { buildInstructions, buildSession, buildTools, industryOf } from "../src/voice/config/session.ts";
import { hookFor, hookSettingFor, issueSendPass, normalisePhone, readSendPass } from "../src/voice/server/whatsapp.ts";

const PAGE = "/services/industry-specific/real-estate";
const HOOK = "https://hooks.example.test/webhook-trigger/abc";

test("a spoken phone number becomes one international number, or is refused", () => {
  assert.equal(normalisePhone("98765 43210"), "+919876543210", "ten digits are an Indian mobile");
  assert.equal(normalisePhone("098765-43210"), "+919876543210");
  assert.equal(normalisePhone("+91 98765 43210"), "+919876543210");
  assert.equal(normalisePhone("919876543210"), "+919876543210");
  assert.equal(normalisePhone("050 123 4567"), "+971501234567", "a UAE mobile");
  assert.equal(normalisePhone("971501234567"), "+971501234567");
  assert.equal(normalisePhone("00971 50 123 4567"), "+971501234567");
  assert.equal(normalisePhone("+44 7700 900123"), "+447700900123");
  for (const bad of ["", "12345", "1234567890", "98765 4321", "+12", "nine eight seven", "9876543210123456"]) assert.equal(normalisePhone(bad), null, `"${bad}" is not a number to send to`);
});

test("the send pass names the call, expires, and cannot be altered", () => {
  const now = 1_800_000_000_000;
  const pass = issueSendPass("secret", "5b0c9a52-0000-4000-8000-000000000001", 60, now);
  assert.deepEqual(readSendPass("secret", pass, now + 30_000), { sessionId: "5b0c9a52-0000-4000-8000-000000000001", industry: "" });
  assert.equal(readSendPass("secret", pass, now + 61_000), null, "expired");
  assert.equal(readSendPass("other", pass, now), null, "signed with another key");
  assert.equal(readSendPass("secret", pass.replace("0001", "0002"), now), null, "altered");
  assert.equal(readSendPass("secret", 42, now), null);
});

test("the send pass carries the industry the call started on, and it cannot be swapped", () => {
  const now = 1_800_000_000_000;
  const session = "5b0c9a52-0000-4000-8000-000000000001";
  const pass = issueSendPass("secret", session, 60, now, "healthcare");
  assert.deepEqual(readSendPass("secret", pass, now), { sessionId: session, industry: "healthcare" });
  assert.equal(readSendPass("secret", pass.replace(".healthcare.", ".law-firms."), now), null, "another industry");
  assert.equal(readSendPass("secret", pass.replace(".healthcare.", "."), now), null, "the industry removed");
  const plain = issueSendPass("secret", session, 60, now);
  const [expires, id, signature] = plain.split(".");
  assert.equal(readSendPass("secret", `${expires}.${id}.healthcare.${signature}`, now), null, "an industry added");
  assert.equal(industryOf("/services/industry-specific/healthcare"), "healthcare");
  assert.equal(industryOf("/services/industry-specific/saas-company"), "saas-company");
  for (const path of ["/", "/contact", "/services/industry-specific", "/payment/healthcare", null]) assert.equal(industryOf(path), "", String(path));
});

test("an industry with a hook of its own uses it; every other call uses the general hook", () => {
  const general = "https://crm.test/hooks/general";
  const own = "https://crm.test/hooks/healthcare";
  assert.equal(hookSettingFor("healthcare"), "GHL_WHATSAPP_WEBHOOK_URL_HEALTHCARE");
  assert.equal(hookSettingFor("saas-company"), "GHL_WHATSAPP_WEBHOOK_URL_SAAS_COMPANY");
  const env = { GHL_WHATSAPP_WEBHOOK_URL: general, GHL_WHATSAPP_WEBHOOK_URL_HEALTHCARE: ` ${own} ` };
  assert.deepEqual(hookFor(env, "healthcare"), { url: own, own: true });
  assert.deepEqual(hookFor(env, "real-estate"), { url: general, own: false });
  assert.deepEqual(hookFor(env, ""), { url: general, own: false });
  assert.deepEqual(hookFor({ ...env, GHL_WHATSAPP_WEBHOOK_URL_HEALTHCARE: "http://not-https.test" }, "healthcare"), { url: general, own: false }, "an address that is not https is not used");
  assert.deepEqual(hookFor({ GHL_WHATSAPP_WEBHOOK_URL_HEALTHCARE: own }, "healthcare"), { url: own, own: true }, "works without a general hook");
  assert.equal(hookFor({ GHL_WHATSAPP_WEBHOOK_URL_HEALTHCARE: own }, "law-firms"), null);
  assert.deepEqual(hookFor(env, "../HEALTHCARE"), { url: general, own: false }, "a strange industry name falls back to the general hook");
});

interface Sent {
  url: string;
  body: Record<string, unknown>;
}

async function call(body: unknown, headers: Record<string, string> = { origin: "https://site.test", host: "site.test", "x-forwarded-for": "203.0.113.9" }): Promise<{ status: number; json: Record<string, unknown> }> {
  let status = 0;
  let json: Record<string, unknown> = {};
  await handler(
    { method: "POST", headers, body },
    {
      setHeader: () => undefined,
      status: (code: number) => ({
        json: (value: unknown) => {
          status = code;
          json = value as Record<string, unknown>;
        },
      }),
    },
  );
  return { status, json };
}

test("the endpoint sends once to the CRM, only with a pass, a confirmed number and the visitor's consent", async (t) => {
  const sent: Sent[] = [];
  const logged: string[] = [];
  const realFetch = globalThis.fetch;
  const realLog = console.log;
  const realWarn = console.warn;
  let crmStatus = 200;
  globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
    sent.push({ url: String(url), body: JSON.parse(String(init?.body)) as Record<string, unknown> });
    return new Response(JSON.stringify({ status: "Success" }), { status: crmStatus });
  }) as typeof fetch;
  console.log = (...parts: unknown[]) => void logged.push(parts.map(String).join(" "));
  console.warn = (...parts: unknown[]) => void logged.push(parts.map(String).join(" "));
  process.env.XAI_API_KEY = "test-signing-secret";
  process.env.GHL_WHATSAPP_WEBHOOK_URL = HOOK;
  resetForTests();
  t.after(() => {
    globalThis.fetch = realFetch;
    console.log = realLog;
    console.warn = realWarn;
    delete process.env.GHL_WHATSAPP_WEBHOOK_URL;
    delete process.env.XAI_API_KEY;
  });

  const session = "5b0c9a52-0000-4000-8000-000000000001";
  const pass = issueSendPass("test-signing-secret", session, 60);
  const good = { pass, phone: "98765 43210", number_confirmed: true, name: "Rahul", interest: "calling agent for portal leads", language: "hinglish", page: PAGE };

  assert.equal((await call({ ...good, pass: "nope" })).status, 401, "no pass, no send");
  assert.equal((await call(good, { origin: "https://evil.test", host: "site.test" })).status, 403, "another site");
  assert.deepEqual((await call({ ...good, number_confirmed: false })).json, { ok: false, error: "number_not_confirmed" });
  assert.equal((await call({ ...good, phone: "12345" })).json.error, "invalid_number");
  assert.equal(sent.length, 0, "nothing reached the CRM so far");

  const first = await call(good);
  assert.deepEqual(first.json, { ok: true, sent_to_ending: "3210" });
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.url, HOOK);
  const payload = sent[0]!.body;
  assert.equal(payload.phone, "+919876543210");
  assert.equal(payload.name, "Rahul");
  assert.equal(payload.consent, "yes");
  assert.equal(payload.event, "whatsapp_details_requested");
  assert.equal(payload.page, PAGE);
  assert.equal(typeof payload.idempotency_key, "string");

  // A description where the name goes is not passed on as a name.
  // (checked on the next number below)

  // A retry, or the assistant calling twice: the CRM is not called again.
  const again = await call({ ...good, phone: "+91 9876543210" });
  assert.deepEqual(again.json, { ok: true, already_sent: true, sent_to_ending: "3210" });
  assert.equal(sent.length, 1, "no double send");

  // The CRM refusing is reported as a failure, and that number may be tried again.
  crmStatus = 500;
  const failed = await call({ ...good, phone: "050 123 4567" });
  assert.deepEqual(failed.json, { ok: false, error: "send_failed" });
  crmStatus = 200;
  assert.equal((await call({ ...good, phone: "050 123 4567", name: "Broker from Mumbai" })).json.ok, true);
  assert.equal(sent.at(-1)!.body.name, "", "a description is not a name");
  assert.equal((await call({ ...good, phone: "+44 7700 900123" })).json.error, "too_many", "two numbers a call at the most");

  assert.ok(logged.length > 0, "each send leaves a log line");
  for (const line of logged) assert.ok(!/9876543210|501234567|Rahul|webhook-trigger/.test(line), `personal data or the hook in a log line: ${line}`);

  // A call that started on the healthcare page goes to healthcare's own hook, and says which industry it is.
  resetForTests();
  process.env.GHL_WHATSAPP_WEBHOOK_URL_HEALTHCARE = `${HOOK}-healthcare`;
  const before = sent.length;
  const fromHealthcare = issueSendPass("test-signing-secret", "5b0c9a52-0000-4000-8000-000000000002", 60, Date.now(), "healthcare");
  const fromLaw = issueSendPass("test-signing-secret", "5b0c9a52-0000-4000-8000-000000000003", 60, Date.now(), "law-firms");
  assert.equal((await call({ ...good, pass: fromHealthcare })).json.ok, true);
  assert.equal(sent[before]!.url, `${HOOK}-healthcare`);
  assert.equal(sent[before]!.body.industry, "healthcare");
  assert.equal((await call({ ...good, pass: fromLaw })).json.ok, true);
  assert.equal(sent[before + 1]!.url, HOOK, "an industry without a hook of its own uses the general one");
  assert.equal(sent[before + 1]!.body.industry, "law-firms");
  assert.equal((await call(good)).json.ok, true);
  assert.equal(sent[before + 2]!.url, HOOK);
  assert.equal(sent[before + 2]!.body.industry, "");
  for (const line of logged) assert.ok(!/crm\.test|hooks\//.test(line.replace(/own_hook/g, "")), `the hook's address in a log line: ${line}`);
  delete process.env.GHL_WHATSAPP_WEBHOOK_URL_HEALTHCARE;

  delete process.env.GHL_WHATSAPP_WEBHOOK_URL;
  assert.equal((await call(good)).status, 503, "not configured");
});

test("the assistant gets the WhatsApp tool and its rules only when sending is connected", () => {
  for (const variant of [null, "lean"]) {
    const off = buildInstructions({ voiceId: "ara", pagePath: PAGE, variant });
    const on = buildInstructions({ voiceId: "ara", pagePath: PAGE, variant, whatsapp: true });
    assert.ok(/NOT connected/.test(off) && /Do not ask for a phone number/.test(off), "without the hook it stays honest that it cannot send");
    assert.ok(!/send_whatsapp_details/.test(off));
    assert.ok(/send_whatsapp_details/.test(on) && !/Do not ask for a phone number/.test(on));
    assert.ok(/in any language/.test(on) && /read the digits back/i.test(on) && /number_confirmed true/.test(on));
    assert.ok(/never say it was sent/i.test(on) && /never say you did/i.test(on), "honesty rules stay");
  }
  // The call itself gets both together: the rules and the tool, or neither.
  const connected = buildSession({ voiceId: "ara", pagePath: PAGE, whatsapp: true }).session;
  assert.ok(/send_whatsapp_details at once/.test(connected.instructions) && connected.tools.some((tool) => tool.name === "send_whatsapp_details"));
  const plain = buildSession({ voiceId: "ara", pagePath: PAGE }).session;
  assert.ok(!/send_whatsapp_details/.test(plain.instructions) && !plain.tools.some((tool) => tool.name === "send_whatsapp_details"));
  assert.ok(!buildTools().some((tool) => tool.name === "send_whatsapp_details"));
  const tool = buildTools({ whatsapp: true }).find((entry) => entry.name === "send_whatsapp_details");
  assert.deepEqual(tool?.parameters.required, ["phone", "number_confirmed"]);
});
