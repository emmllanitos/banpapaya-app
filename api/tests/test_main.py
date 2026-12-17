import numpy as np

import faces
import main

JPEG = ("foto.jpeg", b"\xff\xd8\xff" + b"0" * 100, "image/jpeg")


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_registro_sin_token(client):
    assert client.post("/api/face/register", files=[("files", JPEG)]).status_code == 401


def test_registro_token_invalido(client):
    r = client.post("/api/face/register", files=[("files", JPEG)], headers=auth("falso"))
    assert r.status_code == 401


def test_email_del_token_invalido(client):
    r = client.post("/api/face/register", files=[("files", JPEG)], headers=auth("token-raro"))
    assert r.status_code == 401


def test_registro_guarda_huellas_y_no_fotos(client, memoria, tmp_path):
    r = client.post("/api/face/register", files=[("files", JPEG)] * 20, headers=auth("token-eva"))
    assert r.status_code == 200
    assert memoria.data["eva@test.com"].shape == (20, 128)
    assert not list(tmp_path.rglob("*"))  # no se escribe ningún archivo


def test_registro_reemplaza_las_huellas_anteriores(client, memoria):
    assert len(memoria.data["ana@test.com"]) == faces.MIN_FACES
    r = client.post("/api/face/register", files=[("files", JPEG)] * 30, headers=auth("token-ana"))
    assert r.status_code == 200
    assert len(memoria.data["ana@test.com"]) == 30
    assert len(memoria.data["bob@test.com"]) == faces.MIN_FACES  # los demás no cambian


def test_nombre_de_archivo_malicioso_no_se_usa(client, tmp_path):
    malicioso = ("../../../evil.py", b"\xff\xd8\xff", "image/jpeg")
    r = client.post("/api/face/register", files=[("files", malicioso)] * faces.MIN_FACES,
                    headers=auth("token-ana"))
    assert r.status_code == 200
    assert not list(tmp_path.parent.glob("evil.py"))
    assert not list(tmp_path.rglob("evil.py"))


def test_rechaza_tipo_no_permitido(client):
    exe = ("a.exe", b"MZ", "application/x-msdownload")
    r = client.post("/api/face/register", files=[("files", exe)], headers=auth("token-ana"))
    assert r.status_code == 400


def test_rechaza_imagen_grande(client):
    grande = ("g.jpeg", b"0" * (main.MAX_FILE_BYTES + 1), "image/jpeg")
    r = client.post("/api/face/register", files=[("files", grande)], headers=auth("token-ana"))
    assert r.status_code == 413


def test_limite_de_imagenes(client):
    ok = client.post("/api/face/register", files=[("files", JPEG)] * main.MAX_FILES,
                     headers=auth("token-ana"))
    assert ok.status_code == 200
    exceso = client.post("/api/face/register", files=[("files", JPEG)] * (main.MAX_FILES + 1),
                         headers=auth("token-ana"))
    assert exceso.status_code == 400


def test_registro_con_pocos_rostros(client, estado):
    estado["con_rostro"] = False
    r = client.post("/api/face/register", files=[("files", JPEG)] * 20, headers=auth("token-eva"))
    assert r.status_code == 422
    assert r.json() == {"detail": "too_few_faces"}
    assert client.get("/api/face/status", headers=auth("token-eva")).json() == {"registered": False}


def test_registro_habilita_el_ingreso(client):
    assert client.get("/api/face/status", headers=auth("token-eva")).json() == {"registered": False}
    r = client.post("/api/face/register", files=[("files", JPEG)] * 20, headers=auth("token-eva"))
    assert r.status_code == 200
    assert client.get("/api/face/status", headers=auth("token-eva")).json() == {"registered": True}


def test_login_rostro_coincide(client, estado, memoria):
    r = client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-ana"))
    assert r.json() == {"status": "success"}
    assert np.array_equal(estado["verificado"], memoria.data["ana@test.com"])


def test_login_no_guarda_la_foto(client, tmp_path):
    client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-ana"))
    assert not list(tmp_path.rglob("*"))


def test_login_sin_rostro_detectado(client, estado):
    estado["resultado"] = "no_face"
    r = client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-ana"))
    assert r.json() == {"status": "error", "detail": "no_face"}


def test_login_compara_con_el_usuario_del_token(client, estado, memoria):
    # Aunque el formulario diga ana, se compara con las huellas de bob (dueno del token)
    estado["resultado"] = "no_match"
    r = client.post("/api/face/verify", files={"file": JPEG},
                    data={"email": "ana@test.com"}, headers=auth("token-bob"))
    assert r.json() == {"status": "error"}
    assert np.array_equal(estado["verificado"], memoria.data["bob@test.com"])


def test_login_sin_rostro_registrado(client, estado):
    r = client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-eva"))
    assert r.json() == {"status": "error", "detail": "not_registered"}
    assert estado["verificado"] is None


def test_estado_del_rostro(client):
    assert client.get("/api/face/status", headers=auth("token-ana")).json() == {"registered": True}
    assert client.get("/api/face/status", headers=auth("token-eva")).json() == {"registered": False}
    assert client.get("/api/face/status").status_code == 401


def test_error_interno_no_se_expone(client, monkeypatch):
    def falla(gallery, data):
        raise RuntimeError("detalle secreto")
    monkeypatch.setattr(main.faces, "verify", falla)
    r = client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-ana"))
    assert r.status_code == 500
    assert "secreto" not in r.text


def test_almacen_no_disponible(client, memoria):
    memoria.disponible = False
    peticiones = [
        client.get("/api/face/status", headers=auth("token-ana")),
        client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-ana")),
        client.post("/api/face/register", files=[("files", JPEG)] * 20, headers=auth("token-ana")),
    ]
    for r in peticiones:
        assert r.status_code == 503
        assert r.json() == {"detail": "store_unavailable"}


def test_bloquea_tras_varios_fallos(client, estado):
    estado["resultado"] = "no_match"
    for _ in range(main.MAX_FAILED_ATTEMPTS):
        r = client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-ana"))
        assert r.json() == {"status": "error"}
    estado["verificado"] = None
    r = client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-ana"))
    assert r.status_code == 429
    assert r.json() == {"detail": "too_many_attempts"}
    assert 0 < int(r.headers["retry-after"]) <= main.LOCKOUT_SECONDS
    assert estado["verificado"] is None  # bloqueada: ni siquiera se compara
    # El bloqueo es por cuenta: bob sigue pudiendo intentar
    r = client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-bob"))
    assert r.status_code == 200


def test_acierto_y_foto_sin_rostro_no_acumulan_fallos(client, estado):
    estado["resultado"] = "no_match"
    for _ in range(main.MAX_FAILED_ATTEMPTS - 1):
        client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-ana"))
    estado["resultado"] = "match"
    client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-ana"))
    estado["resultado"] = "no_face"
    for _ in range(main.MAX_FAILED_ATTEMPTS):
        client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-ana"))
    estado["resultado"] = "no_match"
    for _ in range(main.MAX_FAILED_ATTEMPTS - 1):
        r = client.post("/api/face/verify", files={"file": JPEG}, headers=auth("token-ana"))
        assert r.status_code == 200


def test_el_bloqueo_expira():
    reloj = [1000.0]
    limiter = main.AttemptLimiter(2, 60, clock=lambda: reloj[0])
    limiter.fail("ana@test.com")
    limiter.fail("ana@test.com")
    assert limiter.retry_after("ana@test.com") == 60
    reloj[0] += 45
    assert limiter.retry_after("ana@test.com") == 15
    reloj[0] += 16
    assert limiter.retry_after("ana@test.com") == 0


def test_cors_solo_origenes_permitidos(client):
    pre = {"Access-Control-Request-Method": "POST"}
    ajeno = client.options("/api/face/register", headers={"Origin": "https://malo.com", **pre})
    assert "access-control-allow-origin" not in ajeno.headers
    propio = client.options("/api/face/register", headers={"Origin": "http://localhost:5173", **pre})
    assert propio.headers["access-control-allow-origin"] == "http://localhost:5173"
