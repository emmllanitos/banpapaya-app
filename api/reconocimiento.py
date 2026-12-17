"""
Reconocimiento facial con los modelos YuNet y SFace de OpenCV.

1. YuNet encuentra el rostro y 5 puntos de referencia (ojos, nariz y comisuras).
2. SFace alinea el rostro con esos puntos y lo convierte en una "huella" de 128 números.
3. Al registrarse se guardan las huellas de las fotos del usuario.
4. Al ingresar se compara la huella de la foto solo con las de ese usuario (verificación 1 a 1).
   Si la similitud supera el umbral, es la misma persona.

Comparar huellas, y no píxeles, hace que el resultado dependa del rostro y no de la luz,
el fondo o la ropa; y una cara desconocida se rechaza en vez de confundirse con otro usuario.
"""
from pathlib import Path

import cv2
import numpy as np

MODEL_DIR = Path(__file__).resolve().parent / "modelos"
DETECTOR_PATH = MODEL_DIR / "face_detection_yunet_2023mar.onnx"
RECOGNIZER_PATH = MODEL_DIR / "face_recognition_sface_2021dec.onnx"

# Similitud mínima para considerar que es la misma persona. OpenCV sugiere 0.363 al comparar
# dos fotos; aquí se promedian las mejores coincidencias contra todo el registro, lo que sube
# los puntajes. Medido con fotos reales: otra persona <= 0.32, la misma persona >= 0.61.
THRESHOLD = 0.45
# Se promedian las mejores coincidencias para no depender de una sola foto del registro
TOP_MATCHES = 5
# Mínimo de fotos con rostro para aceptar un registro
MIN_FACES = 10
# Confianza mínima del detector para aceptar un rostro
MIN_DETECTION_SCORE = 0.8

_detector = None
_recognizer = None


class ModelsMissingError(RuntimeError):
    """Faltan los modelos: se descargan con `python descargar_modelos.py`."""


def _models():
    global _detector, _recognizer
    if _detector is None:
        if not (DETECTOR_PATH.is_file() and RECOGNIZER_PATH.is_file()):
            raise ModelsMissingError(
                "Faltan los modelos de reconocimiento facial. "
                "Ejecuta `python descargar_modelos.py` en la carpeta api.")
        # OpenCV 5 avisa que el backend no admite elegir dispositivo: no afecta el resultado
        cv2.utils.logging.setLogLevel(cv2.utils.logging.LOG_LEVEL_ERROR)
        _detector = cv2.FaceDetectorYN.create(
            str(DETECTOR_PATH), "", (320, 320), score_threshold=MIN_DETECTION_SCORE)
        _recognizer = cv2.FaceRecognizerSF.create(str(RECOGNIZER_PATH), "")
    return _detector, _recognizer


def decode_image(data: bytes) -> np.ndarray | None:
    """Convierte los bytes de un JPEG/PNG en imagen; None si no es una imagen válida."""
    return cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)


def face_embedding(image: np.ndarray) -> np.ndarray | None:
    """Huella normalizada (128 valores) del rostro más grande; None si no hay rostro."""
    detector, recognizer = _models()
    height, width = image.shape[:2]
    detector.setInputSize((width, height))
    _, faces = detector.detect(image)
    if faces is None or len(faces) == 0:
        return None
    face = max(faces, key=lambda f: f[2] * f[3])
    feature = recognizer.feature(recognizer.alignCrop(image, face)).ravel()
    return feature / np.linalg.norm(feature)


def similarity(embedding: np.ndarray, gallery: np.ndarray) -> float:
    """Promedio de las mejores similitudes coseno entre una huella y las del registro."""
    scores = np.sort(gallery @ embedding)[::-1]
    return float(scores[:TOP_MATCHES].mean())


def gallery_path(store_dir: str, email: str) -> Path:
    return Path(store_dir).resolve() / f"{email}.npy"


def has_gallery(store_dir: str, email: str) -> bool:
    return gallery_path(store_dir, email).is_file()


def build_gallery(photos_dir: Path, store_dir: str, email: str) -> int:
    """Calcula y guarda las huellas de las fotos de registro. Devuelve cuántas tenían rostro."""
    embeddings = []
    for photo in sorted(Path(photos_dir).glob("*.jpeg")):
        image = cv2.imread(str(photo))
        embedding = face_embedding(image) if image is not None else None
        if embedding is not None:
            embeddings.append(embedding)
    if len(embeddings) >= MIN_FACES:
        path = gallery_path(store_dir, email)
        path.parent.mkdir(parents=True, exist_ok=True)
        np.save(path, np.array(embeddings, dtype=np.float32))
    return len(embeddings)


def verify(store_dir: str, email: str, data: bytes) -> tuple[str, float | None]:
    """
    Compara la foto con el registro del usuario.
    Devuelve ("coincide" | "no_coincide" | "sin_rostro", similitud).
    """
    image = decode_image(data)
    embedding = face_embedding(image) if image is not None else None
    if embedding is None:
        return "sin_rostro", None
    score = similarity(embedding, np.load(gallery_path(store_dir, email)))
    return ("coincide" if score >= THRESHOLD else "no_coincide"), score


def index_missing(photos_root: str, store_dir: str) -> dict[str, int]:
    """Genera las huellas de los usuarios registrados que aún no las tienen."""
    done = {}
    root = Path(photos_root)
    if not root.is_dir():
        return done
    for folder in sorted(p for p in root.iterdir() if p.is_dir()):
        if not has_gallery(store_dir, folder.name):
            done[folder.name] = build_gallery(folder, store_dir, folder.name)
    return done
