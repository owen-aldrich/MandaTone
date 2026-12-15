
from pathlib import Path
import pandas as pd
import soundfile as sf
import numpy as np
from scipy.signal import resample_poly
from math import gcd

PROJECT_DIR = Path(__file__).resolve().parent

MANIFEST = (
    PROJECT_DIR
    / "datasets"
    / "processed"
    / "toneperfect_manifest.csv"
)

OUTPUT_DIR = (
    PROJECT_DIR
    / "datasets"
    / "processed"
    / "toneperfect"
    / "audio"
)

OUTPUT_MANIFEST = (
    PROJECT_DIR
    / "datasets"
    / "processed"
    / "toneperfect_manifest_wav.csv"
)

TARGET_SR = 16000

def convert_audio(source_path, output_path):
    audio, sample_rate = sf.read(
        str(source_path),
        dtype="float32",
        always_2d=True
    )

    # Stereo menjadi mono
    audio = audio.mean(axis=1)

    # Resampling ke 16 kHz
    if sample_rate != TARGET_SR:
        divisor = gcd(sample_rate, TARGET_SR)
        audio = resample_poly(
            audio,
            TARGET_SR // divisor,
            sample_rate // divisor
        )

    output_path.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    sf.write(
        str(output_path),
        audio,
        TARGET_SR,
        subtype="PCM_16"
    )

def main():
    if not MANIFEST.exists():
        raise FileNotFoundError(
            f"Manifest tidak ditemukan: {MANIFEST}"
        )

    df = pd.read_csv(MANIFEST)

    required = {
        "audio_path",
        "filename",
        "tone",
        "speaker"
    }

    missing = required - set(df.columns)
    if missing:
        raise ValueError(
            f"Kolom manifest tidak lengkap: {missing}"
        )

    results = []
    errors = []

    for index, row in df.iterrows():
        source = PROJECT_DIR / Path(row["audio_path"])

        speaker = str(row["speaker"])
        filename = Path(str(row["filename"])).stem

        destination = (
            OUTPUT_DIR / speaker / f"{filename}.wav"
        )

        try:
            if not source.is_file():
                raise FileNotFoundError(source)

            if not destination.exists():
                convert_audio(source, destination)

            results.append(
                destination.relative_to(
                    PROJECT_DIR
                ).as_posix()
            )

        except Exception as exc:
            results.append(None)
            errors.append({
                "filename": row["filename"],
                "error": str(exc)
            })

        if (index + 1) % 500 == 0:
            print(
                f"Progress: {index + 1}/{len(df)}"
            )

    df["audio_path"] = results

    # Simpan manifest baru, jangan menimpa dataset lama
    df.to_csv(OUTPUT_MANIFEST, index=False)

    print("\nKonversi selesai")
    print("Total data:", len(df))
    print("Berhasil:", sum(p is not None for p in results))
    print("Gagal:", len(errors))
    print("Manifest:", OUTPUT_MANIFEST)

    if errors:
        error_path = (
            PROJECT_DIR
            / "datasets"
            / "processed"
            / "toneperfect_conversion_errors.csv"
        )
        pd.DataFrame(errors).to_csv(
            error_path,
            index=False
        )
        print("Log error:", error_path)

if __name__ == "__main__":
    main()
