"""
Reconocimiento facial con los modelos YuNet y SFace de OpenCV.

1. YuNet encuentra el rostro y 5 puntos de referencia (ojos, nariz y comisuras).
2. SFace alinea el rostro con esos puntos y lo convierte en una "huella" de 128 números.
3. Al registrarse se guardan las huellas de las fotos del usuario (las fotos no se guardan).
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
    """Faltan los modelos: se descargan con `python download_models.py`."""


def load_models():
    global _detector, _recognizer
    if _detector is None:
        if not (DETECTOR_PATH.is_file() and RECOGNIZER_PATH.is_file()):
            raise ModelsMissingError(
                "Faltan los modelos de reconocimiento facial. "
                "Ejecuta `python download_models.py` en la carpeta api.")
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
    detector, recognizer = load_models()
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


def embedding_from_bytes(data: bytes) -> np.ndarray | None:
    """Huella del rostro de una foto JPEG/PNG; None si no es imagen o no tiene rostro."""
    image = decode_image(data)
    return face_embedding(image) if image is not None else None


def verify(gallery: np.ndarray, data: bytes) -> tuple[str, float | None]:
    """
    Compara la foto con las huellas registradas del usuario.
    Devuelve ("match" | "no_match" | "no_face", similitud).
    """
    embedding = embedding_from_bytes(data)
    if embedding is None:
        return "no_face", None
    score = similarity(embedding, gallery)
    return ("match" if score >= THRESHOLD else "no_match"), score
