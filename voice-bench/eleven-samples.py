"""
Listening test: the lines the assistant said in a recorded call, spoken by ElevenLabs library
voices, next to the xAI recording of the same call. Development only.

  python3 voice-bench/eleven-samples.py

Needs ELEVENLABS_API_KEY in .env.local. Writes voice-bench/out/eleven/listen.html and the clips
beside it. Uses about 9,000 characters of the ElevenLabs allowance.
"""
import html
import json
import os
import statistics
import struct
import subprocess
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "out", "eleven")
RATE = 24000

VOICES = [
    ("Zara", "OtEfb2LVzIE45wdYe54M", "female", "Soft, professional and gentle"),
    ("Sia", "KYiVPerWcenyBTIvWbfY", "female", "Friendly, helpful and reassuring"),
    ("Simran", "9w21nMuk8CWXIME31V1S", "female", "Young, friendly and calm"),
    ("Riya Rao", "mfMM3ijQgz8QtMeKifko", "female", "Customer care voice"),
    ("Raju", "zT03pEAEi0VHKciJODfn", "male", "Clear, natural and warm"),
    ("Raju (warm)", "eyVoIoi3vo6sJoHOKgAc", "male", "Warm and professional"),
    ("Viraj", "iWNf11sz1GrUE4ppxTOL", "male", "Warm, energetic and lively"),
]
MODELS = [
    ("eleven_flash_v2_5", "Flash 2.5 (fastest)"),
    ("eleven_v3_conversational", "v3 Conversational"),
    ("eleven_v4_turbo", "v4 Turbo"),
]
# The xAI recording each gender is compared with: same words, spoken by the current voice.
XAI = {"female": ("Ara (current)", "natural2/D/ara-2"), "male": ("Naksh (current)", "natural2/D/naksh-2")}


def api_key() -> str:
    for line in open(os.path.join(ROOT, "..", ".env.local"), encoding="utf8"):
        if line.startswith("ELEVENLABS_API_KEY="):
            return line.split("=", 1)[1].strip().strip("\"'")
    raise SystemExit("ELEVENLABS_API_KEY is not set in .env.local")


def lines_for(gender: str) -> list[str]:
    result = json.load(open(os.path.join(ROOT, "out", XAI[gender][1], "result.json"), encoding="utf8"))
    return [turn["transcript"] for turn in result["turns"]]


def speak(key: str, voice_id: str, model: str, text: str) -> tuple[bytes, float]:
    request = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/stream?output_format=pcm_{RATE}",
        data=json.dumps({"text": text, "model_id": model}).encode(),
        headers={"xi-api-key": key, "Content-Type": "application/json"},
    )
    for attempt in range(5):
        started = time.time()
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                first = response.read(1)
                first_audio = time.time() - started
                return first + response.read(), first_audio
        except urllib.error.HTTPError as error:
            if error.code not in (409, 429, 500, 502, 503) or attempt == 4:
                raise SystemExit(f"{model} HTTP {error.code}: {error.read().decode()[:200].replace(key, '[key hidden]')}")
            time.sleep(3 * (attempt + 1))
    raise SystemExit("unreachable")


def write_m4a(pcm: bytes, path: str) -> None:
    wav = path[:-4] + ".wav"
    with open(wav, "wb") as file:
        file.write(b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, RATE, RATE * 2, 2, 16) + b"data" + struct.pack("<I", len(pcm)) + pcm)
    subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "48000", wav, path], check=True)
    os.remove(wav)


def wav_pcm(path: str) -> bytes:
    data = open(path, "rb").read()
    return data[data.index(b"data") + 8 :]


def main() -> None:
    key = api_key()
    os.makedirs(os.path.join(OUT, "lines"), exist_ok=True)
    gap = b"\x00" * int(RATE * 2 * 0.7)
    first_audio: dict[str, list[float]] = {model: [] for model, _ in MODELS}
    characters = 0

    def clip(job: tuple[str, str, str, str]) -> None:
        nonlocal characters
        name, voice_id, gender, model = job
        parts = []
        for index, text in enumerate(lines_for(gender)):
            cached = os.path.join(OUT, "lines", f"{voice_id}-{model}-{index}.pcm")
            if os.path.exists(cached):  # a rerun does not pay for the same line twice
                parts.append(open(cached, "rb").read())
                continue
            pcm, seconds = speak(key, voice_id, model, text)
            open(cached, "wb").write(pcm)
            characters += len(text)
            if index > 0:  # the first request for a voice can include a one-off loading delay
                first_audio[model].append(seconds)
            parts.append(pcm)
        write_m4a(gap.join(parts), os.path.join(OUT, f"{name.lower().replace(' ', '-').replace('(', '').replace(')', '')}-{model}.m4a"))
        print("done", name, model, flush=True)

    jobs = [(name, voice_id, gender, model) for name, voice_id, gender, _ in VOICES for model, _ in MODELS]
    with ThreadPoolExecutor(max_workers=1) as pool:  # one at a time: the first use of a library voice adds it to the account
        list(pool.map(clip, jobs))

    for gender, (label, folder) in XAI.items():
        steps = sorted(name for name in os.listdir(os.path.join(ROOT, "out", folder)) if name.endswith(".wav"))
        write_m4a(gap.join(wav_pcm(os.path.join(ROOT, "out", folder, step)) for step in steps), os.path.join(OUT, f"xai-{gender}.m4a"))

    previous = os.path.join(OUT, "summary.json")
    known = json.load(open(previous))["first_audio_ms_median"] if os.path.exists(previous) else {}
    speed = {model: round(statistics.median(times) * 1000) if times else known.get(model, 0) for model, times in first_audio.items()}
    json.dump({"first_audio_ms_median": speed, "characters": characters}, open(os.path.join(OUT, "summary.json"), "w"), indent=1)

    def player(src: str) -> str:
        return f'<audio controls preload="none" src="{html.escape(src)}"></audio>'

    rows = []
    for gender in ("female", "male"):
        label, _ = XAI[gender]
        rows.append(f'<tr class="group"><td colspan="{len(MODELS) + 1}">{"Female" if gender == "female" else "Male"} voices</td></tr>')
        rows.append(f'<tr class="xai"><td><b>xAI {html.escape(label)}</b><br><span>what the site uses now</span></td><td colspan="{len(MODELS)}">{player(f"xai-{gender}.m4a")}</td></tr>')
        for name, _, voice_gender, about in VOICES:
            if voice_gender != gender:
                continue
            slug = name.lower().replace(" ", "-").replace("(", "").replace(")", "")
            cells = "".join(f"<td>{player(f'{slug}-{model}.m4a')}</td>" for model, _ in MODELS)
            rows.append(f"<tr><td><b>{html.escape(name)}</b><br><span>{html.escape(about)}</span></td>{cells}</tr>")
    script = "".join(f"<li>{html.escape(text)}</li>" for text in lines_for("female"))
    head = "".join(f"<th>{html.escape(title)}<br><span>first sound after about {speed[model]} ms</span></th>" for model, title in MODELS)
    page = f"""<!doctype html><html lang="en"><meta charset="utf-8"><title>Voice listening test</title>
<style>
body{{font:16px/1.5 -apple-system,system-ui,sans-serif;max-width:1180px;margin:32px auto;padding:0 20px;color:#1b1f24}}
h1{{font-size:24px;margin:0 0 4px}} p{{color:#555;max-width:760px}} span{{color:#777;font-size:13px;font-weight:400}}
table{{border-collapse:collapse;width:100%;margin-top:20px}} th,td{{padding:10px 12px;border-bottom:1px solid #e6e8eb;text-align:left;vertical-align:middle}}
th{{font-size:14px}} audio{{width:250px;height:36px}} tr.group td{{background:#f4f6f8;font-weight:600}} tr.xai td{{background:#fff8e6}}
ol{{color:#444;font-size:14px}}
</style>
<h1>Voice listening test</h1>
<p>Each clip is the same six replies from a recorded call, one after another. The yellow row is the current xAI voice saying them. Every other row is an Indian voice from the ElevenLabs library, in three of their models. Listen for the accent in the Hindi lines and, above all, in the fifth line, which is English only.</p>
<table><tr><th>Voice</th>{head}</tr>{''.join(rows)}</table>
<p>The six replies (female version):</p><ol>{script}</ol>
</html>"""
    open(os.path.join(OUT, "listen.html"), "w", encoding="utf8").write(page)
    print("characters used:", characters, "| first audio (median ms):", speed)


if __name__ == "__main__":
    main()
