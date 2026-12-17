import sys
import types
from pathlib import Path

import pytest

API_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(API_DIR))

# Los modulos de OpenCV/ML se simulan: estas pruebas cubren la capa HTTP y de seguridad
_estado = {"prediccion": None}
sys.modules["getFace"] = types.SimpleNamespace(procesar_imagenes=lambda i, o: "ok")
sys.modules["getEntrenar"] = types.SimpleNamespace(train_model=lambda: "ok")
sys.modules["getComparaImagen"] = types.SimpleNamespace(
    predict_person=lambda path: _estado["prediccion"])

import main  # noqa: E402

TOKENS = {"token-ana": "ana@test.com", "token-bob": "bob@test.com", "token-raro": "../../etc"}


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
    monkeypatch.setattr(main, "predict_person", lambda path: _estado["prediccion"])
    return TestClient(main.app)


@pytest.fixture
def prediccion():
    def fijar(valor):
        _estado["prediccion"] = valor
    return fijar
