"""
Dónde se guardan las huellas faciales de cada usuario.

- Firestore (por defecto): un documento por usuario en la colección `faces`, así el registro
  sirve en cualquier copia del proyecto. La API entra con las credenciales de Google del
  entorno (`gcloud auth application-default login`), sin archivos de llave.
- Local (`FACE_STORE=local`): un archivo .npy por usuario, para trabajar sin internet.

Solo se guardan huellas (128 números por foto), nunca fotos.
"""
import logging
import os
from pathlib import Path

import numpy as np

logger = logging.getLogger("banpapaya")

COLLECTION = "faces"
EMBEDDING_SIZE = 128
# Las huellas se guardan como float32 little-endian: 100 fotos ocupan unos 50 KB
_DTYPE = np.dtype("<f4")
# Segundos máximos de espera por Firestore antes de responder que no está disponible
TIMEOUT_SECONDS = 10


class StoreUnavailableError(RuntimeError):
    """No se pudo leer o guardar en el almacén de huellas."""


def _as_embeddings(embeddings) -> np.ndarray:
    array = np.asarray(embeddings, dtype=_DTYPE)
    if array.ndim != 2 or array.shape[1] != EMBEDDING_SIZE or len(array) == 0:
        raise ValueError(f"Se esperaban huellas de {EMBEDDING_SIZE} valores")
    return array


class LocalStore:
    """Huellas en archivos .npy dentro de una carpeta."""

    def __init__(self, directory: str | Path):
        self.directory = Path(directory).resolve()

    def _path(self, email: str) -> Path:
        path = (self.directory / f"{email}.npy").resolve()
        if path.parent != self.directory:
            raise ValueError("Ruta inválida")
        return path

    def exists(self, email: str) -> bool:
        return self._path(email).is_file()

    def load(self, email: str) -> np.ndarray | None:
        path = self._path(email)
        return np.load(path) if path.is_file() else None

    def save(self, email: str, embeddings) -> None:
        path = self._path(email)
        path.parent.mkdir(parents=True, exist_ok=True)
        np.save(path, _as_embeddings(embeddings))


class FirestoreStore:
    """Huellas en Firestore: documento `faces/{email}` con las huellas en binario."""

    def __init__(self, project_id: str, client=None):
        self.project_id = project_id
        self._client = client

    def _document(self, email: str):
        if self._client is None:
            from google.cloud import firestore
            self._client = firestore.Client(project=self.project_id)
        return self._client.collection(COLLECTION).document(email)

    def _call(self, action: str, operation):
        try:
            return operation()
        except Exception as error:
            # Sin credenciales, sin red o sin permisos: no se expone el detalle al cliente
            logger.error("Firestore no respondió al %s: %s", action, error)
            raise StoreUnavailableError(action) from error

    def exists(self, email: str) -> bool:
        return self._call("consultar", lambda: self._document(email).get(
            field_paths=["count"], timeout=TIMEOUT_SECONDS).exists)

    def load(self, email: str) -> np.ndarray | None:
        snapshot = self._call("leer", lambda: self._document(email).get(
            timeout=TIMEOUT_SECONDS))
        if not snapshot.exists:
            return None
        data = snapshot.to_dict()
        return np.frombuffer(data["embeddings"], dtype=_DTYPE).reshape(
            data["count"], EMBEDDING_SIZE)

    def save(self, email: str, embeddings) -> None:
        array = _as_embeddings(embeddings)

        def write():
            from google.cloud import firestore
            self._document(email).set({
                "embeddings": array.tobytes(),
                "count": len(array),
                "model": "sface_2021dec",
                "updated_at": firestore.SERVER_TIMESTAMP,
            }, timeout=TIMEOUT_SECONDS)

        self._call("guardar", write)


def from_env(project_id: str):
    """Almacén elegido con FACE_STORE: `firestore` (por defecto) o `local`."""
    kind = os.getenv("FACE_STORE", "firestore").strip().lower()
    if kind == "local":
        return LocalStore(os.getenv("FACE_STORE_DIR", "./rostros"))
    if kind == "firestore":
        return FirestoreStore(project_id)
    raise ValueError(f"FACE_STORE debe ser 'firestore' o 'local', no '{kind}'")
