"""
Descarga los modelos de OpenCV Zoo que usa el reconocimiento facial:

- YuNet: detecta el rostro y 5 puntos de referencia (ojos, nariz, boca)
- SFace: convierte el rostro alineado en una huella de 128 números

Cada archivo se verifica con la huella SHA-256 que publica el repositorio oficial.
Uso (desde la carpeta api):  python descargar_modelos.py
"""
import hashlib
import re
import sys
import urllib.request
from pathlib import Path

MODEL_DIR = Path(__file__).resolve().parent / "modelos"
REPO = "opencv/opencv_zoo"
MODELS = [
    "models/face_detection_yunet/face_detection_yunet_2023mar.onnx",
    "models/face_recognition_sface/face_recognition_sface_2021dec.onnx",
]


def fetch(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=120) as response:
        return response.read()


def expected_hash(path: str) -> tuple[str, int]:
    """Los modelos están en Git LFS: el puntero trae su SHA-256 y su tamaño."""
    pointer = fetch(f"https://raw.githubusercontent.com/{REPO}/main/{path}").decode()
    sha = re.search(r"oid sha256:([0-9a-f]{64})", pointer)
    size = re.search(r"size (\d+)", pointer)
    if not sha or not size:
        raise RuntimeError(f"No se encontró la huella de {path}")
    return sha.group(1), int(size.group(1))


def download(path: str) -> Path:
    target = MODEL_DIR / Path(path).name
    sha, size = expected_hash(path)
    if target.is_file() and hashlib.sha256(target.read_bytes()).hexdigest() == sha:
        print(f"Ya está: {target.name}")
        return target
    print(f"Descargando {target.name} ({size / 1e6:.1f} MB)...")
    data = fetch(f"https://media.githubusercontent.com/media/{REPO}/main/{path}")
    if len(data) != size or hashlib.sha256(data).hexdigest() != sha:
        raise RuntimeError(f"{target.name} no coincide con la huella publicada; no se guardó")
    MODEL_DIR.mkdir(exist_ok=True)
    target.write_bytes(data)
    print(f"Verificado: {target.name}")
    return target


if __name__ == "__main__":
    try:
        for model in MODELS:
            download(model)
    except Exception as error:  # noqa: BLE001 - se informa y se sale con error
        sys.exit(f"Error: {error}")
