import numpy as np
import pytest

import reconocimiento as r

MODELOS = r.DETECTOR_PATH.is_file() and r.RECOGNIZER_PATH.is_file()
con_modelos = pytest.mark.skipif(not MODELOS, reason="ejecuta python descargar_modelos.py")


def huella(*valores):
    v = np.array(valores, dtype=np.float32)
    return v / np.linalg.norm(v)


def test_similitud_promedia_las_mejores_coincidencias(monkeypatch):
    monkeypatch.setattr(r, "TOP_MATCHES", 2)
    galeria = np.array([huella(1, 0), huella(0, 1), huella(1, 1)])
    # Con (1, 0): similitudes 1.0, 0.0 y 0.707 -> promedio de las 2 mejores
    assert r.similarity(huella(1, 0), galeria) == pytest.approx((1 + 0.7071) / 2, abs=1e-3)


def test_verifica_contra_la_galeria_del_usuario(tmp_path, monkeypatch):
    np.save(tmp_path / "ana@test.com.npy", np.array([huella(1, 0)] * 5))
    monkeypatch.setattr(r, "decode_image", lambda data: "imagen")

    monkeypatch.setattr(r, "face_embedding", lambda image: huella(1, 0.1))
    assert r.verify(str(tmp_path), "ana@test.com", b"x")[0] == "coincide"

    monkeypatch.setattr(r, "face_embedding", lambda image: huella(0, 1))
    assert r.verify(str(tmp_path), "ana@test.com", b"x")[0] == "no_coincide"

    monkeypatch.setattr(r, "face_embedding", lambda image: None)
    assert r.verify(str(tmp_path), "ana@test.com", b"x") == ("sin_rostro", None)


def test_sin_fotos_suficientes_no_guarda_galeria(tmp_path, monkeypatch):
    fotos = tmp_path / "fotos"
    fotos.mkdir()
    for i in range(r.MIN_FACES - 1):
        (fotos / f"imagen_{i}.jpeg").write_bytes(b"")
    monkeypatch.setattr(r.cv2, "imread", lambda path: "imagen")
    monkeypatch.setattr(r, "face_embedding", lambda image: huella(1, 0))
    assert r.build_gallery(fotos, str(tmp_path / "rostros"), "ana@test.com") == r.MIN_FACES - 1
    assert not r.has_gallery(str(tmp_path / "rostros"), "ana@test.com")


def test_indexa_usuarios_sin_huellas(tmp_path, monkeypatch):
    (tmp_path / "images" / "ana@test.com").mkdir(parents=True)
    (tmp_path / "images" / "bob@test.com").mkdir(parents=True)
    store = tmp_path / "rostros"
    store.mkdir()
    np.save(store / "bob@test.com.npy", np.zeros((1, 2)))
    monkeypatch.setattr(r, "build_gallery", lambda folder, store_dir, email: 42)
    assert r.index_missing(str(tmp_path / "images"), str(store)) == {"ana@test.com": 42}


@con_modelos
def test_imagen_sin_rostro():
    gris = np.full((240, 320, 3), 128, dtype=np.uint8)
    assert r.face_embedding(gris) is None


@con_modelos
def test_bytes_que_no_son_imagen():
    assert r.decode_image(b"no es una imagen") is None
