import csv, numpy as np, train as T
from pathlib import Path
rows = list(csv.DictReader(open(T.ROOT / 'datasets/processed/validation.csv', encoding='utf-8')))
h = np.array([T.hidden(r['pinyin'], r['tone']) for r in rows]); y = np.array([int(r['tone']) for r in rows])
for run in ('A', 'B', 'C', 'C_hide'):
    z = np.load(T.OUT / run / 'val.npz')
    for k in ('clean', 'noisy'):
        ok = z[k].argmax(1) == y
        print('%-7s %s: pasangan disembunyikan %.2f%% (%d) | lainnya %.2f%% (%d)' % (run, k, 100 * ok[h].mean(), h.sum(), 100 * ok[~h].mean(), (~h).sum()))