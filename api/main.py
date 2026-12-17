from fastapi import FastAPI, UploadFile, File, HTTPException, Header
import os
import re
import uuid
import logging
from pathlib import Path
from fastapi.middleware.cors import CORSMiddleware
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from getFace import procesar_imagenes
from getEntrenar import train_model
from getComparaImagen import predict_person
from typing import List

logger = logging.getLogger("banpapaya")

# Crea la aplicación FastAPI
app = FastAPI()

# Origenes permitidos para el cliente web (separados por comas)
ALLOWED_ORIGINS = [o.strip() for o in os.getenv(
    "ALLOWED_ORIGINS", "http://localhost:5173").split(",") if o.strip()]

# Proyecto de Firebase contra el que se validan los ID tokens
FIREBASE_PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "banpapaya-app")

# Limites para las imagenes recibidas
MAX_FILE_BYTES = 5 * 1024 * 1024
MAX_FILES = 100  # el registro del cliente captura 100 fotos
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png"}
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)

_google_request = google_requests.Request()


def verified_email(authorization: str | None) -> str:
    """Valida el ID token de Firebase y devuelve el email verificado del usuario."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Falta el token de autenticacion")
    try:
        claims = id_token.verify_firebase_token(
            authorization.removeprefix("Bearer "), _google_request,
            audience=FIREBASE_PROJECT_ID)
    except Exception:
        raise HTTPException(status_code=401, detail="Token invalido o expirado")
    email = (claims or {}).get("email", "")
    if not EMAIL_RE.fullmatch(email):
        raise HTTPException(status_code=401, detail="Token sin email valido")
    return email.lower()


def user_dir(base: str, email: str) -> Path:
    """Devuelve la carpeta del usuario asegurando que quede dentro de base."""
    base_path = Path(base).resolve()
    path = (base_path / email).resolve()
    if path.parent != base_path:
        raise HTTPException(status_code=400, detail="Ruta invalida")
    path.mkdir(parents=True, exist_ok=True)
    return path


async def save_image(file: UploadFile, directory: Path, prefix: str) -> Path:
    """Guarda una imagen validada con un nombre generado por el servidor."""
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(status_code=400, detail="Solo se permiten imagenes JPEG o PNG")
    content = await file.read(MAX_FILE_BYTES + 1)
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="La imagen supera los 5 MB")
    # El entrenamiento solo lee archivos .jpeg
    file_path = directory / f"{prefix}_{uuid.uuid4().hex}.jpeg"
    file_path.write_bytes(content)
    return file_path


def processed_face_path(original: Path, output_base: str) -> Path:
    """Ruta del rostro recortado que procesar_imagenes genera para una foto."""
    return Path(output_base).resolve() / original.parent.name / f"processed_{original.name}"

# Define las rutas del API
routes = {'fbAuth': '/api/firebase/auth/',
          'fbDb': '/api/firebase/db/',
          'fbStorage': '/api/firebase/storage/',
          'fbFirestone': '/api/firebase/firestone/',
          'fbOpenCV': '/api/openCV/',
          'fbArchivo': '/api/archivo/',
          'fbArchivoLogin': '/api/filelogin/'}

# Define los directorios para guardar y procesar las imágenes
register_input_dir = './images'
register_output_dir = './imgProcesadas'
login_input_dir = './imageslogin'
login_output_dir = './imagesloginProcesadas'


@app.get('/')
def index():
    # Endpoint de la página de inicio que devuelve información básica
    salida = {
        'title': 'Prueba API Home',
        'by': 'Edwar Mayorga',
        'code': 'SOF320231001',
        'university': 'Fundación Escuela Tecnológica de Neiva: FET',
        'age': 2023
    }

    return salida


@app.post(routes['fbArchivo'])
async def archivo(files: List[UploadFile] = File(...),
                  authorization: str | None = Header(None)):
    # Endpoint para subir las fotos de registro del usuario autenticado y reentrenar
    email = verified_email(authorization)
    if not files or len(files) > MAX_FILES:
        raise HTTPException(status_code=400, detail=f"Envie entre 1 y {MAX_FILES} imagenes")
    try:
        directory = user_dir(register_input_dir, email)
        for file in files:
            await save_image(file, directory, "imagen")

        # Procesa las imágenes y entrena el modelo
        salidaimagenes = procesar_imagenes(
            register_input_dir, register_output_dir)
        logger.info('Register: %s', salidaimagenes)
        logger.info('%s', train_model())

        return {"status": "success", "message": "Archivos cargados correctamente"}

    except HTTPException:
        raise
    except Exception:
        logger.exception("Error procesando el registro")
        raise HTTPException(status_code=500, detail="Error interno procesando las imagenes")


@app.post(routes['fbArchivoLogin'])
async def archivologin(file: UploadFile = File(...),
                       authorization: str | None = Header(None)):
    # Endpoint para verificar el rostro del usuario autenticado
    email = verified_email(authorization)
    try:
        directory = user_dir(login_input_dir, email)
        file_path = await save_image(file, directory, "login")

        # Detecta y recorta el rostro, igual que con las fotos de registro
        salidaimagenes = procesar_imagenes(login_input_dir, login_output_dir)
        logger.info('Login: %s', salidaimagenes)

        # El modelo se entreno con rostros recortados: se compara el rostro, no la foto completa
        face_path = processed_face_path(file_path, login_output_dir)
        if not face_path.is_file():
            return {"status": "error", "detail": "sin_rostro"}
        resultado_comparacion = predict_person(str(face_path))

        # El rostro debe corresponder al email del token verificado
        if resultado_comparacion == email:
            return {"status": "success"}
        return {"status": "error"}

    except HTTPException:
        raise
    except Exception:
        logger.exception("Error procesando el login facial")
        raise HTTPException(status_code=500, detail="Error interno procesando la imagen")
