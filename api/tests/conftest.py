import sys
from pathlib import Path

import pytest

API_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(API_DIR))

import main  # noqa: E402
import faces  # noqa: E402

# El motor facial se simula: estas pruebas cubren la capa HTTP y de seguridad.
# El motor real se prueba en test_faces.py
_estado = {"resultado": "match", "rostros": 100, "verificado": None}


def _verify(store_dir, email, data):
    _estado["verificado"] = email
    return _estado["resultado"], 0.9


def _build_gallery(photos_dir, store_dir, email):
    if _estado["rostros"] >= faces.MIN_FACES:
        path = faces.gallery_path(store_dir, email)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"huellas")
    return _estado["rostros"]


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
def client(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient
    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(main.id_token, "verify_firebase_token", _verificar_token)
    monkeypatch.setattr(faces, "verify", _verify)
    monkeypatch.setattr(faces, "build_gallery", _build_gallery)
    # Cada prueba empieza sin intentos fallidos acumulados
    monkeypatch.setattr(main, "attempts", main.AttemptLimiter(
        main.MAX_FAILED_ATTEMPTS, main.LOCKOUT_SECONDS))
    _estado.update(resultado="match", rostros=100, verificado=None)
    # ana y bob ya registraron su rostro (tienen huellas guardadas)
    for email in REGISTRADOS:
        path = faces.gallery_path(main.EMBEDDINGS_DIR, email)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"huellas")
    return TestClient(main.app)


@pytest.fixture
def estado():
    return _estado
