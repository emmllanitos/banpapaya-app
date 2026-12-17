import sys
from pathlib import Path

import numpy as np
import pytest

API_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(API_DIR))

import main  # noqa: E402
import faces  # noqa: E402
import store as face_store  # noqa: E402

# El motor facial y Firestore se simulan: estas pruebas cubren la capa HTTP y de seguridad.
# El motor real se prueba en test_faces.py y el almacén en test_store.py
_estado = {"resultado": "match", "con_rostro": True, "verificado": None}

HUELLA = np.full(face_store.EMBEDDING_SIZE, 1 / np.sqrt(face_store.EMBEDDING_SIZE),
                 dtype=np.float32)


class MemoryStore:
    """Almacén de huellas en memoria, con la misma interfaz que FirestoreStore."""

    def __init__(self):
        self.data = {}
        self.disponible = True

    def _revisar(self):
        if not self.disponible:
            raise face_store.StoreUnavailableError("sin conexión")

    def exists(self, email):
        self._revisar()
        return email in self.data

    def load(self, email):
        self._revisar()
        return self.data.get(email)

    def save(self, email, embeddings):
        self._revisar()
        self.data[email] = np.asarray(embeddings, dtype=np.float32)


def _verify(gallery, data):
    _estado["verificado"] = gallery
    return _estado["resultado"], 0.9


def _embedding_from_bytes(data):
    return HUELLA if _estado["con_rostro"] else None


# eva inicia sesion (p. ej. con Google) pero nunca registro su rostro
TOKENS = {"token-ana": "ana@test.com", "token-bob": "bob@test.com",
          "token-eva": "eva@test.com", "token-raro": "../../etc"}
REGISTRADOS = ("ana@test.com", "bob@test.com")


def _verificar_token(token, request, audience=None):
    assert audience == main.FIREBASE_PROJECT_ID
    if token not in TOKENS:
        raise ValueError("firma invalida")
    return {"email": TOKENS[token]}


@pytest.fixture
def memoria():
    # ana y bob ya registraron su rostro; cada uno con una huella distinta para distinguirlos
    almacen = MemoryStore()
    for i, email in enumerate(REGISTRADOS, start=1):
        almacen.data[email] = np.full((faces.MIN_FACES, face_store.EMBEDDING_SIZE), i,
                                      dtype=np.float32)
    return almacen


@pytest.fixture
def client(tmp_path, monkeypatch, memoria):
    from fastapi.testclient import TestClient
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(main.id_token, "verify_firebase_token", _verificar_token)
    monkeypatch.setattr(faces, "verify", _verify)
    monkeypatch.setattr(faces, "embedding_from_bytes", _embedding_from_bytes)
    monkeypatch.setattr(faces, "load_models", lambda: None)
    monkeypatch.setattr(main, "store", memoria)
    # Cada prueba empieza sin intentos fallidos acumulados
    monkeypatch.setattr(main, "attempts", main.AttemptLimiter(
        main.MAX_FAILED_ATTEMPTS, main.LOCKOUT_SECONDS))
    _estado.update(resultado="match", con_rostro=True, verificado=None)
    return TestClient(main.app)


@pytest.fixture
def estado():
    return _estado
