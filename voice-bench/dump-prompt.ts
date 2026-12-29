// Prints the instructions production sends, for analysis scripts.
import { buildSession } from "../src/voice/config/session.ts";
const built = buildSession({ voiceId: process.argv[2] ?? "ara", pagePath: "/services/industry-specific/real-estate" });
process.stdout.write(JSON.stringify({ greeting: built.greeting, instructions: built.session.instructions }));
