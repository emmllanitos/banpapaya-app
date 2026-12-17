import numpy as np
import pytest

import store as face_store
import upload_faces

D = face_store.EMBEDDING_SIZE


def huellas(n, valor=0.5):
    return np.full((n, D), valor, dtype=np.float32)


class FakeSnapshot:
    def __init__(self, data):
        self._data = data
        self.exists = data is not None

    def to_dict(self):
        return dict(self._data)


class FakeDocument:
    def __init__(self, docs, key):
        self.docs, self.key = docs, key

    def get(self, field_paths=None, timeout=None):
        assert timeout == face_store.TIMEOUT_SECONDS
        return FakeSnapshot(self.docs.get(self.key))

    def set(self, data, timeout=None):
        assert timeout == face_store.TIMEOUT_SECONDS
        self.docs[self.key] = data


class FakeFirestore:
    """Imita lo que usa FirestoreStore del cliente de google-cloud-firestore."""

    def __init__(self):
        self.docs = {}

    def collection(self, name):
        assert name == face_store.COLLECTION
        return self

    def document(self, key):
        return FakeDocument(self.docs, key)


class BrokenFirestore:
    def collection(self, name):
        raise RuntimeError("Your default credentials were not found")


def test_firestore_guarda_y_lee_huellas():
    cliente = FakeFirestore()
    almacen = face_store.FirestoreStore("proyecto", client=cliente)
    assert not almacen.exists("ana@test.com")
    assert almacen.load("ana@test.com") is None

    original = np.random.default_rng(1).random((100, D), dtype=np.float32)
    almacen.save("ana@test.com", original)

    doc = cliente.docs["ana@test.com"]
    assert doc["count"] == 100
    assert isinstance(doc["embeddings"], bytes) and len(doc["embeddings"]) == 100 * D * 4
    assert "foto" not in str(doc.keys()).lower()  # solo huellas
    assert almacen.exists("ana@test.com")
    assert np.array_equal(almacen.load("ana@test.com"), original)


def test_firestore_caido_no_expone_el_detalle(caplog):
    almacen = face_store.FirestoreStore("proyecto", client=BrokenFirestore())
    for operacion in (lambda: almacen.exists("a@b.co"), lambda: almacen.load("a@b.co"),
                      lambda: almacen.save("a@b.co", huellas(10))):
        with pytest.raises(face_store.StoreUnavailableError) as error:
            operacion()
        assert "credentials" not in str(error.value)
    assert "credentials" in caplog.text  # el detalle queda en el log del servidor


def test_rechaza_huellas_con_forma_incorrecta():
    almacen = face_store.FirestoreStore("proyecto", client=FakeFirestore())
    for malas in (np.zeros((0, D)), np.zeros((5, 64)), np.zeros(D)):
        with pytest.raises(ValueError):
            almacen.save("ana@test.com", malas)


def test_almacen_local(tmp_path):
    almacen = face_store.LocalStore(tmp_path)
    assert not almacen.exists("ana@test.com")
    almacen.save("ana@test.com", huellas(12))
    assert almacen.exists("ana@test.com")
    assert almacen.load("ana@test.com").shape == (12, D)
    with pytest.raises(ValueError):
        almacen.save("../fuera", huellas(12))


def test_elige_el_almacen_por_variable_de_entorno(monkeypatch, tmp_path):
    monkeypatch.delenv("FACE_STORE", raising=False)
    assert isinstance(face_store.from_env("p"), face_store.FirestoreStore)
    monkeypatch.setenv("FACE_STORE", "local")
    monkeypatch.setenv("FACE_STORE_DIR", str(tmp_path))
    assert face_store.from_env("p").directory == tmp_path.resolve()
    monkeypatch.setenv("FACE_STORE", "otro")
    with pytest.raises(ValueError):
        face_store.from_env("p")


def test_subir_huellas_locales(tmp_path, monkeypatch):
    rostros, fotos = tmp_path / "rostros", tmp_path / "images"
    rostros.mkdir()
    np.save(rostros / "ana@test.com.npy", huellas(100))
    np.save(rostros / "bob@test.com.npy", huellas(100))
    # cata solo tiene fotos (se calculan sus huellas); dani tiene muy pocas con rostro
    (fotos / "cata@test.com").mkdir(parents=True)
    (fotos / "dani@test.com").mkdir(parents=True)
    for i in range(15):
        (fotos / "cata@test.com" / f"imagen_{i}.jpeg").write_bytes(b"cata")
    (fotos / "dani@test.com" / "imagen_0.jpeg").write_bytes(b"dani")
    monkeypatch.setattr(upload_faces.faces, "embedding_from_bytes",
                        lambda data: huellas(1)[0] if data == b"cata" else None)

    destino = face_store.FirestoreStore("proyecto", client=FakeFirestore())
    destino.save("bob@test.com", huellas(10))  # bob ya estaba en Firestore

    resultado = upload_faces.migrate(destino, rostros, fotos)
    assert resultado == {
        "ana@test.com": "subidas 100 huellas",
        "bob@test.com": "ya estaba",
        "cata@test.com": "subidas 15 huellas",
        "dani@test.com": "sin rostros suficientes",
    }
    assert len(destino.load("bob@test.com")) == 10
    upload_faces.migrate(destino, rostros, fotos, force=True)
    assert len(destino.load("bob@test.com")) == 100
