"""Evaluasi test final, protokol notebook 06 (white noise 20 dB, seed 2026 + i). python final.py <folder> <keluaran.csv>"""
import csv, sys, json
from pathlib import Path
import numpy as np, soundfile as sf
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parents[2] / 'application' / 'backend'))
import tone_model as tm
tm.FOLDERS['M2'] = Path(sys.argv[1])
rows = list(csv.DictReader(open(tm.ROOT / 'datasets/processed/test.csv', encoding='utf-8')))
out = []; m = {k: np.zeros((6, 6), int) for k in ('clean', 'noisy')}
for i, r in enumerate(rows):
    a = sf.read(tm.ROOT / r['audio_path'], dtype='float32')[0]; t = int(r['tone'])
    v = np.random.default_rng(2026 + i).normal(0., 1., size=a.shape).astype('f4')
    v *= np.sqrt(float(np.mean(a ** 2)) / 100 / float(np.mean(v ** 2)))
    line = {'row_index': i, 'audio_path': r['audio_path'], 'true_tone': t}
    for k, x in (('clean', a), ('noisy', (a + v).astype('f4'))):
        p = tm.predict('M2', x); m[k][t, p.argmax()] += 1
        line[k + '_pred'], line[k + '_confidence'] = int(p.argmax()), float(p.max())
    out.append(line)
with open(sys.argv[2], 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, out[0]); w.writeheader(); w.writerows(out)
for k, c in m.items():
    T = (1, 2, 3, 4); f1 = np.mean([2 * c[t, t] / (c[t].sum() + c[:, t].sum()) for t in T])
    print(k, json.dumps({'n': int(c.sum()), 'acc': round(100 * np.trace(c) / c.sum(), 2), 'macro_f1': round(100 * f1, 2), 'recall': [round(100 * c[t, t] / c[t].sum(), 2) for t in T], 'salah': int(c.sum() - np.trace(c)), 'cm': c[1:5, 1:5].tolist()}))
