"""
Collects the benchmark's numbers into voice-bench/results.md (tables), and builds the
listening page: voice-bench/listen.html with small copies of the key recordings in
voice-bench/samples/. Standard library only.

  python3 voice-bench/summarise.py
"""
import collections, html, json, os, statistics, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
SAMPLES = os.path.join(HERE, "samples")


def load(*parts):
    path = os.path.join(OUT, *parts)
    return json.load(open(path)) if os.path.exists(path) else {}


def mean(values):
    return statistics.mean(values) if values else float("nan")


lines = []
say = lines.append

# ---- 1. opening line and the reply after it ------------------------------------------------
first = load("first-line", "scores.json")
say("## Opening line, old spelling against new (Ara, 5 calls each)\n")
say("| Setup | Opening line: Indian score | Indian is the first guess | Reply after it: Indian score |")
say("|---|---|---|---|")
names = {"A": "A: old instructions, Roman opening", "C-roman": "C-roman: new instructions, Roman opening", "C": "C: new instructions, Devanagari opening"}
for kind in ["A", "C-roman", "C"]:
    greet = [v for k, v in first.items() if k.startswith(kind + "/") and "0-greeting" in k]
    reply = [v for k, v in first.items() if k.startswith(kind + "/") and "1-understanding" in k]
    say(f"| {names[kind]} | {mean([g['indian'] for g in greet]):+.2f} | {sum(g['indian_rank'] == 1 for g in greet)} of {len(greet)} | {mean([r['indian'] for r in reply]):+.2f} ({sum(r['indian_rank'] == 1 for r in reply)} of {len(reply)} Indian) |")

# ---- 2. full conversations -------------------------------------------------------------------
conv = load("conversation", "scores.json")
groups = collections.defaultdict(lambda: collections.defaultdict(list))
latency = collections.defaultdict(list)
lengths = collections.defaultdict(list)
for key, value in conv.items():
    kind, run_id, turn = key.split("/")
    voice = run_id.split("-")[0]
    groups[(kind, voice)][turn[:-4]].append(value)
for kind in sorted(os.listdir(os.path.join(OUT, "conversation"))) if os.path.isdir(os.path.join(OUT, "conversation")) else []:
    folder = os.path.join(OUT, "conversation", kind)
    if not os.path.isdir(folder):
        continue
    for run_id in sorted(os.listdir(folder)):
        result = load("conversation", kind, run_id, "result.json")
        for turn in result.get("turns", []):
            if turn["kind"] == "visitor" and turn.get("firstAudioMs") is not None:
                latency[(kind, run_id.split("-")[0])].append(turn["firstAudioMs"])
            if turn["kind"] == "visitor":
                lengths[(kind, run_id.split("-")[0])].append(turn["seconds"])
say("\n## The same six-turn call under each setup\n")
say("Indian score per turn (mean over the calls recorded). Turn 4 is the visitor's English question, answered in English.\n")
turns = ["0-greeting", "1-understanding", "2-empathy", "3-explaining", "4-english", "5-reassurance"]
say("| Setup | Voice | Calls | Opening | Understanding | Empathy | Explaining | English reply | Reassurance | Hinglish turns Indian | Reply starts after | Reply length |")
say("|---|---|---|---|---|---|---|---|---|---|---|---|")
for (kind, voice), by_turn in sorted(groups.items()):
    calls = max(len(v) for v in by_turn.values())
    cells = [f"{mean([x['indian'] for x in by_turn[t]]):+.2f}" if by_turn.get(t) else "" for t in turns]
    hinglish = [x for t in turns if t != "4-english" for x in by_turn.get(t, [])]
    say(f"| {kind} | {voice} | {calls} | " + " | ".join(cells) + f" | {sum(x['indian_rank'] == 1 for x in hinglish)} of {len(hinglish)} | {mean(latency[(kind, voice)]) / 1000:.2f} s | {mean(lengths[(kind, voice)]):.1f} s |")

# ---- 3. every voice, three spellings ----------------------------------------------------------
fixed = load("fixed", "scores.json")
gender = {v["id"]: v.get("gender", "") for v in load("voices.json") or []}
rows = collections.defaultdict(dict)
for key, value in fixed.items():
    voice, line = key.split("/")
    rows[voice][line[:-4]] = value
cols = ["roman", "mixed", "deva", "heavy_mixed", "heavy_deva", "english", "english_deva"]
heads = ["Hinglish, Roman", "Hinglish, mixed script", "Hinglish, all Devanagari", "English-heavy, mixed", "English-heavy, all Devanagari", "English", "English spelt in Devanagari"]
say("\n## All 28 xAI voices, the same sentences in each spelling\n")
say("Indian score, and the classifier's first guess where it is not Indian. Sorted by the two mixed-script columns.\n")
say("| Voice | | " + " | ".join(heads) + " |")
say("|---|---|" + "---|" * len(cols))
order = sorted(rows, key=lambda v: -sum(rows[v].get(c, {}).get("indian", -1) for c in ["mixed", "heavy_mixed"]))
for voice in order:
    cells = []
    for c in cols:
        x = rows[voice].get(c)
        cells.append("" if not x else f"{x['indian']:+.2f}" + ("" if x["indian_rank"] == 1 else f" ({x['top']})"))
    say(f"| {voice} | {gender.get(voice, '')[:1]} | " + " | ".join(cells) + " |")
say("| **Indian first guess** | | " + " | ".join(f"{sum(rows[v][c]['indian_rank'] == 1 for v in rows if c in rows[v])} of {sum(c in rows[v] for v in rows)}" for c in cols) + " |")

# ---- 4. English-heavy lines and English replies ------------------------------------------------
heavy = load("english-heavy", "scores.json")
table = collections.defaultdict(lambda: collections.defaultdict(list))
for key, value in heavy.items():
    voice, line = key.split("/")
    table[voice.split("-")[0]][line[:-4]].append(value)
cols = ["heavy_roman", "heavy_mixed", "heavy_hindi_first", "english_plain", "english_hindi_start", "english_indian_wording"]
heads = ["1. English-heavy, Roman", "2. Same, mixed script (straight after 1)", "3. Same, opened with a Hindi word", "4. English", "5. English after \"जी हाँ,\"", "6. English in Indian wording"]
say("\n## English-heavy Hinglish and English, six lines in this order in one call (3 calls per voice)\n")
say("| Voice | " + " | ".join(heads) + " |")
say("|---|" + "---|" * len(cols))
for voice in sorted(table):
    say(f"| {voice} | " + " | ".join(f"{mean([x['indian'] for x in table[voice][c]]):+.2f}, {sum(x['indian_rank'] == 1 for x in table[voice][c])} of {len(table[voice][c])} Indian" for c in cols) + " |")

order_scores = load("order", "scores.json")
table = collections.defaultdict(list)
for key, value in order_scores.items():
    session, voice, line = key.split("/")
    table[(voice.split("-")[0], session, line[:-4])].append(value)
say("\n## Does the line before decide the accent? (4 calls each)\n")
say("| Voice | Call | Line | Indian score | Indian first guess |")
say("|---|---|---|---|---|")
label = {"s1": "mixed-script English-heavy line as the very first line", "s2": "Hindi-first line as the very first line", "s3": "Devanagari greeting, then the English-heavy line", "s4": "Devanagari greeting, then the Hindi-first line"}
for (voice, session, line), values in sorted(table.items()):
    if line == "greeting":
        continue
    say(f"| {voice} | {label[session]} | {line} | {mean([v['indian'] for v in values]):+.2f} | {sum(v['indian_rank'] == 1 for v in values)} of {len(values)} |")

# ---- 5. consonants ----------------------------------------------------------------------------
consonants = load("consonants", "result.json") or []
say("\n## Dental and retroflex consonants (ten marked words, heard by xAI's Hindi recogniser)\n")
say("| Voice | From Roman text | From Devanagari text | Words that came back wrong from Roman |")
say("|---|---|---|---|")
for voice in sorted({row["voice"] for row in consonants}):
    roman = [r for r in consonants if r["voice"] == voice and r["script"] == "roman"]
    deva = [r for r in consonants if r["voice"] == voice and r["script"] == "devanagari"]
    say(f"| {voice} | {sum(r['right'] for r in roman)} of {10 * len(roman)} | {sum(r['right'] for r in deva)} of {10 * len(deva)} | {', '.join(r['missed'] for r in roman if r['missed'])} |")

open(os.path.join(HERE, "results.md"), "w").write("\n".join(lines) + "\n")
print("\n".join(lines))

# ---- listening page ---------------------------------------------------------------------------
os.makedirs(SAMPLES, exist_ok=True)


def transcript(folder, turn):
    result = load(*folder.split("/"), "result.json")
    for item in result.get("turns", []):
        if item["id"] == turn:
            return item.get("transcript", "")
    return ""


def clip(source, name):
    """Copies one recording into samples/ as a small AAC file; returns its file name or None."""
    wav = os.path.join(OUT, source)
    if not os.path.exists(wav):
        return None
    target = os.path.join(SAMPLES, name + ".m4a")
    subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "64000", wav, target], check=True)
    return name + ".m4a"


sections = []


def section(title, note, pairs):
    cards = []
    for heading, source, name in pairs:
        file = clip(source, name)
        if not file:
            continue
        folder, turn = os.path.dirname(source), os.path.basename(source)[:-4]
        text = transcript(folder, turn)
        cards.append(f'<div class="clip"><h3>{html.escape(heading)}</h3><audio controls preload="none" src="samples/{file}"></audio><p>{html.escape(text)}</p></div>')
    if cards:
        sections.append(f'<section><h2>{html.escape(title)}</h2><p class="note">{html.escape(note)}</p><div class="row">{"".join(cards)}</div></section>')


section("1. The opening line", "Same voice (Ara), same words. Only the spelling sent to Grok differs.", [
    ("Before: Roman letters", "first-line/A/ara-1/0-greeting.wav", "opening-before"),
    ("After: Devanagari", "first-line/C/ara-2/0-greeting.wav", "opening-after"),
])
for turn, title in [("1-understanding", "2. First reply (\"मैं मुंबई में एक ब्रोकरेज चलाता हूँ\")"), ("2-empathy", "3. Empathy (\"…टीम टाइम पे कॉल ही नहीं कर पाती\")"), ("3-explaining", "4. Explaining (\"ये कॉलिंग एजेंट कैसे काम करता है?\")"), ("5-reassurance", "5. Reassurance (\"मुझे थोड़ा सोचने दीजिए\")")]:
    section(title, "The assistant's own reply to the same spoken visitor line. Before: old instructions. After: new speech layer.", [
        ("Before (Ara)", f"conversation/A/ara/{turn}.wav", f"{turn}-before-ara"),
        ("After (Ara)", f"final/C/ara-1/{turn}.wav", f"{turn}-after-ara"),
        ("After (Celeste)", f"conversation/C/celeste-1/{turn}.wav", f"{turn}-after-celeste"),
        ("After (Naksh)", f"final/C/naksh-1/{turn}.wav", f"{turn}-after-naksh"),
    ])
section("6. An English reply", "Not fixed: every xAI voice speaks English with an American or British accent, whatever the instructions say.", [
    ("Before (Ara)", "conversation/A/ara/4-english.wav", "english-before-ara"),
    ("After (Ara)", "final/C/ara-1/4-english.wav", "english-after-ara"),
    ("After (Naksh)", "final/C/naksh-1/4-english.wav", "english-after-naksh"),
])
section("7. One sentence, three spellings (Ara)", "Read word for word.", [
    ("Roman", "fixed/ara/roman.wav", "fixed-roman"),
    ("Mixed script", "fixed/ara/mixed.wav", "fixed-mixed"),
    ("All Devanagari", "fixed/ara/deva.wav", "fixed-deva"),
])
section("8. त/ट, द/ड, ध/ढ (Ara)", "\"ठंडा पानी थोड़ा और डालिए, दाल में तड़का बाद में लगेगा। टीम ने ताला तोड़ा नहीं, बस दरवाज़ा ढकेला था।\"", [
    ("From Roman text", "consonants/ara-1-roman/roman.wav", "consonants-roman"),
    ("From Devanagari text", "consonants/ara-1-devanagari/devanagari.wav", "consonants-devanagari"),
])
section("9. English-heavy Hinglish (Ara)", "In Roman letters the whole sentence turns American.", [
    ("Roman", "english-heavy/ara-1/heavy_roman.wav", "heavy-roman"),
    ("Mixed script, Hindi first", "english-heavy/ara-1/heavy_hindi_first.wav", "heavy-hindi-first"),
])
section("10. Other voices on the new instructions", "The same opening line.", [
    ("Ara", "conversation/C/ara-2/0-greeting.wav", "voice-ara"),
    ("Celeste", "conversation/C/celeste-1/0-greeting.wav", "voice-celeste"),
    ("Naksh", "conversation/C/naksh-2/0-greeting.wav", "voice-naksh"),
    ("Leo", "conversation/C/leo-1/0-greeting.wav", "voice-leo"),
])

page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Grok Hinglish voice: before and after</title>
<style>
body{{font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;margin:0;background:#f6f6f4;color:#1c1c1a}}
main{{max-width:1040px;margin:0 auto;padding:32px 20px 64px}}
h1{{font-size:26px;margin:0 0 6px}} h2{{font-size:18px;margin:0 0 4px}} h3{{font-size:14px;margin:0 0 8px;color:#444}}
.note{{margin:0 0 14px;color:#555}} section{{background:#fff;border:1px solid #e4e4df;border-radius:12px;padding:18px 20px;margin-top:18px}}
.row{{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px}}
.clip{{border:1px solid #ecece7;border-radius:10px;padding:12px}} .clip p{{margin:8px 0 0;font-size:14px;color:#333}}
audio{{width:100%}}
</style></head><body><main>
<h1>Grok Hinglish voice: before and after</h1>
<p class="note">Recorded straight from the xAI voice API, with nothing from the website in between. Open this file in a browser and use headphones. The numbers are in GROK_HINGLISH_VOICE_REPORT.md.</p>
{"".join(sections)}
</main></body></html>"""
open(os.path.join(HERE, "listen.html"), "w").write(page)
print(f"\nlisten.html: {len(sections)} sections")
