import type { GeminiVoice } from "../config/gemini.js";
import type { LabScript } from "../config/lab-scripts.js";

/** The voice comparison page, whole: no build step and no files of its own, so nothing of it is in the public site. */
export function labPage(data: { model: string; defaultVoice: string; voices: GeminiVoice[]; scripts: LabScript[] }): string {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Voice comparison (internal)</title>
<style>
:root { color-scheme: dark; --bg:#0b0d12; --card:#141821; --line:#252b38; --text:#f2f4f8; --dim:#a3acbd; --accent:#5ec8f2; }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--text); font:16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width:980px; margin:0 auto; padding:32px 16px 64px; }
h1 { font-size:26px; line-height:1.2; margin:0 0 8px; text-wrap:balance; }
p { margin:0 0 12px; color:var(--dim); max-width:68ch; }
fieldset { border:0; padding:0; margin:24px 0 0; min-width:0; }
legend { padding:0; margin-bottom:8px; font-weight:600; }
.chips { display:flex; flex-wrap:wrap; gap:8px; }
button, select { font:inherit; color:var(--text); background:var(--card); border:1px solid var(--line); border-radius:10px; padding:9px 14px; min-height:44px; cursor:pointer; }
button:hover { border-color:var(--accent); }
button:focus-visible, select:focus-visible, a:focus-visible, input:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
button[aria-pressed=true] { background:var(--accent); color:#06202b; border-color:var(--accent); font-weight:600; }
button[disabled] { opacity:.55; cursor:wait; }
.line { margin:16px 0 0; padding:16px; background:var(--card); border:1px solid var(--line); border-radius:12px; font-size:19px; color:var(--text); max-width:none; }
.bar { display:flex; flex-wrap:wrap; gap:12px; align-items:center; margin:20px 0 8px; }
.bar label { display:inline-flex; gap:8px; align-items:center; color:var(--dim); min-height:44px; }
ul { list-style:none; margin:0; padding:0; }
li { display:grid; grid-template-columns:minmax(0,1fr) auto auto; gap:8px 16px; align-items:center; padding:14px 0; border-top:1px solid var(--line); }
.name { font-weight:600; overflow-wrap:anywhere; }
.info { font-size:14px; color:var(--dim); font-variant-numeric:tabular-nums; min-height:21px; overflow-wrap:anywhere; }
.info.bad { color:#ffb4a8; }
.row { display:flex; gap:8px; align-items:center; }
a { color:var(--accent); }
@media (max-width:640px) { li { grid-template-columns:1fr; } }
</style>
</head>
<body>
<main>
<h1>Voice comparison</h1>
<p>Every voice reads the same line through <strong id="model"></strong>, the model that answers the calls. Pick a line, play the voices, give each a score. Scores stay in this browser.</p>
<fieldset><legend>Line</legend><div class="chips" id="scripts"></div></fieldset>
<p class="line" id="line" aria-live="polite"></p>
<div class="bar">
  <label><input type="checkbox" id="blind"> Hide the names and shuffle</label>
  <label>Show <select id="gender"><option value="">all voices</option><option value="female">women</option><option value="male">men</option></select></label>
  <button id="copy" type="button">Copy scores</button>
</div>
<ul id="voices"></ul>
</main>
<script>
const data = ${json};
const $ = (id) => document.getElementById(id);
const store = (() => { try { return JSON.parse(localStorage.getItem("ed_lab_scores") || "{}"); } catch { return {}; } })();
const takes = new Map();
let script = data.scripts[0], order = data.voices.slice(), audio = null, source = null;
$("model").textContent = data.model;
const keyOf = (voice) => script.id + "|" + voice.id;
const stop = () => { if (source) { source.onended = null; source.stop(); source = null; } document.querySelectorAll("[data-play]").forEach((b) => { if (!b.disabled) b.textContent = "Play"; }); };
async function take(voice) {
  const key = keyOf(voice);
  if (!takes.has(key)) {
    const response = await fetch(location.pathname, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ voice: voice.id, script: script.id }) });
    const answer = await response.json().catch(() => ({ error: "No answer." }));
    if (!response.ok) throw new Error(answer.error || "It did not work.");
    const raw = Uint8Array.from(atob(answer.pcm), (c) => c.charCodeAt(0));
    const pcm = new Int16Array(raw.buffer, 0, raw.length >> 1);
    const samples = Float32Array.from(pcm, (v) => v / 32768);
    takes.set(key, { samples, rate: answer.rate, info: answer.seconds + " s long, first sound after " + answer.first_sound_ms + " ms", said: answer.said });
  }
  return takes.get(key);
}
function play(recording, button) {
  stop();
  const buffer = audio.createBuffer(1, recording.samples.length, recording.rate);
  buffer.getChannelData(0).set(recording.samples);
  source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(audio.destination);
  source.onended = () => { source = null; button.textContent = "Play"; };
  source.start();
  button.textContent = "Stop";
}
function draw() {
  $("line").textContent = script.text;
  $("scripts").replaceChildren(...data.scripts.map((entry) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = entry.label; b.setAttribute("aria-pressed", String(entry === script));
    b.onclick = () => { stop(); script = entry; draw(); };
    return b;
  }));
  const blind = $("blind").checked, gender = $("gender").value;
  $("voices").replaceChildren(...order.filter((v) => !gender || v.gender === gender).map((voice, index) => {
    const item = document.createElement("li");
    const about = document.createElement("div");
    const name = document.createElement("div"); name.className = "name";
    name.textContent = blind ? "Voice " + (index + 1) : voice.label + (voice.id === data.defaultVoice ? ", in use now" : "");
    const info = document.createElement("div"); info.className = "info"; info.setAttribute("role", "status");
    info.textContent = takes.get(keyOf(voice))?.info ?? (blind ? "" : voice.id);
    // What the service's own transcript says was spoken: a voice that changed the line is not a fair comparison.
    const said = document.createElement("div"); said.className = "info"; said.textContent = takes.get(keyOf(voice))?.said ?? "";
    about.append(name, info, said);
    const actions = document.createElement("div"); actions.className = "row";
    const button = document.createElement("button"); button.type = "button"; button.dataset.play = ""; button.textContent = "Play";
    button.setAttribute("aria-label", "Play " + name.textContent);
    button.onclick = async () => {
      if (button.textContent === "Stop") return stop();
      audio ??= new AudioContext(); void audio.resume();
      const chosen = script;
      button.disabled = true; button.textContent = "Recording"; info.classList.remove("bad");
      try { const recording = await take(voice); button.disabled = false; if (chosen === script) { info.textContent = recording.info; said.textContent = recording.said; play(recording, button); } }
      catch (error) { button.disabled = false; button.textContent = "Play"; info.classList.add("bad"); info.textContent = error.message; }
    };
    actions.append(button);
    if (!blind) {
      const call = document.createElement("a");
      call.href = "/services/industry-specific/real-estate?engine=gemini&voice=" + encodeURIComponent(voice.id);
      call.textContent = "Call it"; call.target = "_blank"; call.rel = "noopener";
      actions.append(call);
    }
    const score = document.createElement("select"); score.setAttribute("aria-label", "Score for " + name.textContent);
    score.append(...["Score", "1", "2", "3", "4", "5"].map((text, at) => new Option(text, at ? text : "")));
    score.value = store[keyOf(voice)] ?? "";
    score.onchange = () => { store[keyOf(voice)] = score.value; try { localStorage.setItem("ed_lab_scores", JSON.stringify(store)); } catch { /* private window */ } };
    item.append(about, actions, score);
    return item;
  }));
}
$("blind").onchange = () => { stop(); order = $("blind").checked ? order.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]) : data.voices.slice(); draw(); };
$("gender").onchange = () => { stop(); draw(); };
$("copy").onclick = async () => {
  const lines = data.voices.map((v) => [v, data.scripts.filter((s) => store[s.id + "|" + v.id]).map((s) => s.label + " " + store[s.id + "|" + v.id])]).filter((r) => r[1].length).map((r) => r[0].label + " (" + r[0].id + "): " + r[1].join(", "));
  try { await navigator.clipboard.writeText(lines.join("\\n") || "No scores yet."); $("copy").textContent = "Copied"; } catch { $("copy").textContent = "Copying was blocked"; }
  setTimeout(() => { $("copy").textContent = "Copy scores"; }, 1600);
};
draw();
</script>
</body>
</html>`;
}
