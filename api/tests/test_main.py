from pathlib import Path

import main

JPEG = ("foto.jpeg", b"\xff\xd8\xff" + b"0" * 100, "image/jpeg")


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_registro_sin_token(client):
    assert client.post("/api/archivo/", files=[("files", JPEG)]).status_code == 401


def test_registro_token_invalido(client):
    r = client.post("/api/archivo/", files=[("files", JPEG)], headers=auth("falso"))
    assert r.status_code == 401


def test_email_del_token_invalido(client):
    r = client.post("/api/archivo/", files=[("files", JPEG)], headers=auth("token-raro"))
    assert r.status_code == 401


def test_registro_guarda_en_carpeta_del_token(client):
    r = client.post("/api/archivo/", files=[("files", JPEG)] * 3, headers=auth("token-ana"))
    assert r.status_code == 200
    guardadas = list(Path("images/ana@test.com").iterdir())
    assert len(guardadas) == 3
    assert all(p.suffix == ".jpeg" for p in guardadas)


def test_nombre_de_archivo_malicioso_no_sale_de_la_carpeta(client, tmp_path):
    malicioso = ("../../../evil.py", b"\xff\xd8\xff", "image/jpeg")
    r = client.post("/api/archivo/", files=[("files", malicioso)], headers=auth("token-ana"))
    assert r.status_code == 200
    assert not list(tmp_path.parent.glob("evil.py"))
    assert not list(tmp_path.rglob("evil.py"))


def test_rechaza_tipo_no_permitido(client):
    exe = ("a.exe", b"MZ", "application/x-msdownload")
    r = client.post("/api/archivo/", files=[("files", exe)], headers=auth("token-ana"))
    assert r.status_code == 400


def test_rechaza_imagen_grande(client):
    grande = ("g.jpeg", b"0" * (main.MAX_FILE_BYTES + 1), "image/jpeg")
    r = client.post("/api/archivo/", files=[("files", grande)], headers=auth("token-ana"))
    assert r.status_code == 413


def test_limite_de_imagenes(client):
    ok = client.post("/api/archivo/", files=[("files", JPEG)] * main.MAX_FILES,
                     headers=auth("token-ana"))
    assert ok.status_code == 200
    exceso = client.post("/api/archivo/", files=[("files", JPEG)] * (main.MAX_FILES + 1),
                         headers=auth("token-ana"))
    assert exceso.status_code == 400


def test_registro_con_pocos_rostros(client, estado):
    estado["rostros"] = 3
    r = client.post("/api/archivo/", files=[("files", JPEG)] * 3, headers=auth("token-eva"))
    assert r.status_code == 422
    assert r.json() == {"detail": "pocos_rostros"}
    assert client.get("/api/rostro/", headers=auth("token-eva")).json() == {"registered": False}


def test_registro_habilita_el_ingreso(client):
    assert client.get("/api/rostro/", headers=auth("token-eva")).json() == {"registered": False}
    r = client.post("/api/archivo/", files=[("files", JPEG)] * 20, headers=auth("token-eva"))
    assert r.status_code == 200
    assert client.get("/api/rostro/", headers=auth("token-eva")).json() == {"registered": True}


def test_login_rostro_coincide(client, estado):
    r = client.post("/api/filelogin/", files={"file": JPEG}, headers=auth("token-ana"))
    assert r.json() == {"status": "success"}
    assert estado["verificado"] == "ana@test.com"


def test_login_no_guarda_la_foto(client):
    client.post("/api/filelogin/", files={"file": JPEG}, headers=auth("token-ana"))
    assert not Path("imageslogin").exists()


def test_login_sin_rostro_detectado(client, estado):
    estado["resultado"] = "sin_rostro"
    r = client.post("/api/filelogin/", files={"file": JPEG}, headers=auth("token-ana"))
    assert r.json() == {"status": "error", "detail": "sin_rostro"}


def test_login_compara_con_el_usuario_del_token(client, estado):
    # Aunque el formulario diga ana, se compara con las huellas de bob (dueno del token)
    estado["resultado"] = "no_coincide"
    r = client.post("/api/filelogin/", files={"file": JPEG},
                    data={"email": "ana@test.com"}, headers=auth("token-bob"))
    assert r.json() == {"status": "error"}
    assert estado["verificado"] == "bob@test.com"


def test_login_sin_rostro_registrado(client, estado):
    r = client.post("/api/filelogin/", files={"file": JPEG}, headers=auth("token-eva"))
    assert r.json() == {"status": "error", "detail": "sin_registro"}
    assert estado["verificado"] is None


def test_estado_del_rostro(client):
    assert client.get("/api/rostro/", headers=auth("token-ana")).json() == {"registered": True}
    assert client.get("/api/rostro/", headers=auth("token-eva")).json() == {"registered": False}
    assert client.get("/api/rostro/").status_code == 401


def test_error_interno_no_se_expone(client, monkeypatch):
    def falla(store_dir, email, data):
        raise RuntimeError("detalle secreto")
    monkeypatch.setattr(main.reconocimiento, "verify", falla)
    r = client.post("/api/filelogin/", files={"file": JPEG}, headers=auth("token-ana"))
    assert r.status_code == 500
    assert "secreto" not in r.text


def test_cors_solo_origenes_permitidos(client):
    pre = {"Access-Control-Request-Method": "POST"}
    ajeno = client.options("/api/archivo/", headers={"Origin": "https://malo.com", **pre})
    assert "access-control-allow-origin" not in ajeno.headers
    propio = client.options("/api/archivo/", headers={"Origin": "http://localhost:5173", **pre})
    assert propio.headers["access-control-allow-origin"] == "http://localhost:5173"
