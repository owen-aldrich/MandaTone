"""M2 lanjutan: fine-tuning dari M1 dengan variasi suara penutur.

python train.py bench
python train.py '<json>'   contoh: {"id":"A","layers":4,"lr":1e-5,"epochs":4,"aug":"speaker"}
Pemilihan hanya memakai validation. Test tidak pernah dibaca di sini.
"""
import csv, ctypes, hashlib, json, math, os, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
os.environ['USE_TF'] = '0'
import numpy as np, soundfile as sf, torch
from scipy.signal import resample
from transformers import AutoFeatureExtractor, AutoModelForAudioClassification

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).parent / 'runs'
RATE = 16000


def hidden(pinyin, tone): return hashlib.sha256(f'{pinyin}|{tone}'.encode()).digest()[0] % 5 == 0


def read(split, hide=False):
    rows = list(csv.DictReader(open(ROOT / f'datasets/processed/{split}.csv', encoding='utf-8')))
    rows = [r for r in rows if not (hide and hidden(r['pinyin'], r['tone']))]
    return [(r['audio_path'], sf.read(ROOT / r['audio_path'], dtype='float32')[0], int(r['tone'])) for r in rows]


# Isi fungsi ini sama dengan notebook 05, supaya angka noisy validation sebanding.
def noisy_copy(audio, key, epoch=0, seed=42, snr_db=None):
    digest = hashlib.sha256(f"{seed}|{epoch}|{key}".encode()).digest()
    rng = np.random.default_rng(int.from_bytes(digest[:8], "little"))
    snr = float(rng.choice([10, 15, 20, 25]) if snr_db is None else snr_db)
    noise = rng.standard_normal(len(audio))
    if rng.integers(2) != 0:
        frequencies = np.fft.rfftfreq(len(audio)); scale = np.zeros_like(frequencies)
        scale[1:] = 1 / np.sqrt(frequencies[1:])
        noise = np.fft.irfft(np.fft.rfft(noise) * scale, n=len(audio))
    noise -= noise.mean()
    noise *= np.sqrt(np.mean(np.asarray(audio, dtype=np.float64)**2)) / (10**(snr / 20) * np.sqrt(np.mean(noise**2)))
    mixture = np.asarray(audio, dtype=np.float64) + noise
    return (mixture / max(1., float(np.max(np.abs(mixture))))).astype(np.float32)


def normalize(x): return ((x - x.mean()) / np.sqrt(x.var() + 1e-7)).astype('f4')


def augment(x, rng, pool, cfg):
    if cfg['aug'] == 'speaker':
        if rng.random() < .8:  # tinggi suara, resonansi dan tempo berubah bersama; bentuk nada tetap
            x = resample(x, int(len(x) / math.exp(rng.uniform(-cfg['speed'], cfg['speed']))))
        if rng.random() < .5:  # warna suara mikrofon
            f = np.fft.rfftfreq(len(x), 1 / RATE)
            gain = np.interp(np.log2(f + 50), np.log2([50, 200, 800, 3000, 8050]), rng.uniform(-6, 6, 5))
            x = np.fft.irfft(np.fft.rfft(x) * 10 ** (gain / 20), len(x))
        if rng.random() < .3:
            x = np.concatenate([np.zeros(rng.integers(0, 480)), x, np.zeros(rng.integers(0, 480))])
    if rng.random() < .5:
        n = len(x); kind = rng.integers(5 if cfg['aug'] == 'speaker' else 2)
        if kind < 3:
            f = np.maximum(np.fft.rfftfreq(n, 1 / RATE), 20)
            v = np.fft.irfft(np.fft.rfft(rng.normal(size=n)) / f ** (0, .5, 1.3)[kind], n)
        elif kind == 3:
            t = np.arange(n) / RATE; base = rng.choice([50, 60])
            v = sum(np.sin(2 * np.pi * base * k * t + rng.uniform(0, 6.3)) * rng.random() for k in range(1, 6))
        else:
            v = sum(np.resize(pool[rng.integers(len(pool))][1], n) for _ in range(5))
        x = x + v * np.sqrt((x**2).mean() / (v**2).mean()) * 10 ** (-rng.uniform(8, 25) / 20)
    return normalize(x)


def evaluate(model, data, noisy=False):
    model.eval(); m = np.zeros((6, 6), int); probs = []
    with torch.inference_mode():
        for key, x, tone in data:
            if noisy: x = noisy_copy(x, 'validation|' + key, snr_db=15)
            p = model(torch.from_numpy(normalize(x))[None].cuda()).logits[0].float().softmax(-1).cpu().numpy()
            m[tone, p.argmax()] += 1; probs.append(p)
    f1 = [2 * m[t, t] / max(1, m[t].sum() + m[:, t].sum()) for t in (1, 2, 3, 4)]
    return {'acc': round(100 * np.trace(m) / m.sum(), 2), 'f1': round(100 * float(np.mean(f1)), 2),
            'recall': [round(100 * m[t, t] / m[t].sum(), 1) for t in (1, 2, 3, 4)]}, np.array(probs)


def load(folder, layers):
    model = AutoModelForAudioClassification.from_pretrained(folder, local_files_only=True, use_safetensors=True)
    model.requires_grad_(False)
    for part in (*model.wav2vec2.encoder.layers[12 - layers:], model.projector, model.classifier): part.requires_grad_(True)
    return model.cuda()


def battery():
    class S(ctypes.Structure): _fields_ = [('ac', ctypes.c_byte), ('f', ctypes.c_byte), ('pct', ctypes.c_byte), ('r', ctypes.c_byte), ('a', ctypes.c_ulong), ('b', ctypes.c_ulong)]
    s = S(); ctypes.windll.kernel32.GetSystemPowerStatus(ctypes.byref(s)); return s.ac == 1, s.pct


def batches(train, cfg, epoch):
    rng = np.random.default_rng([cfg['seed'], epoch]); order = rng.permutation(len(train)); size = cfg['batch']
    groups = []
    for a in range(0, len(order), size * 40):  # panjang mirip dikelompokkan supaya padding sedikit
        block = sorted(order[a:a + size * 40], key=lambda i: len(train[i][1]))
        groups += [block[b:b + size] for b in range(0, len(block), size)]
    rng.shuffle(groups) if False else None
    groups = [groups[i] for i in rng.permutation(len(groups))]
    def make(job):
        number, group = job; r = np.random.default_rng([cfg['seed'], epoch, number])
        xs = [augment(train[i][1], r, train, cfg) for i in group]
        out = np.zeros((len(xs), max(map(len, xs))), 'f4')
        for row, x in zip(out, xs): row[:len(x)] = x
        return torch.from_numpy(out), torch.tensor([train[i][2] for i in group])
    with ThreadPoolExecutor(4) as pool:
        jobs = list(enumerate(groups))
        for a in range(0, len(jobs), 64): yield from pool.map(make, jobs[a:a + 64])


def run(cfg, limit=None):
    cfg = {'layers': 4, 'lr': 1e-5, 'epochs': 4, 'batch': 8, 'aug': 'speaker', 'speed': .16, 'wd': .05, 'smooth': .05, 'mask': False, 'ema': .999, 'seed': 42, 'init': 'M1', **cfg}
    torch.manual_seed(cfg['seed']); train = read('train', cfg.get('hide', False)); print('train', len(train), flush=True); val = read('validation')
    model = load(ROOT / 'models' / cfg['init'], cfg['layers'])
    model.config.apply_spec_augment = cfg['mask']
    params = [p for p in model.parameters() if p.requires_grad]
    opt = torch.optim.AdamW(params, lr=cfg['lr'], weight_decay=cfg['wd'])
    total = cfg['epochs'] * math.ceil(len(train) / cfg['batch']); step = 0
    sched = torch.optim.lr_scheduler.LambdaLR(opt, lambda s: min(1, (s + 1) / (.05 * total)) * (.05 + .95 * .5 * (1 + math.cos(math.pi * min(1, s / total)))))
    ema = [p.detach().clone() for p in params]; folder = OUT / cfg.get('id', 'bench'); folder.mkdir(parents=True, exist_ok=True)
    best, history = -1, []
    for epoch in range(1, cfg['epochs'] + 1):
        model.train(); start = time.time(); loss_sum = seen = right = 0
        for x, y in batches(train, cfg, epoch):
            x, y = x.cuda(), y.cuda()
            with torch.autocast('cuda', dtype=torch.bfloat16): logits = model(x).logits
            loss = torch.nn.functional.cross_entropy(logits.float(), y, label_smoothing=cfg['smooth'])
            if not torch.isfinite(loss): raise FloatingPointError('loss')
            opt.zero_grad(set_to_none=True); loss.backward(); torch.nn.utils.clip_grad_norm_(params, 1.); opt.step(); sched.step(); step += 1
            decay = min(cfg['ema'], (1 + step) / (10 + step))
            torch._foreach_lerp_(ema, [p.detach() for p in params], 1 - decay)
            loss_sum += loss.item() * len(y); seen += len(y); right += (logits.argmax(1) == y).sum().item()
            if limit and step >= limit: return (time.time() - start) / step, torch.cuda.max_memory_reserved() / 2**30
        raw = [p.detach().clone() for p in params]
        with torch.no_grad(): [p.copy_(e) for p, e in zip(params, ema)]
        clean, pc = evaluate(model, val); noisy, pn = evaluate(model, val, True)
        history.append({'epoch': epoch, 'loss': round(loss_sum / seen, 4), 'train_acc': round(100 * right / seen, 2), 'clean': clean, 'noisy': noisy, 'sec': round(time.time() - start)})
        print(cfg['id'], json.dumps(history[-1]), flush=True)
        if clean['f1'] > best:
            best = clean['f1']; model.save_pretrained(folder / 'best', safe_serialization=True); np.savez(folder / 'val.npz', clean=pc, noisy=pn)
        (folder / 'history.json').write_text(json.dumps({'cfg': cfg, 'history': history}, indent=1))
        with torch.no_grad(): [p.copy_(r) for p, r in zip(params, raw)]
        plugged, pct = battery()
        if not plugged and pct < 35: print('BATERAI', pct, '%: berhenti, hasil tersimpan', flush=True); sys.exit(3)


if __name__ == '__main__':
    print('power', battery(), flush=True)
    if sys.argv[1] == 'bench':
        for layers, batch in ((4, 8), (8, 8), (12, 8)):
            sec, mem = run({'layers': layers, 'batch': batch}, limit=60)
            print(f'layers {layers} batch {batch}: {1000*sec:.0f} ms/step, epoch {sec*6093/batch/60:.1f} menit, {mem:.2f} GiB', flush=True); torch.cuda.empty_cache()
        val = read('validation')
        for name in ('M1', 'M2'):
            s = time.time(); m = load(ROOT / 'models' / name, 4)
            print(name, evaluate(m, val)[0], evaluate(m, val, True)[0], '%.0fs' % (time.time() - s), flush=True)
    else:
        for text in json.loads(Path(sys.argv[1]).read_text()): run(text)
