"""
How scripted do the replies read? Text measures over recorded calls:
  copied     share of a reply's words that sit inside a run of 4+ words taken straight from the prompt
  repeated   share of a reply's words inside a 5+ word run that the same voice also said in ANOTHER call
  shape      words per reply, how many replies end with a question, how many start with the same two words
And from the audio: speaking rate and pauses.

  python voice-bench/scriptedness.py <prompt.json> <call folder> [<call folder> ...]
"""
import collections, json, os, re, sys, wave, struct, math

def words(text):
    return re.findall(r"[\wऀ-ॿ]+", text.lower())

def ngrams(ws, n):
    return {tuple(ws[i:i + n]) for i in range(len(ws) - n + 1)}

def covered(ws, pool, n):
    hit = [False] * len(ws)
    for i in range(len(ws) - n + 1):
        if tuple(ws[i:i + n]) in pool:
            for j in range(i, i + n):
                hit[j] = True
    return sum(hit)

def pauses(path):
    w = wave.open(path)
    rate = w.getframerate()
    data = struct.unpack(f"<{w.getnframes()}h", w.readframes(w.getnframes()))
    frame = rate // 50  # 20 ms
    energy = [math.sqrt(sum(v * v for v in data[i:i + frame]) / frame) for i in range(0, len(data) - frame, frame)]
    if not energy:
        return 0, 0.0, 0.0
    floor = max(energy) * 0.03
    voiced = [e > floor for e in energy]
    first, last = voiced.index(True), len(voiced) - 1 - voiced[::-1].index(True)
    runs, run = [], 0
    for v in voiced[first:last + 1]:
        if not v:
            run += 1
        else:
            if run * 0.02 >= 0.25:
                runs.append(run * 0.02)
            run = 0
    return len(runs), sum(runs), (last - first + 1) * 0.02

prompt = json.load(open(sys.argv[1]))["instructions"]
pool = ngrams(words(prompt), 4)
calls = {}
for folder in sys.argv[2:]:
    result = json.load(open(os.path.join(folder, "result.json")))
    calls[folder] = [(t, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(folder))) if False else folder, "..", "..", "..", t["file"])) for t in result["turns"] if t["kind"] == "visitor"]

total = copied = repeated = 0
ends_q = n = 0
openers = collections.Counter()
lengths = []
pause_n = pause_s = speech_s = 0
examples = collections.Counter()
for folder, turns in calls.items():
    others = set()
    for other, other_turns in calls.items():
        if other != folder:
            for t, _ in other_turns:
                others |= ngrams(words(t["transcript"]), 5)
    for t, _ in turns:
        ws = words(t["transcript"])
        if not ws:
            continue
        n += 1
        total += len(ws)
        lengths.append(len(ws))
        copied += covered(ws, pool, 4)
        repeated += covered(ws, others, 5)
        ends_q += t["transcript"].rstrip().endswith("?")
        openers[" ".join(ws[:2])] += 1
        for i in range(len(ws) - 5):
            if tuple(ws[i:i + 4]) in pool and tuple(ws[i + 1:i + 5]) in pool and tuple(ws[i + 2:i + 6]) in pool:
                examples[" ".join(ws[i:i + 6])] += 1
        wav = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out", t["file"])
        if os.path.exists(wav):
            c, s, d = pauses(wav)
            pause_n += c; pause_s += s; speech_s += d
print(f"calls {len(calls)}  replies {n}  words {total}")
print(f"copied from the prompt (4+ word runs): {copied / total:.0%} of words")
print(f"said again in another call (5+ word runs): {repeated / total:.0%} of words")
print(f"words per reply: mean {sum(lengths) / n:.0f}, shortest {min(lengths)}, longest {max(lengths)}; replies under 12 words: {sum(l < 12 for l in lengths)} of {n}")
print(f"replies ending with a question: {ends_q} of {n}")
print(f"most common first two words: {openers.most_common(4)}")
print(f"pauses of 0.25 s or more: {pause_n / (speech_s / 10):.1f} per 10 s; {pause_s / speech_s:.0%} of the time is pause; {total / (speech_s - pause_s):.1f} words a second while speaking")
print("longest copied runs:", [k for k, _ in examples.most_common(6)])
