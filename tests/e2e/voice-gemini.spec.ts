import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * The second engine (Google's Gemini 4 Live, `?engine=gemini`), checked against the real
 * service with typed turns on the healthcare page: it greets, answers, shows a section,
 * keeps its key on the server, and reports its numbers.
 *
 *   VOICE_GEMINI=1 npx playwright test voice-gemini
 *
 * One call only: every turn counts 35,000 to 45,000 tokens against the key (measured 17 Dec 2026).
 */

const HEALTHCARE = "/services/industry-specific/healthcare";
const agentTurns = (page: Page) => page.locator('[data-testid="voice-transcript"]').first().getByTestId("voice-turn-agent");

function geminiKey(): string {
  try {
    const line = readFileSync(join(process.cwd(), ".env.local"), "utf8").split("\n").find((entry) => entry.startsWith("GEMINI_API_KEY="));
    return line?.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "") ?? "";
  } catch {
    return "";
  }
}

async function showConversation(page: Page): Promise<"card" | "dock"> {
  const onScreen = await page.evaluate(() => {
    const box = document.querySelector('[data-testid="voice-card"]')?.getBoundingClientRect();
    return Boolean(box && box.bottom > 120 && box.top < window.innerHeight - 120);
  });
  if (onScreen) return "card";
  const dock = page.getByTestId("voice-dock");
  await expect(dock).toBeVisible();
  if (!(await dock.getByTestId("voice-transcript").isVisible().catch(() => false))) await dock.getByTestId("voice-dock-toggle").click();
  await expect(dock.getByTestId("voice-transcript")).toBeVisible();
  return "dock";
}

async function say(page: Page, text: string): Promise<void> {
  const where = await showConversation(page);
  const input = page.getByTestId(where === "card" ? "voice-card" : "voice-dock").getByTestId("voice-input");
  await input.fill(text);
  await input.press("Enter");
}

async function turnCount(page: Page): Promise<number> {
  await showConversation(page);
  return agentTurns(page).count();
}

async function answerAfter(page: Page, countBefore: number): Promise<string> {
  // The assistant may open another page: the conversation is then in the dock, which starts closed.
  await expect
    .poll(
      async () => {
        await showConversation(page).catch(() => undefined);
        return agentTurns(page).count();
      },
      { timeout: 60_000 },
    )
    .toBeGreaterThan(countBefore);
  const listening = page.locator('[data-phase="listening"]').first();
  await expect(async () => {
    await expect(listening).toBeVisible({ timeout: 1000 });
    await page.waitForTimeout(2500);
    await expect(listening).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 120_000 });
  await showConversation(page);
  return (await agentTurns(page).allInnerTexts()).slice(countBefore).join(" ");
}

test.describe.configure({ retries: 0 });

test("gemini engine: greets, answers a clinic owner, shows the prices, and keeps its key on the server", async ({ page }) => {
  test.skip(!process.env.VOICE_GEMINI, "set VOICE_GEMINI=1 to make a call with the Gemini engine");
  test.setTimeout(360_000);
  const key = geminiKey();
  const leaks: string[] = [];
  const sockets: string[] = [];
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("response", async (response) => {
    const type = response.headers()["content-type"] ?? "";
    if (!key || !/json|javascript|html|text/.test(type)) return;
    const body = await response.text().catch(() => "");
    if (body.includes(key)) leaks.push(response.url());
  });
  page.on("websocket", (socket) => {
    sockets.push(socket.url());
    socket.on("framesent", (frame) => {
      if (key && typeof frame.payload === "string" && frame.payload.includes(key)) leaks.push("websocket frame");
    });
  });

  await page.goto(`${HEALTHCARE}?engine=gemini${process.env.VOICE_LANG ? `&lang=${process.env.VOICE_LANG}` : ""}`);
  const menu = page.getByTestId("voice-card").getByTestId("voice-select");
  await expect(menu.locator("option").first(), "the menu holds this engine's voices").toContainText("Sulafat");
  expect(await menu.locator("option").count()).toBeGreaterThan(10);
  await expect(async () => {
    await page.getByTestId("voice-start-typing").click({ timeout: 2000 }).catch(() => undefined);
    await expect(page.getByTestId("voice-card")).not.toHaveAttribute("data-phase", "idle", { timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await expect(agentTurns(page).first()).toContainText("EuroDigital", { timeout: 60_000 });
  await expect(page.locator('[data-testid="voice-status"][data-phase="listening"]')).toBeVisible({ timeout: 60_000 });
  const greeting = await agentTurns(page).first().innerText();
  console.log(`greeting: ${greeting}`);
  expect(greeting, "the call opens in English, as EuroJini").toMatch(/EuroJini/);
  expect(greeting, "no Hindi in the opening").not.toMatch(/[\u0900-\u097F]/);

  let before = await turnCount(page);
  await say(page, "Mera dental clinic hai. Aapka agent appointment kaise book karta hai?");
  const answer = await answerAfter(page, before);
  console.log(`answer: ${answer}`);
  expect(answer.length, "a real answer").toBeGreaterThan(40);
  expect(answer, "it does not read website notes aloud").not.toMatch(/\[(call|note|page)\]/);

  before = await turnCount(page);
  await say(page, "Pricing dikhaiye.");
  const prices = await answerAfter(page, before);
  console.log(`prices: ${prices}`);
  await expect(page.getByTestId("voice-dock-activity").or(page.getByTestId("voice-activity")).first()).toBeVisible({ timeout: 20_000 });
  expect(prices, "it reads the prices from the screen").toMatch(/\$|dollar|डॉलर|150|एक सौ पचास/i);

  before = await turnCount(page);
  await say(page, "Can you answer me in English: does it connect to my clinic software?");
  const english = await answerAfter(page, before);
  console.log(`english: ${english}`);
  const latin = (english.match(/[A-Za-z]/g) ?? []).length;
  const devanagari = (english.match(/[ऀ-ॿ]/g) ?? []).length;
  expect(latin, "an English question gets an English answer").toBeGreaterThan(devanagari * 2);

  before = await turnCount(page);
  await say(page, "Please speak in a British accent.");
  const british = await answerAfter(page, before);
  console.log(`british: ${british}`);
  before = await turnCount(page);
  await say(page, "What did I say my business was?");
  const remembered = await answerAfter(page, before);
  console.log(`remembered: ${remembered}`);
  expect(remembered, "the conversation survives the change of connection").toMatch(/dental|clinic/i);

  before = await turnCount(page);
  await say(page, "आता मराठीत बोला. हे कसं काम करतं?");
  const marathi = await answerAfter(page, before);
  console.log(`marathi: ${marathi}`);
  expect(marathi, "an answer in Marathi").toMatch(/आहे|आणि|तुम|करत/);

  await expect(page.locator('[data-phase="ended"]')).toHaveCount(0);
  await expect(page.getByTestId("voice-error")).toHaveCount(0);
  const where = await showConversation(page);
  await page.getByTestId(where === "card" ? "voice-stop" : "voice-dock-stop").first().click({ timeout: 10_000 });
  await expect.poll(() => page.evaluate(() => Boolean((window as unknown as { __voiceReport?: unknown }).__voiceReport)), { timeout: 15_000 }).toBe(true);
  const report = await page.evaluate(() => (window as unknown as { __voiceReport: Record<string, unknown> }).__voiceReport);
  console.log(`timings: ${JSON.stringify(report)}`);

  expect(report.engine).toBe("gemini");
  expect(Number(report.transitions), "moved to the British voice, and back for Marathi").toBeGreaterThanOrEqual(1);
  expect(report.transitions_failed).toBe(0);
  expect(report.playback_errors).toBe(0);
  expect(sockets.some((url) => url.includes("generativelanguage.googleapis.com") && url.includes("access_token=")), "the browser talks to Google with a short-lived token").toBe(true);
  expect(sockets.some((url) => url.includes("api.x.ai")), "no xAI connection in this mode").toBe(false);
  expect(leaks, "no response, frame or address contains the Gemini key").toEqual([]);
  expect(sockets.filter((url) => key && url.includes(key)), "the key is not in the socket address").toEqual([]);
  expect(pageErrors, "no errors on the page").toEqual([]);
});
