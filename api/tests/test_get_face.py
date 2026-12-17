import importlib.util

import numpy as np
import pytest

from conftest import API_DIR


@pytest.fixture
def get_face(tmp_path, monkeypatch):
    # getFace procesa ./images al importarse: se carga en una carpeta vacia
    (tmp_path / "images").mkdir()
    monkeypatch.chdir(tmp_path)
    spec = importlib.util.spec_from_file_location("getFace_real", API_DIR / "getFace.py")
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


def test_rostro_normalizado_tiene_tamano_fijo(get_face):
    rostro = np.random.default_rng(0).integers(0, 256, (180, 160), dtype=np.uint8)
    assert get_face.normalizar_rostro(rostro).shape == get_face.FACE_SIZE


def test_misma_cara_con_distinta_luz_queda_casi_igual(get_face):
    # Degradado con textura: una "cara" sintetica con detalle
    base = np.tile(np.linspace(40, 200, 200), (200, 1))
    base += np.random.default_rng(1).normal(0, 10, base.shape)
    oscura = np.clip(base * 0.55, 0, 255).astype(np.uint8)
    clara = np.clip(base * 1.15 + 20, 0, 255).astype(np.uint8)

    sin_normalizar = np.abs(oscura.astype(int) - clara.astype(int)).mean()
    a = get_face.normalizar_rostro(oscura).astype(int)
    b = get_face.normalizar_rostro(clara).astype(int)
    normalizada = np.abs(a - b).mean()

    assert sin_normalizar > 50
    assert normalizada < sin_normalizar / 5
