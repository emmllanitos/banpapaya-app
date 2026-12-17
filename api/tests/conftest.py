import sys
import types
from pathlib import Path

import pytest

API_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(API_DIR))

# Los modulos de OpenCV/ML se simulan: estas pruebas cubren la capa HTTP y de seguridad
_estado = {"prediccion": None, "hay_rostro": True, "ruta_predicha": None}


def _procesar_imagenes(input_dir, output_dir):
    """Simula getFace: crea processed_<archivo> por cada foto si "detecta" un rostro."""
    if _estado["hay_rostro"]:
        for foto in Path(input_dir).glob("*/*"):
            destino = Path(output_dir) / foto.parent.name
            destino.mkdir(parents=True, exist_ok=True)
            (destino / f"processed_{foto.name}").write_bytes(b"rostro")
    return "ok"


def _predict_person(path):
    _estado["ruta_predicha"] = path
    return _estado["prediccion"]


sys.modules["getFace"] = types.SimpleNamespace(procesar_imagenes=_procesar_imagenes)
sys.modules["getEntrenar"] = types.SimpleNamespace(train_model=lambda: "ok")
sys.modules["getComparaImagen"] = types.SimpleNamespace(
    predict_person=_predict_person)

import main  # noqa: E402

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
    monkeypatch.setattr(main, "predict_person", _predict_person)
    _estado.update(prediccion=None, hay_rostro=True, ruta_predicha=None)
    # ana y bob ya registraron su rostro (hay recortes con los que se entreno el modelo)
    for email in REGISTRADOS:
        carpeta = tmp_path / "imgProcesadas" / email
        carpeta.mkdir(parents=True)
        (carpeta / "processed_imagen_1.jpeg").write_bytes(b"rostro")
    return TestClient(main.app)


@pytest.fixture
def estado():
    return _estado


@pytest.fixture
def prediccion():
    def fijar(valor):
        _estado["prediccion"] = valor
    return fijar
