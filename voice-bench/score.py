"""
Scores benchmark recordings with the open CommonAccent accent classifier (speechbrain,
Jzuluaga/accent-id-commonaccent_ecapa). For each WAV it reports how close the speech is to the
classifier's "indian" class (cosine score, higher is closer; rank 1 of 16 means Indian is its
first guess) and its top guess. Calibrated on this Mac's own voices: the Hindi voice Lekha and
the Indian English voices rank Indian first (+0.47 to +0.63); the American, British and
Australian voices reading the same Hinglish do not (-0.01 to +0.18).

  python voice-bench/score.py <folder under voice-bench/out> [...]     writes scores.json in each
"""
import glob, json, os, sys, warnings
warnings.filterwarnings("ignore")
import torch, torchaudio, soundfile as sf
from speechbrain.inference.classifiers import EncoderClassifier

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.environ.get("ACCENT_MODEL_DIR", os.path.join(HERE, "out", "_accent_model"))
clf = EncoderClassifier.from_hparams(source="Jzuluaga/accent-id-commonaccent_ecapa", savedir=MODEL_DIR)
labels = clf.hparams.label_encoder.ind2lab
indian = [i for i, l in labels.items() if l == "indian"][0]

def score(path):
    data, rate = sf.read(path, dtype="float32")
    if data.ndim > 1:
        data = data.mean(axis=1)
    if len(data) < rate:  # under a second: nothing to judge
        return None
    wave = torch.tensor(data).unsqueeze(0)
    if rate != 16000:
        wave = torchaudio.functional.resample(wave, rate, 16000)
    scores = clf.classify_batch(wave)[0].squeeze(0)
    top = int(torch.argmax(scores))
    return {
        "indian": round(float(scores[indian]), 3),
        "indian_rank": int((scores > scores[indian]).sum()) + 1,
        "top": labels[top],
        "top_score": round(float(scores[top]), 3),
        "seconds": round(len(data) / rate, 2),
    }

for folder in sys.argv[1:]:
    root = folder if os.path.isabs(folder) else os.path.join(HERE, "out", folder)
    results = {}
    for path in sorted(glob.glob(os.path.join(root, "**", "*.wav"), recursive=True)):
        s = score(path)
        if s:
            results[os.path.relpath(path, root)] = s
    with open(os.path.join(root, "scores.json"), "w") as f:
        json.dump(results, f, indent=1)
    for name, s in results.items():
        print(f"{name:40s} indian={s['indian']:+.2f} rank {s['indian_rank']:2d}/16  top={s['top']:10s} {s['seconds']:5.1f}s")
