// Saves the instructions and greeting exactly as production sent them before the Hinglish voice work.
import { writeFileSync } from "node:fs";
import { buildSession } from "../src/voice/config/session.ts";
for (const voice of ["ara", "naksh"]) {
  const built = buildSession({ voiceId: voice, pagePath: "/services/industry-specific/real-estate" });
  writeFileSync(new URL(`./baseline/${voice}.json`, import.meta.url), JSON.stringify({ voice, greeting: built.greeting, instructions: built.session.instructions }, null, 1));
  console.log(voice, built.session.instructions.length, "chars;", built.greeting);
}
