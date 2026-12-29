/**
 * A typed call on a page of the site, in a real browser: what the assistant answers, which
 * service the browser connected to, and what the page reported at the end.
 *
 *   node --import tsx voice-bench/page-call.ts <page path> "<line>" ["<line>" ...]
 *   BASE=https://<address> …     another address than the local server on port 5199
 *
 * Costs a real call. Nothing is sent anywhere but to the site under test.
 */
import { chromium } from "@playwright/test";

const base = process.env.BASE ?? "http://localhost:5199";
const [path = "/services/industry-specific/real-estate", ...lines] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const page = await browser.newPage({ viewport: { width: 1366, height: 820 } });
const sockets = new Set<string>();
page.on("websocket", (socket) => sockets.add(new URL(socket.url()).host));
page.on("request", (request) => {
  if (!request.url().endsWith("/api/voice/diag")) return;
  const report = (request.postData() ?? "").match(/"engine":"[a-z]+"|"turn_tokens":\d+|"tools":\d+|"demo":"[a-z-]+"/g);
  if (report) console.log("report:", report.join(" "));
});
// How often the booking calendar was opened (the event of src/constants/booking.ts).
await page.addInitScript((name) => {
  const counter = window as unknown as { calendarOpened: number };
  counter.calendarOpened = 0;
  window.addEventListener(name, () => (counter.calendarOpened += 1));
}, "eurodigital:open-booking-modal");
await page.goto(base + path);
const turns = page.locator('[data-testid="voice-transcript"]').first().getByTestId("voice-turn-agent");
for (let attempt = 0; attempt < 8; attempt += 1) {
  await page.getByTestId("voice-start-typing").click({ timeout: 2000 }).catch(() => undefined);
  if ((await page.getByTestId("voice-card").getAttribute("data-phase")) !== "idle") break;
  await page.waitForTimeout(800);
}
/** Listening, and still listening two and a half seconds later. */
const quiet = async (): Promise<void> => {
  const listening = page.locator('[data-phase="listening"]').first();
  for (let second = 0; second < 60; second += 1) {
    if (await listening.isVisible().catch(() => false)) {
      await page.waitForTimeout(2500);
      if (await listening.isVisible().catch(() => false)) return;
    }
    await page.waitForTimeout(1000);
  }
};
const shown = async (): Promise<string> =>
  page.evaluate(() => [...document.querySelectorAll('[data-agent-highlight="on"]')].map((node) => node.getAttribute("data-agent-id")).join(",") + " @ " + window.location.pathname + ", calendar opened " + (window as unknown as { calendarOpened: number }).calendarOpened + "x");
await turns.first().waitFor({ timeout: 60_000 });
await quiet();
console.log("ASSISTANT:", (await turns.first().innerText()).replace(/\s+/g, " "));
for (const line of lines) {
  const before = await turns.count();
  const input = page.getByTestId("voice-input").first();
  await input.fill(line);
  await input.press("Enter");
  console.log("VISITOR:", line);
  for (let wait = 0; wait < 60 && (await turns.count()) <= before; wait += 1) await page.waitForTimeout(500);
  await quiet();
  console.log("ASSISTANT:", (await turns.allInnerTexts()).slice(before).join(" | ").replace(/\s+/g, " "), `[shown: ${await shown()}]`);
}
await page.getByTestId("voice-stop").first().click().catch(() => undefined);
await page.waitForTimeout(2500);
console.log("connected to:", [...sockets].filter((host) => !host.startsWith("localhost")).join(", "));
await browser.close();
process.exit(0);
