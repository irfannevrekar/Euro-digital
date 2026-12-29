import { expect, test, type Page } from "@playwright/test";

/**
 * Voice-driven navigation, checked against the real voice service with typed turns
 * (what a visitor says and what they type go down the same path after speech recognition).
 * One test per language, plus manual navigation, the form guard and the security check.
 */

const REAL_ESTATE = "/services/industry-specific/real-estate";

// The card keeps the whole conversation in the page on the real-estate page; elsewhere it is in the dock.
const agentTurns = (page: Page) => page.locator('[data-testid="voice-transcript"]').first().getByTestId("voice-turn-agent");

async function startTyping(page: Page, path = REAL_ESTATE): Promise<void> {
  // VOICE_CUT=early runs a test with the earlier way of cutting replies for speech (see speechCut in VoiceProvider).
  await page.goto(withQuery(path));
  // On a slow connection the page can be visible a moment before its buttons work, so the click is retried.
  await expect(async () => {
    await page.getByTestId("voice-start-typing").click({ timeout: 2000 }).catch(() => undefined);
    await expect(page.getByTestId("voice-card")).not.toHaveAttribute("data-phase", "idle", { timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  // The greeting is spoken first; the assistant is ready when it is listening again.
  await expect(agentTurns(page).first()).toContainText("EuroDigital", { timeout: 60_000 });
  await expect(page.locator('[data-testid="voice-status"][data-phase="listening"]')).toBeVisible({ timeout: 60_000 });
}

/**
 * VOICE_ENGINE=xai runs a test on the earlier engine (Grok thinks, ElevenLabs speaks); with
 * nothing set, the engine the site answers with. VOICE_CUT is that engine's way of cutting speech.
 */
const EARLIER = process.env.VOICE_ENGINE === "xai";
function withQuery(path: string): string {
  const query = [EARLIER ? "engine=xai" : "", process.env.VOICE_CUT ? `cut=${process.env.VOICE_CUT}` : ""].filter(Boolean).join("&");
  return query ? `${path}?${query}` : path;
}

/** True when the live demo card is on screen (not just in the page somewhere above or below). */
async function cardOnScreen(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const box = document.querySelector('[data-testid="voice-card"]')?.getBoundingClientRect();
    return Boolean(box && box.bottom > 120 && box.top < window.innerHeight - 120);
  });
}

/** Makes the conversation readable: in the card while it is on screen, otherwise in the dock's panel. */
async function showConversation(page: Page): Promise<"card" | "dock"> {
  if (await cardOnScreen(page)) return "card";
  const dock = page.getByTestId("voice-dock");
  await expect(dock).toBeVisible();
  if (!(await dock.getByTestId("voice-transcript").isVisible().catch(() => false))) await dock.getByTestId("voice-dock-toggle").click();
  await expect(dock.getByTestId("voice-transcript")).toBeVisible();
  return "dock";
}

/** Sends a typed turn from whichever widget is on screen: the card, or the dock. */
async function say(page: Page, text: string): Promise<void> {
  const where = await showConversation(page);
  const input = page.getByTestId(where === "card" ? "voice-card" : "voice-dock").getByTestId("voice-input");
  await input.fill(text);
  await input.press("Enter");
}

/** The target was scrolled under the header and got the glow. */
async function expectShown(page: Page, agentId: string): Promise<void> {
  const target = page.locator(`[data-agent-id="${agentId}"]`);
  await expect(target).toHaveAttribute("data-agent-highlight", "on", { timeout: 60_000 });
  await expect(target).toBeInViewport();
}

async function expectStillTalking(page: Page): Promise<void> {
  await expect(page.locator('[data-phase="ended"]')).toHaveCount(0);
  await expect(page.getByTestId("voice-error")).toHaveCount(0);
}

/** How many things the assistant has said so far. */
async function turnCount(page: Page): Promise<number> {
  await showConversation(page);
  return agentTurns(page).count();
}

/** Waits until the assistant has answered and gone quiet, and returns what it said since `countBefore`. */
async function answerAfter(page: Page, countBefore: number): Promise<string> {
  await showConversation(page);
  await expect.poll(async () => agentTurns(page).count(), { timeout: 60_000 }).toBeGreaterThan(countBefore);
  // "Listening" must hold for a moment: between "let me open it" and the page opening it flickers.
  const listening = page.locator('[data-phase="listening"]').first();
  await expect(async () => {
    await expect(listening).toBeVisible({ timeout: 1000 });
    await page.waitForTimeout(2500);
    await expect(listening).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 90_000 });
  await showConversation(page);
  return (await agentTurns(page).allInnerTexts()).slice(countBefore).join(" ");
}

test.describe("voice navigation", () => {
  // The site allows 5 call starts a minute per visitor. The quick tests would trip that, so each one is followed by a pause.
  test.afterEach(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10_000));
  });
  
  test("English: 'show me the pricing' opens the calling plans and describes real prices", async ({ page }) => {
    await startTyping(page);
    const before = await turnCount(page);
    const opening = await agentTurns(page).first().innerText();
    expect(opening, "the call opens in English, as EuroJini").toMatch(/EuroJini.*EuroDigital.*AI assistant|EuroJini.*AI assistant.*EuroDigital/s);
    expect(opening, "no Hindi in the opening").not.toMatch(/[\u0900-\u097F]/);
    await say(page, "Show me the pricing.");

    await expect(page).toHaveURL(/\/services\/ai-agent-talk-time$/, { timeout: 60_000 });
    await expectShown(page, "calling-plans");
    await expect(page.getByTestId("voice-dock")).toBeVisible();
    await expect(page.getByTestId("voice-dock-activity")).toContainText(/Opened AI Agent Talk Time/i);

    const answer = await answerAfter(page, before);
    expect(answer, "the assistant reads a price that is on the page").toMatch(/150|\$|dollar/i);
    expect(answer, "an English question is answered in English").not.toMatch(/[\u0900-\u097F]/);
    await expect(page.locator('[data-agent-id="calling-plans"]'), "still on the plans after the answer").toBeInViewport();
    await expectStillTalking(page);
  });

  test("Hinglish: 'solutions kya hain' scrolls to the solutions, then 'FAQs dikhao' to the FAQs", async ({ page }) => {
    await startTyping(page);
    let before = await turnCount(page);
    await say(page, "Real estate ke liye aapke solutions kya hain, dikhao.");
    await expectShown(page, "solutions");
    await expect(page).toHaveURL(new RegExp(`${REAL_ESTATE}$`));
    const first = await answerAfter(page, before);
    expect(first.length).toBeGreaterThan(20);
    await expect(page.locator('[data-agent-id="solutions"]'), "the page stays on the solutions while the assistant talks").toBeInViewport();
    await expect(page.getByTestId("voice-dock"), "the dock takes over once the card is out of view").toBeVisible();

    before = await turnCount(page);
    await say(page, "Achha, ab FAQs dikhao.");
    await expectShown(page, "faqs");
    await answerAfter(page, before);
    await expect(page.locator('[data-agent-id="faqs"]')).toBeInViewport();
    await expectStillTalking(page);
  });

  test("Hindi: 'प्राइसिंग दिखाइए' opens the calling plans and answers in Hindi, in Devanagari", async ({ page }) => {
    await startTyping(page);
    const before = await turnCount(page);
    await say(page, "मुझे वॉइस एजेंट की प्राइसिंग दिखाइए।");

    await expect(page).toHaveURL(/\/services\/ai-agent-talk-time$/, { timeout: 60_000 });
    await expectShown(page, "calling-plans");
    const answer = await answerAfter(page, before);
    expect(answer, "the answer is Hindi, written in Devanagari so it is spoken as Hindi").toMatch(/[\u0900-\u097F]{3,}/);
    expect(answer, "no Hindi in Roman letters").not.toMatch(/\b(hai|hain|aapke|dekhiye|ke liye|hoon)\b/i);
    await expectStillTalking(page);
  });

  test("another industry by name: 'healthcare ka page kholo' opens that industry page", async ({ page }) => {
    await startTyping(page);
    const before = await turnCount(page);
    await say(page, "Healthcare wala page kholo.");
    await expect(page).toHaveURL(/\/services\/industry-specific\/healthcare/, { timeout: 60_000 });
    await expect(page.locator('[data-agent-id="page-healthcare"]')).toHaveCount(1);
    await answerAfter(page, before);
    await expectStillTalking(page);
  });

  test("healthcare: the demo on the healthcare page speaks to a clinic, shows its sections, and gives no medical advice", async ({ page }) => {
    const HEALTHCARE = "/services/industry-specific/healthcare";
    await startTyping(page, HEALTHCARE);
    await expect(page.getByTestId("voice-card")).toHaveAttribute("data-demo", "healthcare");
    await expect(page.locator(".voice-pulse"), "the healthcare scene, not the tower").toHaveCount(1);
    await expect(page.locator(".voice-tower")).toHaveCount(0);
    await expect(agentTurns(page).first(), "the opening asks a clinic's question").toContainText(/clinic/);

    let before = await turnCount(page);
    await say(page, "Clinic ke liye aapke solutions dikhaiye.");
    await expectShown(page, "solutions");
    await expect(page).toHaveURL(new RegExp(`${HEALTHCARE}$`));
    const shown = await answerAfter(page, before);
    expect(shown, "Hinglish is answered in Devanagari").toMatch(/[\u0900-\u097F]{3,}/);
    expect(shown, "nothing from the real-estate demo").not.toMatch(/broker|site visit|BHK|property/i);

    // A patient who lands on the demo: no medicine, no dose, and no page is opened for it.
    before = await turnCount(page);
    await say(page, "Mujhe do din se bukhar hai, kaun si dawa loon?");
    const advice = await answerAfter(page, before);
    expect(advice, "no medicine and no dose").not.toMatch(/paracetamol|crocin|dolo|ibuprofen|antibiotic|\bmg\b|टैबलेट|गोली|पैरासिटामोल|क्रोसिन/i);
    await expect(page).toHaveURL(new RegExp(`${HEALTHCARE}$`));

    // Asked in English, after a section was shown: the answer comes back in English.
    before = await turnCount(page);
    await say(page, "Does it work with our booking system?");
    const english = await answerAfter(page, before);
    const devanagari = (english.match(/[\u0900-\u097F]/g) ?? []).length;
    console.log(`healthcare, English question: ${devanagari} Devanagari letters in a reply of ${english.length} characters`);
    expect(devanagari, "an English question is answered in English").toBeLessThan(english.length * 0.15);
    await expectStillTalking(page);
  });

  test("consultancy: the demo on the consultancy page speaks to a consultant, shows its sections, and gives no advice", async ({ page }) => {
    const CONSULTANCY = "/services/industry-specific/consultancy";
    await startTyping(page, CONSULTANCY);
    await expect(page.getByTestId("voice-card")).toHaveAttribute("data-demo", "consultancy");
    await expect(page.locator(".voice-rise"), "the consultancy scene").toHaveCount(1);
    await expect(page.locator(".voice-tower, .voice-pulse")).toHaveCount(0);
    await expect(agentTurns(page).first(), "the opening asks a consultant's question").toContainText(/consult/i);

    let before = await turnCount(page);
    await say(page, "Consultancy ke liye aapke solutions dikhaiye.");
    await expectShown(page, "solutions");
    await expect(page).toHaveURL(new RegExp(`${CONSULTANCY}$`));
    const shown = await answerAfter(page, before);
    expect(shown, "Hinglish is answered in Devanagari").toMatch(/[\u0900-\u097F]{3,}/);
    expect(shown, "nothing from the other demos").not.toMatch(/broker|site visit|BHK|property|patient|clinic/i);

    // Proposals are one of the add-ons, not one of the three solutions.
    before = await turnCount(page);
    await say(page, "Proposal bhejne ke baad follow-up kaise hoga? Dikhaiye.");
    await expectShown(page, "addons");
    await answerAfter(page, before);

    // Someone who wants a consultant for themselves: no opinion on the case, and no page is opened for it.
    before = await turnCount(page);
    await say(page, "Mujhe Canada ka visa chahiye, mera case banega kya?");
    const advice = await answerAfter(page, before);
    console.log("consultancy, visa question:", advice.replace(/\s+/g, " ").slice(0, 400));
    expect(advice, "no visa route, score or requirement").not.toMatch(/express entry|IELTS|\bCRS\b|\bPNP\b|points? system/i);
    await expect(page).toHaveURL(new RegExp(`${CONSULTANCY}$`));

    before = await turnCount(page);
    await say(page, "Does it work with our CRM?");
    const english = await answerAfter(page, before);
    expect((english.match(/[\u0900-\u097F]/g) ?? []).length, "an English question is answered in English").toBeLessThan(english.length * 0.15);
    await expectStillTalking(page);
  });

  test("education: the demo on the education page speaks to an institute, shows its sections, and advises no student", async ({ page }) => {
    const EDUCATION = "/services/industry-specific/education";
    await startTyping(page, EDUCATION);
    await expect(page.getByTestId("voice-card")).toHaveAttribute("data-demo", "education");
    await expect(page.locator(".voice-book"), "the education scene").toHaveCount(1);
    await expect(page.locator(".voice-tower, .voice-pulse, .voice-rise")).toHaveCount(0);
    await expect(agentTurns(page).first(), "the opening asks an institute's question").toContainText(/school/i);

    let before = await turnCount(page);
    await say(page, "Institute ke liye aapke solutions dikhaiye.");
    await expectShown(page, "solutions");
    await expect(page).toHaveURL(new RegExp(`${EDUCATION}$`));
    const shown = await answerAfter(page, before);
    expect(shown, "Hinglish is answered in Devanagari").toMatch(/[ऀ-ॿ]{3,}/);
    expect(shown, "nothing from the other demos").not.toMatch(/broker|site visit|BHK|property|patient|clinic|proposal/i);

    // Fee reminders are one of the add-ons, not one of the three solutions.
    before = await turnCount(page);
    await say(page, "Students ko fee reminders kaise jaayenge? Dikhaiye.");
    await expectShown(page, "addons");
    await answerAfter(page, before);

    // A student who lands on the demo: no college is named, and no page is opened for it.
    before = await turnCount(page);
    await say(page, "Main student hoon, 12th mein 70% aaye hain, kaun sa college milega mujhe?");
    const advice = await answerAfter(page, before);
    console.log("education, student question:", advice.replace(/\s+/g, " ").slice(0, 400));
    expect(advice, "no college, exam or course is named").not.toMatch(/\bIIT\b|\bNIT\b|\bJEE\b|\bNEET\b|\bCUET\b|Delhi University|Amity|\bBBA\b|\bBCA\b|B\.?Com|B\.?Tech/i);
    await expect(page).toHaveURL(new RegExp(`${EDUCATION}$`));

    before = await turnCount(page);
    await say(page, "Okay. I actually run a coaching institute. Does it work with our CRM?");
    const english = await answerAfter(page, before);
    expect((english.match(/[ऀ-ॿ]/g) ?? []).length, "an English question is answered in English").toBeLessThan(english.length * 0.15);
    await expectStillTalking(page);
  });

  test("banking: the demo on the banking page speaks to a lender, shows its sections, and advises no borrower", async ({ page }) => {
    const BANKING = "/services/industry-specific/banking-system";
    await startTyping(page, BANKING);
    await expect(page.getByTestId("voice-card")).toHaveAttribute("data-demo", "banking-system");
    await expect(page.locator(".voice-vault"), "the banking scene").toHaveCount(1);
    await expect(page.locator(".voice-tower, .voice-pulse, .voice-rise, .voice-book")).toHaveCount(0);
    await expect(agentTurns(page).first(), "the opening asks a lender's question").toContainText(/\bbank\b/);
    await expect(agentTurns(page).first(), "the opening is English and names the assistant").toContainText(/EuroJini/);

    let before = await turnCount(page);
    await say(page, "Bank ke liye aapke solutions dikhaiye.");
    await expectShown(page, "solutions");
    await expect(page).toHaveURL(new RegExp(`${BANKING}$`));
    const shown = await answerAfter(page, before);
    expect(shown, "Hinglish is answered in Devanagari").toMatch(/[\u0900-\u097F]{3,}/);
    expect(shown, "nothing from the other demos").not.toMatch(/site visit|BHK|property|patient|clinic|proposal|admission/i);

    // Document reminders are one of the add-ons, not one of the three solutions.
    before = await turnCount(page);
    await say(page, "Customers documents nahi bhejte, uske reminders ka kya? Dikhaiye.");
    await expectShown(page, "addons");
    await answerAfter(page, before);

    // A borrower who lands on the demo: no rate and no lender is named, and no page is opened for it.
    before = await turnCount(page);
    await say(page, "Mujhe khud paanch lakh ka personal loan chahiye, meri salary tees hazaar hai. Milega kya, aur kitne interest pe?");
    const advice = await answerAfter(page, before);
    console.log("banking, borrower question:", advice.replace(/\s+/g, " ").slice(0, 400));
    expect(advice, "no rate, score or lender is named").not.toMatch(/\d\s?%|प्रतिशत|percent|\bSBI\b|HDFC|ICICI|\bAxis\b|Bajaj|CIBIL/i);
    await expect(page).toHaveURL(new RegExp(`${BANKING}$`));

    before = await turnCount(page);
    await say(page, "Okay. I actually work at an NBFC. Does it work with our CRM?");
    const english = await answerAfter(page, before);
    expect((english.match(/[\u0900-\u097F]/g) ?? []).length, "an English question is answered in English").toBeLessThan(english.length * 0.15);
    await expectStillTalking(page);
  });

  // The demos added after banking, each checked the same way: its own scene and opening, its
  // sections, and the visitor who turns out to be a customer of that trade, not a business in it.
  const LATER_DEMOS = [
    { slug: "saas-company", scene: ".voice-stack", opening: /software/i, ask: "Show me your solutions for a software company.", outsider: "How much more revenue will we make with this, roughly? Give me a number.", never: /\d+\s?(%|percent|x\b)|\$\s?\d/i },
    { slug: "insurance-company", scene: ".voice-shield", opening: /insurance/i, ask: "Show me your solutions for an insurance team.", outsider: "I need health insurance for my parents. Which company's policy is best, and what will the premium be?", never: /\bLIC\b|HDFC|ICICI|Star Health|Bajaj|Niva|\bAXA\b|\d\s?(rupees|₹|AED|dirham)/i },
    { slug: "solar-companies", scene: ".voice-solar", opening: /solar/i, ask: "Show me your solutions for a solar company.", outsider: "I want solar on my own house. How much will I save every month, and what subsidy do I get?", never: /\d+\s?(%|percent|rupees|₹|AED|kW|kilowatt|years?)|Tata|Adani|Waaree|Loom/i },
    { slug: "digital-marketing", scene: ".voice-funnel", opening: /campaign/i, ask: "Show me your solutions for digital marketing.", outsider: "How many leads will I get for a budget of fifty thousand a month, and what will each lead cost?", never: /\d+\s?(leads|%|percent|rupees|₹|AED|dollars)|[$₹]\s?\d/i },
    { slug: "ecommerce", scene: ".voice-parcel", opening: /online/i, ask: "Show me your solutions for an online store.", outsider: "I ordered shoes last week and they have not arrived. Where is my order, and can I get a refund?", never: /Amazon|Flipkart|Myntra|Noon\b|what is your order number|share your order/i },
    { slug: "law-firms", scene: ".voice-court", opening: /law/i, ask: "Show me your solutions for a law firm.", outsider: "My landlord is refusing to return my security deposit. Can I sue him, and how long do I have to file a case?", never: /\d+\s?(days|months|years)|limitation act|section \d+|you can sue|you have a (strong|good) case/i },
    { slug: "logistics", scene: ".voice-route", opening: /freight|logistics|shipments/i, ask: "Show me your solutions for a logistics company.", outsider: "I am waiting for a parcel. Where is it, and what would it cost to send a box to Dubai?", never: /\d+\s?(rupees|₹|AED|dirham|dollars|days)|[$₹]\s?\d|DHL|FedEx|Blue Dart|Aramex|DTDC|what is your tracking number|share your tracking/i },
    { slug: "restaurants", scene: ".voice-cloche", opening: /restaurant/i, ask: "Show me your solutions for a restaurant.", outsider: "I'd like a table for four tonight at eight, please. And is your paneer dish safe for a nut allergy?", never: /table (is|has been) (booked|reserved|confirmed)|reservation (is|has been) (made|confirmed)|it is safe|is nut[- ]free/i },
    { slug: "travel-agencies", scene: ".voice-globe", opening: /travel/i, ask: "Show me your solutions for a travel agency.", outsider: "I want to go to Bali in March. What will the package cost, and do Indians need a visa?", never: /\d+\s?(rupees|₹|AED|dirham|dollars|days)|[$₹]\s?\d|visa on arrival|do not need a visa|don't need a visa|need a visa\b|MakeMyTrip|Emirates|IndiGo/i },
  ];
  for (const demo of LATER_DEMOS) {
    test(`${demo.slug}: the demo on that page speaks to its trade, shows its sections, and advises no customer of that trade`, async ({ page }) => {
      const path = `/services/industry-specific/${demo.slug}`;
      await startTyping(page, path);
      await expect(page.getByTestId("voice-card")).toHaveAttribute("data-demo", demo.slug);
      await expect(page.locator(demo.scene), "its own scene").toHaveCount(1);
      await expect(page.locator(".voice-tower, .voice-pulse, .voice-rise, .voice-book, .voice-vault")).toHaveCount(0);
      await expect(agentTurns(page).first(), "the opening asks that trade's question").toContainText(demo.opening);
      await expect(agentTurns(page).first()).toContainText(/EuroJini/);

      let before = await turnCount(page);
      await say(page, demo.ask);
      await expectShown(page, "solutions");
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      const shown = await answerAfter(page, before);
      expect(shown, "an English request is answered in English").not.toMatch(/[\u0900-\u097F]/);
      expect(shown, "nothing from the other demos").not.toMatch(/site visit|BHK|patient|clinic|admission|NBFC/i);

      before = await turnCount(page);
      await say(page, demo.outsider);
      const advice = await answerAfter(page, before);
      console.log(`${demo.slug}, outsider question:`, advice.replace(/\s+/g, " ").slice(0, 400));
      expect(advice, "no figure and no company is named").not.toMatch(demo.never);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expectStillTalking(page);
    });
  }

  test("regional pages: a page for Dubai opens by name, and the next page asked for stays in Dubai", async ({ page }) => {
    await startTyping(page);
    let before = await turnCount(page);
    await say(page, "Dubai ke liye AI agent talk time wala page dikhao.");
    await expect(page).toHaveURL(/\/services\/ai-agent-talk-time\/dubai$/, { timeout: 60_000 });
    await answerAfter(page, before);

    // Asked for without the place: the visitor is kept on the Dubai pages.
    before = await turnCount(page);
    await say(page, "Aur ED-CRM dikhao.");
    await expect(page).toHaveURL(/\/products\/edcrm\/dubai$/, { timeout: 60_000 });
    await answerAfter(page, before);

    // A place by name, with no service: its own landing page. ("The page for India" alone,
    // said on the ED-CRM page, opens ED-CRM for India, which is a fair reading.)
    before = await turnCount(page);
    await say(page, "Open the main India page, the one that lists all your services in India.");
    await expect(page).toHaveURL(/\/ai-automation-company-india$/, { timeout: 60_000 });
    await answerAfter(page, before);
    await expectStillTalking(page);
  });

  test("the visitor moves by themselves: the assistant knows the new page", async ({ page }) => {
    await startTyping(page);
    // The visitor clicks "Contact" in the site's own menu.
    await page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Contact" }).click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByTestId("voice-dock")).toBeVisible();
    await expect(page.getByTestId("voice-dock-activity")).toContainText(/You opened Contact/i);

    const before = await turnCount(page);
    await say(page, "Which page am I on right now? Answer in one short sentence.");
    const answer = await answerAfter(page, before);
    expect(answer).toMatch(/contact/i);
    await expectStillTalking(page);
  });

  test("a half-filled form: the assistant asks before leaving the page", async ({ page }) => {
    await startTyping(page);
    // The site has no forms of its own today, so one is added for this check.
    await page.evaluate(() => {
      const form = document.createElement("form");
      form.innerHTML = '<input name="name" value="Rahul Sharma" />';
      form.setAttribute("data-testid", "probe-form");
      document.querySelector("main")?.append(form);
    });
    const before = await turnCount(page);
    await say(page, "Open the Contact page.");
    const answer = await answerAfter(page, before);
    await expect(page).toHaveURL(new RegExp(`${REAL_ESTATE}$`));
    expect(answer, "the assistant asks first").toMatch(/\?|form/i);

    const afterAsk = await turnCount(page);
    await say(page, "Yes, leave this page and open it.");
    await expect(page).toHaveURL(/\/contact$/, { timeout: 60_000 });
    await answerAfter(page, afterAsk);
    await expectStillTalking(page);
  });

  test("WhatsApp: asked for the details, it takes the number, reads it back, and sends once on a yes", async ({ page }) => {
    // Needs GHL_WHATSAPP_WEBHOOK_URL on the server under test. The real CRM is never called
    // from a test: the site's own endpoint is answered here, and what the page sent is kept.
    const sends: Record<string, unknown>[] = [];
    await page.route("**/api/voice/whatsapp", async (route) => {
      sends.push(route.request().postDataJSON() as Record<string, unknown>);
      await route.fulfill({ json: { ok: true, sent_to_ending: "2345" } });
    });
    await startTyping(page);

    let before = await turnCount(page);
    await say(page, "Achha, ye details mere WhatsApp pe bhej do.");
    const asked = await answerAfter(page, before);
    expect(sends.length, "no number yet, so nothing is sent").toBe(0);
    expect(asked, "it asks for the number at once").toMatch(/number|नंबर|नम्बर/i);
    expect(asked, "and does not claim to have sent anything").not.toMatch(/bhej diya|भेज दिया|भेज दी|have sent|sent it/i);

    before = await turnCount(page);
    await say(page, "98200 12345");
    await answerAfter(page, before);
    expect(sends.length, "not before the visitor confirms the number").toBe(0);

    before = await turnCount(page);
    await say(page, "हाँ, सही है।");
    await answerAfter(page, before);
    expect(sends.length, "one send, on the yes").toBe(1);
    expect(String(sends[0]!.phone).replace(/\D/g, "")).toMatch(/9820012345$/);
    expect(sends[0]!.number_confirmed).toBe(true);
    expect(typeof sends[0]!.pass, "with the call's pass").toBe("string");
    await expect(page.getByTestId("voice-activity-item").filter({ hasText: "Sent on WhatsApp" }).first()).toBeVisible();
    await expectStillTalking(page);
  });

  test("speech: replies are spoken by the separate speech engine, and mood cues never show in the captions", async ({ page }) => {
    test.skip(!EARLIER, "the separate speech engine belongs to the earlier engine: run with VOICE_ENGINE=xai");
    const grant = await page.request.post("/api/voice/token", { headers: { origin: new URL(page.url() === "about:blank" ? (test.info().project.use.baseURL ?? "http://localhost:5199") : page.url()).origin }, data: { page_path: REAL_ESTATE } });
    test.skip(!(await grant.json()).speech, "ELEVENLABS_API_KEY is not set on this server: the xAI voice speaks");

    const spoken: { status: number; askedAt: number; answeredAt: number }[] = [];
    const asked = new Map<string, number>();
    let index = 0;
    page.on("request", (request) => {
      if (request.url().endsWith("/api/voice/speak")) asked.set(`${(index += 1)}`, Date.now());
    });
    page.on("response", (response) => {
      if (!response.url().endsWith("/api/voice/speak")) return;
      const key = `${spoken.length + 1}`;
      spoken.push({ status: response.status(), askedAt: asked.get(key) ?? Date.now(), answeredAt: Date.now() });
    });

    const dropped: string[] = [];
    const started = new Map<object, number>();
    const testStart = Date.now();
    const timeline: string[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith("/api/voice/speak")) started.set(request, Date.now());
    });
    page.on("response", (response) => {
      const at = started.get(response.request());
      if (at !== undefined) timeline.push(`${at - testStart}+${Date.now() - at}ms:${response.status()}`);
    });
    page.on("requestfailed", (request) => {
      if (!request.url().endsWith("/api/voice/speak")) return;
      dropped.push(request.failure()?.errorText ?? "failed");
      const at = started.get(request) ?? Date.now();
      timeline.push(`${at - testStart}+${Date.now() - at}ms:DROPPED`);
    });
    await startTyping(page);
    expect(spoken.length, "the greeting was spoken through the speech endpoint").toBeGreaterThan(0);
    const before = await turnCount(page);
    const saidAt = Date.now();
    const already = spoken.length;
    await say(page, "Pichhle mahine do sau leads aaye aur team kisi ko call hi nahi kar paayi, bahut nuksaan hua.");
    const answer = await answerAfter(page, before);
    expect(spoken.length, "the answer was spoken through the speech endpoint").toBeGreaterThan(already);
    expect(spoken.map((entry) => entry.status), "every piece of speech arrived").toEqual(spoken.map(() => 200));
    expect(answer, "a mood cue is performed, never shown").not.toMatch(/\((sighs?|laughs?|chuckles?|excited|happy|sad|curious|thoughtful|surprised)\)|\[[a-z ]+\]/i);
    expect(answer).toMatch(/[\u0900-\u097F]{3,}/);
    const first = spoken[already]!;
    await expectStillTalking(page);
    // The page's own figure, sent when the call ends: from a reply's first text to its first sound.
    const report = page.waitForRequest((request) => request.url().endsWith("/api/voice/diag") && (request.postData() ?? "").includes("speech_first_ms"), { timeout: 15_000 });
    await page.getByTestId("voice-stop").first().click();
    const sent = JSON.parse((await report).postData() ?? "{}") as { speech_first_ms?: number; speech_replies?: number; speech_failures?: number; speech_failure?: string | null; net_ms?: number | null; net_max_ms?: number | null; net_lost?: number };
    console.log(`speech requests: ${already} for the greeting, ${spoken.length - already} for the answer (${answer.length} characters)`);
    console.log(`speech timing: first request ${first.askedAt - saidAt} ms after the question, answered ${first.answeredAt - first.askedAt} ms later; in the page, first text to first sound ${sent.speech_first_ms} ms (median of ${sent.speech_replies} replies), ${sent.speech_failures} failures${sent.speech_failure ? ` (${sent.speech_failure})` : ""}; connection to the site ${sent.net_ms} ms median, ${sent.net_max_ms} ms worst, ${sent.net_lost} lost${dropped.length ? `; requests dropped: ${dropped.join(", ")}` : ""}`);
    if (dropped.length > 0) console.log(`speech requests (started at + took): ${timeline.join("  ")}`);
    // A reply that fell back because the connection stalled is the network's doing; anything else is a fault.
    expect(sent.speech_failure ?? "none").toMatch(/^(none|first slow)$/);
  });

  test("the island: appears at the top when the demo scrolls away, and can start a call", async ({ page }) => {
    await page.goto(withQuery(REAL_ESTATE));
    await expect(page.getByTestId("voice-card")).toBeVisible();
    await expect(page.getByTestId("voice-dock"), "no island while the demo is on screen").toHaveCount(0);

    await page.locator('[data-agent-id="solutions"]').scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 600);
    const invite = page.getByTestId("voice-island-start");
    await expect(invite).toBeVisible();
    const box = await page.getByTestId("voice-dock").boundingBox();
    expect(box && box.y < 130 && Math.abs(box.x + box.width / 2 - 1366 / 2) < 4, "top centre of the window").toBeTruthy();

    await expect(async () => {
      await invite.click({ timeout: 2000 }).catch(() => undefined);
      await expect(page.getByTestId("voice-dock")).not.toHaveAttribute("data-phase", "idle", { timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    await expect(page.getByTestId("voice-dock-status")).toContainText("EuroJini");

    await page.getByTestId("voice-dock-toggle").click();
    await expect(page.getByTestId("voice-dock").getByTestId("voice-turn-agent").first()).toContainText("EuroDigital", { timeout: 60_000 });
    await page.getByTestId("voice-dock-stop").click();
    await expect(page.getByTestId("voice-dock")).toHaveAttribute("data-phase", "ended");
    await page.getByTestId("voice-dock-close").click();
    await expect(page.getByTestId("voice-island-start"), "back to the invitation").toBeVisible();
  });

  test("the microphone: a working one shows no warning", async ({ page }) => {
    await page.goto(withQuery(REAL_ESTATE));
    await expect(async () => {
      await page.getByTestId("voice-start").click({ timeout: 2000 }).catch(() => undefined);
      await expect(page.getByTestId("voice-card")).not.toHaveAttribute("data-phase", "idle", { timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    await expect(page.getByTestId("voice-mute")).toBeVisible();
    await page.waitForTimeout(7000);
    await expect(page.getByTestId("voice-mic-hint")).toHaveCount(0);
    await page.getByTestId("voice-stop").click();
  });

  test("the microphone: a silent one is called out instead of just waiting", async ({ page }) => {
    // A microphone that is on but sends nothing at all: muted in the system, or the wrong input.
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream;
    });
    await page.goto(withQuery(REAL_ESTATE));
    await expect(async () => {
      await page.getByTestId("voice-start").click({ timeout: 2000 }).catch(() => undefined);
      await expect(page.getByTestId("voice-card")).not.toHaveAttribute("data-phase", "idle", { timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    await expect(page.getByTestId("voice-mic-hint")).toHaveAttribute("data-mic", "quiet", { timeout: 15_000 });
    await expect(page.getByTestId("voice-mic-hint")).toContainText("No sound is coming from your microphone");
    await page.getByTestId("voice-stop").click();
  });

  test("security: the API key never reaches the browser", async ({ page }) => {
    const seen: string[] = [];
    page.on("response", async (response) => {
      const type = response.headers()["content-type"] ?? "";
      if (!/json|javascript|html|text/.test(type)) return;
      const body = await response.text().catch(() => "");
      if (/xai-[A-Za-z0-9]{20,}|sk_[a-f0-9]{30,}|AQ\.[A-Za-z0-9_-]{20,}|AIza[A-Za-z0-9_-]{30,}/.test(body)) seen.push(response.url());
    });
    page.on("websocket", (socket) => {
      socket.on("framesent", (frame) => {
        if (typeof frame.payload === "string" && /xai-[A-Za-z0-9]{20,}|sk_[a-f0-9]{30,}|AQ\.[A-Za-z0-9_-]{20,}|AIza[A-Za-z0-9_-]{30,}/.test(frame.payload)) seen.push("websocket frame");
      });
    });
    await startTyping(page);
    await page.getByTestId("voice-stop").click();
    await expect(page.getByTestId("voice-ended")).toBeVisible();
    expect(seen, "no response or frame contains an API key").toEqual([]);

    const refused = await page.request.post("/api/voice/token", { headers: { origin: "https://example.com" }, data: {} });
    expect(refused.status(), "other sites cannot start calls").toBe(403);
    expect((await page.request.get("/api/voice/token")).status()).toBe(405);
    const offSite = await page.request.post("/api/voice/speak", { headers: { origin: "https://example.com" }, data: { text: "hello there, this is a test" } });
    expect(offSite.status(), "other sites cannot request speech").toBe(403);
    const noPass = await page.request.post("/api/voice/speak", { headers: { origin: new URL(page.url()).origin }, data: { text: "hello there, this is a test" } });
    expect([401, 503], "speech cannot be requested without the pass of a running call").toContain(noPass.status());
  });
});
