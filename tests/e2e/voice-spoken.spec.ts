import { chromium, expect, test } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The spoken path: real audio goes in through the microphone, the way a visitor talks.
 * The caller's lines are made with text to speech and played into the browser as a fake
 * microphone. Needs XAI_API_KEY in .env.local (to make the audio), also when testing a live URL.
 */

const BASE_URL = process.env.VOICE_TEST_URL ?? "http://localhost:5199";
const RATE = 24000;
const OUT = join(process.cwd(), "test-results", "spoken-audio");

function apiKey(): string | null {
  if (process.env.XAI_API_KEY) return process.env.XAI_API_KEY.trim();
  const file = join(process.cwd(), ".env.local");
  if (!existsSync(file)) return null;
  return /^XAI_API_KEY=(.+)$/m.exec(readFileSync(file, "utf8"))?.[1]?.trim() ?? null;
}

function pcmOf(wav: Buffer): Buffer {
  const at = wav.indexOf("data", 12, "ascii");
  if (at < 0) throw new Error("Unexpected audio format");
  return wav.subarray(at + 8);
}

function wavOf(pcm: Buffer): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVEfmt ", 8, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

const silence = (seconds: number): Buffer => Buffer.alloc(Math.round(seconds * RATE) * 2);

async function speak(key: string, text: string, language: string): Promise<Buffer> {
  const response = await fetch("https://api.x.ai/v1/tts", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice_id: "leo", language, output_format: { codec: "wav", sample_rate: RATE } }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`Text to speech failed with HTTP ${response.status}`);
  return pcmOf(Buffer.from(await response.arrayBuffer()));
}

const cases = [
  { name: "Hinglish", language: "hi", line: "Mujhe pricing dikhao.", url: /\/services\/ai-agent-talk-time$/, target: "calling-plans" },
  { name: "English", language: "en", line: "Can you show me the frequently asked questions?", url: /\/services\/industry-specific\/real-estate$/, target: "faqs" },
];

// The site allows 5 call starts a minute per visitor. The quick tests would trip that, so each one is followed by a pause.
test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, 10_000));
});

for (const spoken of cases) {
  test(`spoken ${spoken.name}: "${spoken.line}" is heard, and the right section is shown`, async () => {
    const key = apiKey();
    test.skip(!key, "XAI_API_KEY is not set in .env.local");
    mkdirSync(OUT, { recursive: true });
    const file = join(OUT, `${spoken.name.toLowerCase()}.wav`);
    // 16 seconds for the ring and the greeting, the caller's line, then quiet while the assistant answers.
    writeFileSync(file, wavOf(Buffer.concat([silence(16), await speak(key!, spoken.line, spoken.language), silence(45)])));

    const browser = await chromium.launch({
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${file}%noloop`, "--autoplay-policy=no-user-gesture-required"],
    });
    try {
      const context = await browser.newContext({ baseURL: BASE_URL, permissions: ["microphone"], viewport: { width: 1366, height: 820 } });
      const page = await context.newPage();
      await page.goto("/services/industry-specific/real-estate");
      // On a slow connection the page can be visible a moment before its buttons work, so the click is retried.
      await expect(async () => {
        await page.getByTestId("voice-start").click({ timeout: 2000 }).catch(() => undefined);
        await expect(page.getByTestId("voice-card")).not.toHaveAttribute("data-phase", "idle", { timeout: 1500 });
      }).toPass({ timeout: 20_000 });

      await expect(page.getByTestId("voice-orb").first(), "the assistant greets out loud").toHaveAttribute("data-state", "speaking", { timeout: 12_000 });
      await expect(page.getByTestId("voice-turn-user").first(), "the visitor's words are heard").toBeVisible({ timeout: 45_000 });

      const target = page.locator(`[data-agent-id="${spoken.target}"]`);
      await expect(target).toHaveAttribute("data-agent-highlight", "on", { timeout: 60_000 });
      await expect(page).toHaveURL(spoken.url);
      await expect(target).toBeInViewport();
      await expect(page.locator('[data-phase="ended"]')).toHaveCount(0);
    } finally {
      await browser.close();
    }
  });
}
