"""Kode pendukung notebook 05. Import tidak memulai training atau membaca dataset."""
from pathlib import Path
import contextlib
import gc
import hashlib
import json
import random
import time
import os

os.environ.setdefault("USE_TF", "0")
import numpy as np
import pandas as pd
import soundfile as sf
import torch
from torch.utils.data import Dataset, DataLoader, Subset
from transformers import AutoFeatureExtractor, AutoModelForAudioClassification
from sklearn.metrics import accuracy_score, precision_recall_fscore_support, classification_report, confusion_matrix
from tqdm import tqdm
import matplotlib.pyplot as plt

LABELS = [1, 2, 3, 4]
ALL_LABELS = [1, 2, 3, 4, 0, 5]
TRIALS = [
    {"id": "T01", "lr": 1e-5, "batch_size": 8, "weight_decay": .01},
    {"id": "T02", "lr": 5e-6, "batch_size": 4, "weight_decay": .05},
    {"id": "T03", "lr": 3e-5, "batch_size": 16, "weight_decay": .1},
    {"id": "T04", "lr": 5e-6, "batch_size": 8, "weight_decay": .1},
    {"id": "T05", "lr": 1e-5, "batch_size": 16, "weight_decay": .05},
    {"id": "T06", "lr": 3e-5, "batch_size": 4, "weight_decay": .01},
]


def sha256(path):
    result = hashlib.sha256()
    with Path(path).open("rb") as stream:
        for block in iter(lambda: stream.read(8 * 1024**2), b""):
            result.update(block)
    return result.hexdigest()


def save_json(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(data, indent=2), encoding="utf-8")
    temporary.replace(path)


def noisy_copy(audio, key, epoch=0, seed=42, snr_db=None):
    """Noise sintetis putih/pink; panjang/sampling/pitch sinyal tidak diubah."""
    digest = hashlib.sha256(f"{seed}|{epoch}|{key}".encode()).digest()
    rng = np.random.default_rng(int.from_bytes(digest[:8], "little"))
    snr = float(rng.choice([10, 15, 20, 25]) if snr_db is None else snr_db)
    noise = rng.standard_normal(len(audio))
    profile = "white" if rng.integers(2) == 0 else "pink"
    if profile == "pink":
        frequencies = np.fft.rfftfreq(len(audio))
        scale = np.zeros_like(frequencies)
        scale[1:] = 1 / np.sqrt(frequencies[1:])
        noise = np.fft.irfft(np.fft.rfft(noise) * scale, n=len(audio))
    noise -= noise.mean()
    signal_rms = np.sqrt(np.mean(np.asarray(audio, dtype=np.float64)**2))
    noise_rms = np.sqrt(np.mean(noise**2))
    if signal_rms == 0 or noise_rms == 0:
        raise ValueError(f"Waveform tanpa energi: {key}; jangan memperbaiki label/audio secara diam-diam.")
    noise *= signal_rms / (10**(snr / 20) * noise_rms)
    mixture = np.asarray(audio, dtype=np.float64) + noise
    gain = 1 / max(1., float(np.max(np.abs(mixture))))
    return (mixture * gain).astype(np.float32), {"snr_db": snr, "profile": profile, "gain": gain}


def read_audio(root, row):
    audio, rate = sf.read(root / row.audio_path, dtype="float32", always_2d=True)
    assert rate == 16000 and audio.shape[1] == 1 and len(audio) > 0
    assert np.isfinite(audio).all()
    if "processed_waveform_sha256" in row.index:
        assert hashlib.sha256(audio.tobytes()).hexdigest() == row.processed_waveform_sha256
    return audio[:, 0]


class ToneAudio(Dataset):
    def __init__(self, root, frame, mode, epoch=0):
        self.root, self.frame, self.mode, self.epoch = root, frame.reset_index(drop=True), mode, epoch

    def __len__(self):
        return len(self.frame) * (2 if self.mode == "train" else 1)

    def __getitem__(self, index):
        count = len(self.frame)
        row = self.frame.iloc[index % count]
        audio = read_audio(self.root, row)
        if self.mode == "noisy_validation":
            audio, _ = noisy_copy(audio, "validation|" + row.audio_path, snr_db=15)
        elif self.mode == "train" and index >= count:
            audio, _ = noisy_copy(audio, "train|" + row.audio_path, epoch=self.epoch)
        return audio, int(row.tone)


def collate(samples, processor):
    waveforms, labels = zip(*samples)
    normalized = processor(list(waveforms), sampling_rate=16000, padding=False,
                           truncation=False, return_attention_mask=False)
    inputs = processor.pad(normalized, padding=True, return_attention_mask=False, return_tensors="pt")
    return inputs["input_values"], torch.tensor(labels, dtype=torch.long)


def load_model(folder, device):
    model, info = AutoModelForAudioClassification.from_pretrained(
        folder, local_files_only=True, use_safetensors=True, output_loading_info=True)
    assert all(not info.get(key) for key in ["missing_keys", "unexpected_keys", "mismatched_keys", "error_msgs"])
    assert len(model.wav2vec2.encoder.layers) == 12 and model.config.num_labels == 6
    assert model.config.id2label == {i: str(i) for i in range(6)}
    assert model.config.feat_extract_norm == "group"
    model.requires_grad_(False)
    model.freeze_feature_encoder()
    for layer in model.wav2vec2.encoder.layers[8:]:
        layer.requires_grad_(True)
    model.projector.requires_grad_(True)
    model.classifier.requires_grad_(True)
    model.config.apply_spec_augment = False
    assert sum(p.numel() for p in model.parameters()) == 94570118
    assert sum(p.numel() for p in model.parameters() if p.requires_grad) == 28549894
    return model.to(device)


def evaluate(model, processor, root, frame, mode, device):
    data = ToneAudio(root, frame, mode)
    loader = DataLoader(data, batch_size=1, shuffle=False, num_workers=0,
                        collate_fn=lambda samples: collate(samples, processor))
    model.eval()
    loss_sum, scores = 0., []
    # FP32 untuk validation agar protokol konsisten dan pemilihan tidak bergantung AMP.
    with torch.inference_mode():
        for values, labels in tqdm(loader, desc=mode, mininterval=10):
            logits = model(input_values=values.to(device)).logits.float()
            assert torch.isfinite(logits).all()
            loss_sum += torch.nn.functional.cross_entropy(logits, labels.to(device)).item()
            scores.append(logits.softmax(-1)[0].cpu().numpy())
    scores = np.asarray(scores)
    truth, predicted = frame.tone.to_numpy(), scores.argmax(1)
    p, r, f1, _ = precision_recall_fscore_support(truth, predicted, labels=LABELS, average="macro", zero_division=0)
    metrics = {"loss": loss_sum / len(frame), "accuracy": float(accuracy_score(truth, predicted)),
               "macro_precision": float(p), "macro_recall": float(r), "macro_f1": float(f1)}
    predictions = frame[["audio_path", "tone", "speaker", "pinyin"]].copy()
    predictions = predictions.rename(columns={"tone": "true_tone"})
    predictions["predicted_tone"], predictions["confidence"] = predicted, scores.max(1)
    predictions["correct"] = truth == predicted
    for label in range(6):
        predictions[f"score_{label}"] = scores[:, label]
    return metrics, predictions


def save_evaluation(folder, metrics, predictions):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    save_json(folder / "metrics.json", metrics)
    predictions.to_csv(folder / "predictions.csv", index=False)
    predictions.loc[~predictions.correct].to_csv(folder / "misclassifications.csv", index=False)
    report = classification_report(predictions.true_tone, predictions.predicted_tone,
                                   labels=LABELS, output_dict=True, zero_division=0)
    pd.DataFrame(report).T.to_csv(folder / "classification_report.csv")
    cm = confusion_matrix(predictions.true_tone, predictions.predicted_tone, labels=ALL_LABELS)[:4]
    assert cm.sum() == len(predictions)
    pd.DataFrame(cm, index=LABELS, columns=[f"pred_{n}" for n in ALL_LABELS]).to_csv(folder / "confusion_matrix.csv")
    fig, ax = plt.subplots(figsize=(9, 4))
    ax.imshow(cm, cmap="Blues", aspect="auto")
    for i in range(4):
        for j in range(6):
            ax.text(j, i, str(cm[i, j]), ha="center", va="center",
                    color="white" if cm[i, j] > cm.max()/2 else "black")
    ax.set_xticks(range(6), ALL_LABELS); ax.set_yticks(range(4), LABELS)
    ax.set(xlabel="Prediksi", ylabel="Ground truth", title="M2 validation confusion matrix")
    fig.tight_layout(); fig.savefig(folder / "confusion_matrix.png", dpi=160); plt.close(fig)
    per_tone = pd.DataFrame({str(n): report[str(n)] for n in LABELS}).T
    ax = per_tone[["precision", "recall", "f1-score"]].plot.bar(figsize=(8, 4), ylim=(0, 1.15))
    ax.set(xlabel="Nada", ylabel="Skor", title="M2 performa setiap nada")
    ax.figure.tight_layout(); ax.figure.savefig(folder / "per_tone.png", dpi=160); plt.close(ax.figure)


def plot_history(history, folder):
    frame = pd.DataFrame(history)
    if frame.empty:
        return
    fig, axes = plt.subplots(1, 3, figsize=(15, 4))
    frame.plot(x="epoch", y=["train_loss", "validation_loss"], ax=axes[0], title="Loss")
    frame.plot(x="epoch", y=["train_accuracy", "validation_accuracy"], ax=axes[1], title="Accuracy")
    frame.plot(x="epoch", y="validation_macro_f1", ax=axes[2], title="Validation Macro F1")
    fig.tight_layout(); fig.savefig(Path(folder) / "training_curves.png", dpi=160); plt.close(fig)


def run_trial(root, m1_dir, output, train, validation, trial, policy, signature, device, precision):
    """Resume setelah batch tersimpan; tidak pernah mewarisi bobot trial lain."""
    folder = output / "trials" / trial["id"]
    folder.mkdir(parents=True, exist_ok=True)
    last_path, best_dir = folder / "last.pt", folder / "best"
    random.seed(42); np.random.seed(42); torch.manual_seed(42); torch.cuda.manual_seed_all(42)
    torch.backends.cudnn.benchmark = False
    torch.backends.cudnn.deterministic = True
    processor = AutoFeatureExtractor.from_pretrained(m1_dir, local_files_only=True)
    assert processor.sampling_rate == 16000 and not processor.return_attention_mask
    model = load_model(m1_dir, device)
    parameters = [p for p in model.parameters() if p.requires_grad]
    optimizer = torch.optim.AdamW(parameters, lr=trial["lr"], weight_decay=trial["weight_decay"])
    assert {id(p) for group in optimizer.param_groups for p in group["params"]} == {id(p) for p in parameters}
    scaler = torch.amp.GradScaler("cuda", enabled=precision == "fp16")
    dtype = {"fp16": torch.float16, "bf16": torch.bfloat16}.get(precision)
    history, best_f1, best_epoch, patience = [], -1., None, 0
    epoch, cursor, loss_sum, correct, seen = 1, 0, 0., 0, 0
    elapsed_before = 0.
    trial_signature = {"run": signature, "trial": trial, "precision": precision}
    if last_path.exists():
        state = torch.load(last_path, map_location="cpu", weights_only=False)  # hanya file buatan sendiri
        assert state["signature"] == trial_signature, "Konfigurasi/precision berubah; jangan resume diam-diam."
        model.load_state_dict(state["model"])
        optimizer.load_state_dict(state["optimizer"]); scaler.load_state_dict(state["scaler"])
        for values in optimizer.state.values():
            for key, tensor in values.items():
                if torch.is_tensor(tensor) and key != "step": values[key] = tensor.to(device)
        history, best_f1, best_epoch, patience = state["history"], state["best_f1"], state["best_epoch"], state["patience"]
        epoch, cursor, loss_sum, correct, seen = state["epoch"], state["cursor"], state["loss_sum"], state["correct"], state["seen"]
        elapsed_before = state["elapsed_seconds"]
        random.setstate(state["python_rng"]); np.random.set_state(state["numpy_rng"])
        torch.set_rng_state(state["torch_rng"]); torch.cuda.set_rng_state_all(state["cuda_rng"])
        del state
    started = time.perf_counter()

    def save_last():
        state = {"signature": trial_signature, "model": model.state_dict(), "optimizer": optimizer.state_dict(),
                 "scaler": scaler.state_dict(), "history": history, "best_f1": best_f1,
                 "best_epoch": best_epoch, "patience": patience, "epoch": epoch, "cursor": cursor,
                 "loss_sum": loss_sum, "correct": correct, "seen": seen,
                 "elapsed_seconds": elapsed_before + time.perf_counter() - started,
                 "python_rng": random.getstate(), "numpy_rng": np.random.get_state(),
                 "torch_rng": torch.get_rng_state(), "cuda_rng": torch.cuda.get_rng_state_all()}
        temporary = last_path.with_suffix(".pt.tmp")
        torch.save(state, temporary); temporary.replace(last_path)

    if not last_path.exists(): save_last()
    try:
        while epoch <= policy["max_epochs"] and patience < 3:
            data = ToneAudio(root, train, "train", epoch)
            order = torch.randperm(len(data), generator=torch.Generator().manual_seed(42 + epoch)).tolist()
            remaining = Subset(data, order[cursor * trial["batch_size"]:])
            loader = DataLoader(remaining, batch_size=trial["batch_size"], num_workers=0,
                                collate_fn=lambda samples: collate(samples, processor),
                                generator=torch.Generator().manual_seed(4200 + epoch))
            total = (len(data) + trial["batch_size"] - 1) // trial["batch_size"]
            model.train()
            bar = tqdm(loader, total=total, initial=cursor, desc=f"{trial['id']} epoch {epoch}", mininterval=10)
            for values, labels in bar:
                values, labels = values.to(device), labels.to(device)
                optimizer.zero_grad(set_to_none=True)
                context = torch.autocast("cuda", dtype=dtype) if dtype is not None else contextlib.nullcontext()
                with context:
                    logits = model(input_values=values).logits
                    loss = torch.nn.functional.cross_entropy(logits.float(), labels)
                if not torch.isfinite(loss): raise FloatingPointError("Loss non-finite; konfigurasi tidak diubah.")
                scaler.scale(loss).backward()
                assert all(p.grad is None for p in model.parameters() if not p.requires_grad)
                scaler.step(optimizer); scaler.update()
                cursor += 1; loss_sum += loss.item() * len(labels)
                correct += (logits.argmax(1) == labels).sum().item(); seen += len(labels)
                bar.set_postfix(loss=loss_sum / seen, accuracy=correct / seen, refresh=False)
                if cursor % 50 == 0: save_last()
            assert seen == len(data)
            save_last()  # jika validation terputus, tidak perlu training ulang epoch ini
            metrics, _ = evaluate(model, processor, root, validation, "clean", device)
            improved = metrics["macro_f1"] > best_f1
            if improved:
                best_f1, best_epoch, patience = metrics["macro_f1"], epoch, 0
                model.save_pretrained(best_dir, safe_serialization=True); processor.save_pretrained(best_dir)
            else: patience += 1
            history.append({"epoch": epoch, "train_loss": loss_sum / seen, "train_accuracy": correct / seen,
                            **{f"validation_{k}": v for k, v in metrics.items()}, "best_saved": improved})
            pd.DataFrame(history).to_csv(folder / "training_history.csv", index=False)
            plot_history(history, folder)
            epoch += 1; cursor, loss_sum, correct, seen = 0, 0., 0, 0
            save_last()
        del model, optimizer, parameters
        gc.collect(); torch.cuda.empty_cache()
        best = load_model(best_dir, device)
        clean, clean_predictions = evaluate(best, processor, root, validation, "clean", device)
        noisy, noisy_predictions = evaluate(best, processor, root, validation, "noisy_validation", device)
        save_evaluation(folder / "validation_clean", clean, clean_predictions)
        save_evaluation(folder / "validation_noisy", noisy, noisy_predictions)
        result = {**trial, "status": "completed", "best_epoch": best_epoch, "clean": clean, "noisy": noisy,
                  "signature": trial_signature, "epochs_completed": len(history),
                  "seconds": elapsed_before + time.perf_counter() - started}
        save_json(folder / "summary.json", result)
        return result
    except torch.cuda.OutOfMemoryError as error:
        result = {**trial, "status": "oom", "error": str(error), "signature": trial_signature}
        save_json(folder / "summary.json", result)
        print(f"{trial['id']}: CUDA OOM. Batch {trial['batch_size']} tetap dicatat; tidak diturunkan otomatis. "
              "Tutup proses GPU lain, gunakan GPU lebih besar, atau tinjau kandidat baru secara eksplisit. "
              "Resume memakai last.pt terakhir; maksimal 49 batch dapat diulang.")
        return result
    finally:
        # Objek training lokal dilepas ketika fungsi kembali; cache dibersihkan pemanggil.
        pass


def optimize(root, m1_dir, output, train, validation, policy, retry_oom=False, model_output=None):
    root, m1_dir, output = Path(root), Path(m1_dir), Path(output)
    model_output = Path(model_output) if model_output is not None else root / "models/M2"
    assert model_output.resolve() != m1_dir.resolve() and not model_output.resolve().is_relative_to(m1_dir.resolve())
    assert torch.cuda.is_available(), "CUDA wajib tersedia; perbaiki instalasi lalu restart kernel."
    assert output.resolve() != m1_dir.resolve() and not output.resolve().is_relative_to(m1_dir.resolve())
    output.mkdir(parents=True, exist_ok=True)
    device = torch.device("cuda:0")
    precision = policy["precision"]
    if precision == "auto": precision = "bf16" if torch.cuda.is_bf16_supported() else "fp16"
    assert precision in {"fp32", "fp16", "bf16"}
    if precision == "bf16": assert torch.cuda.is_bf16_supported()
    signature = {"m1_sha256": sha256(m1_dir / "model.safetensors"),
                 "m1_config_sha256": sha256(m1_dir / "config.json"),
                 "processor_sha256": sha256(m1_dir / "preprocessor_config.json"),
                 "train_sha256": sha256(root / "datasets/processed/train.csv"),
                 "validation_sha256": sha256(root / "datasets/processed/validation.csv"),
                 "policy": {**policy, "precision": precision}, "trials": TRIALS,
                 "implementation_sha256": sha256(Path(__file__))}
    assert policy["max_epochs"] == 6 and policy["seed"] == 42
    assert policy["train_snr_db"] == [10, 15, 20, 25] and policy["noisy_validation_snr_db"] == 15
    old = output / "run_configuration.json"
    if old.exists():
        previous = json.loads(old.read_text())
        assert previous["signature"] == signature, "Output berisi run berbeda; gunakan folder output lain."
        assert previous["precision_resolved"] == precision, "Precision resume berbeda; pilih mode tersimpan secara eksplisit."
    save_json(old, {"signature": signature, "precision_resolved": precision, "device": torch.cuda.get_device_name(0),
                    "vram_bytes": torch.cuda.get_device_properties(0).total_memory,
                    "torch_version": torch.__version__, "cuda": torch.version.cuda,
                    "selection": "highest clean validation Macro F1; earliest trial on ties"})
    # M1 adalah cadangan operasional, bukan eksperimen ablation baru. FP32 pada device yang sama.
    reference_dir = output / "m1_reference"
    if not (reference_dir / "clean/metrics.json").exists() or not (reference_dir / "noisy/metrics.json").exists():
        reference = load_model(m1_dir, device)
        processor = AutoFeatureExtractor.from_pretrained(m1_dir, local_files_only=True)
        for mode, name in [("clean", "clean"), ("noisy_validation", "noisy")]:
            metrics, predictions = evaluate(reference, processor, root, validation, mode, device)
            save_evaluation(reference_dir / name, metrics, predictions)
        del reference; gc.collect(); torch.cuda.empty_cache()
    results = []
    for trial in TRIALS:
        summary_path = output / "trials" / trial["id"] / "summary.json"
        result = json.loads(summary_path.read_text()) if summary_path.exists() else None
        expected = {"run": signature, "trial": trial, "precision": precision}
        if result is not None:
            assert result["signature"] == expected, "Trial tersimpan memakai konfigurasi berbeda."
        if result is None or (result["status"] == "oom" and retry_oom):
            try:
                result = run_trial(root, m1_dir, output, train, validation, trial, policy, signature, device, precision)
            except torch.cuda.OutOfMemoryError as error:
                result = {**trial, "status": "oom", "signature": expected, "error": str(error)}
                save_json(summary_path, result)
                print(f"{trial['id']}: OOM saat memuat model/evaluasi. Tidak mengubah batch/precision otomatis; periksa VRAM.")
        results.append(result)
        gc.collect(); torch.cuda.empty_cache()
        rows = [{**{k: item[k] for k in ["id", "lr", "batch_size", "weight_decay", "status"]},
                 "clean_macro_f1": item.get("clean", {}).get("macro_f1"),
                 "noisy_macro_f1": item.get("noisy", {}).get("macro_f1")} for item in results]
        pd.DataFrame(rows).to_csv(output / "tuning_results.csv", index=False)
    eligible = [item for item in results if item["status"] == "completed"]
    if not eligible: raise RuntimeError("Tidak ada trial selesai. Pertahankan M1; periksa laporan OOM.")
    winner = max(eligible, key=lambda item: item["clean"]["macro_f1"])
    import shutil
    source = output / "trials" / winner["id"] / "best"
    target = model_output
    target.mkdir(parents=True, exist_ok=True)
    for name in ["model.safetensors", "config.json", "preprocessor_config.json"]:
        shutil.copy2(source / name, target / name)
    reference_clean = json.loads((reference_dir / "clean/metrics.json").read_text())
    reference_noisy = json.loads((reference_dir / "noisy/metrics.json").read_text())
    improved = winner["clean"]["macro_f1"] > reference_clean["macro_f1"]
    selection = {"winning_trial": winner, "best_model": str(target.resolve()),
                 "m1_model": str(m1_dir.resolve()), "m1_clean": reference_clean, "m1_noisy": reference_noisy,
                 "recommended_model": "M2" if improved else "M1", "clean_macro_f1_improved": improved,
                 "requires_robustness_review": improved and winner["noisy"]["macro_f1"] < reference_noisy["macro_f1"],
                 "noisy_macro_f1_improved": winner["noisy"]["macro_f1"] > reference_noisy["macro_f1"],
                 "note": "Clean Macro F1 selects M2. Noisy validation is a separate robustness check; retain M1 if clean does not improve. Test set untouched."}
    save_json(output / "selection.json", selection)
    save_json(output / "best_hyperparameters.json", {k: winner[k] for k in ["lr", "batch_size", "weight_decay", "best_epoch"]})
    assert sha256(m1_dir / "model.safetensors") == signature["m1_sha256"]
    assert sha256(root / "datasets/processed/train.csv") == signature["train_sha256"]
    assert sha256(root / "datasets/processed/validation.csv") == signature["validation_sha256"]
    table = pd.DataFrame(rows)
    ax = table.set_index("id")[["clean_macro_f1", "noisy_macro_f1"]].plot.bar(ylim=(0, 1.1), figsize=(9, 4))
    ax.set(title="M2 tuning results: completed trials", ylabel="Macro F1")
    ax.figure.tight_layout(); ax.figure.savefig(output / "tuning_results.png", dpi=160); plt.close(ax.figure)
    return table, selection
