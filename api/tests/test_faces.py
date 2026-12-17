import numpy as np
import pytest

import faces as r

MODELOS = r.DETECTOR_PATH.is_file() and r.RECOGNIZER_PATH.is_file()
con_modelos = pytest.mark.skipif(not MODELOS, reason="ejecuta python download_models.py")


def huella(*valores):
    v = np.array(valores, dtype=np.float32)
    return v / np.linalg.norm(v)


def test_similitud_promedia_las_mejores_coincidencias(monkeypatch):
    monkeypatch.setattr(r, "TOP_MATCHES", 2)
    galeria = np.array([huella(1, 0), huella(0, 1), huella(1, 1)])
    # Con (1, 0): similitudes 1.0, 0.0 y 0.707 -> promedio de las 2 mejores
    assert r.similarity(huella(1, 0), galeria) == pytest.approx((1 + 0.7071) / 2, abs=1e-3)


def test_verifica_contra_las_huellas_del_usuario(monkeypatch):
    galeria = np.array([huella(1, 0)] * 5)

    monkeypatch.setattr(r, "embedding_from_bytes", lambda data: huella(1, 0.1))
    assert r.verify(galeria, b"x")[0] == "match"

    monkeypatch.setattr(r, "embedding_from_bytes", lambda data: huella(0, 1))
    assert r.verify(galeria, b"x")[0] == "no_match"

    monkeypatch.setattr(r, "embedding_from_bytes", lambda data: None)
    assert r.verify(galeria, b"x") == ("no_face", None)


def test_bytes_invalidos_no_dan_huella(monkeypatch):
    monkeypatch.setattr(r, "face_embedding", lambda image: pytest.fail("no debe llamarse"))
    assert r.embedding_from_bytes(b"no es una imagen") is None


@con_modelos
def test_imagen_sin_rostro():
    gris = np.full((240, 320, 3), 128, dtype=np.uint8)
    assert r.face_embedding(gris) is None


@con_modelos
def test_bytes_que_no_son_imagen():
    assert r.decode_image(b"no es una imagen") is None
