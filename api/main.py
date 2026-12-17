from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, UploadFile, File, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
import os
import re
import uuid
import logging
from pathlib import Path
from fastapi.middleware.cors import CORSMiddleware
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
import reconocimiento
from typing import Annotated, List, Literal

logger = logging.getLogger("banpapaya")

DESCRIPTION = """
API de reconocimiento facial de **Banco Papaya**, un banco ficticio creado como proyecto
universitario en la FET Neiva.

## ¿Cómo funciona?

Usa dos redes neuronales de [OpenCV Zoo](https://github.com/opencv/opencv_zoo):
**YuNet** encuentra el rostro y sus puntos de referencia (ojos, nariz, boca) y **SFace** lo
alinea y lo convierte en una *huella* de 128 números.

1. **Registro**: el cliente envía unas 100 fotos del usuario y se guarda la huella de cada una.
2. **Ingreso**: el cliente envía una foto y su huella se compara **solo con las del usuario del
   token** (verificación 1 a 1). Si la similitud coseno supera el umbral, es la misma persona.

Comparar huellas, y no píxeles, hace que el resultado dependa del rostro y no de la luz, el
fondo o la ropa. Una misma persona puede tener varias cuentas, y una cara desconocida se
rechaza en vez de confundirse con otro usuario.

## Autenticación

Los endpoints `POST` requieren el **ID token de Firebase** del usuario
(`Authorization: Bearer <token>`). El usuario se toma del token, nunca del cuerpo de la
petición. Para probar aquí, pulsa **Authorize** y pega el token.
"""

TAGS = [
    {"name": "Información", "description": "Datos generales del proyecto."},
    {"name": "Registro facial", "description": "Alta del rostro de un usuario."},
    {"name": "Ingreso facial", "description": "Verificación del rostro al iniciar sesión."},
]

# Carpetas de trabajo (relativas a la carpeta api)
register_input_dir = './images'   # fotos de registro, una carpeta por usuario
faces_store_dir = './rostros'     # huellas faciales, un archivo .npy por usuario


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Usuarios registrados antes de usar SFace: se calculan sus huellas desde sus fotos
    try:
        indexed = await run_in_threadpool(
            reconocimiento.index_missing, register_input_dir, faces_store_dir)
        if indexed:
            logger.warning("Huellas generadas al iniciar: %s", indexed)
    except reconocimiento.ModelsMissingError as error:
        logger.error("%s", error)
    yield


# Crea la aplicación FastAPI (documentación en /docs y /redoc)
app = FastAPI(
    lifespan=lifespan,
    title="Banco Papaya · API de reconocimiento facial",
    description=DESCRIPTION,
    version="3.0.0",
    contact={"name": "Edwar Mayorga", "url": "https://github.com/emmllanitos/banpapaya-app"},
    openapi_tags=TAGS,
    swagger_ui_parameters={"persistAuthorization": True, "defaultModelsExpandDepth": 0},
)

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


# Esquema "Bearer" para que Swagger muestre el botón Authorize
bearer = HTTPBearer(auto_error=False, description="ID token de Firebase del usuario")


def current_email(
        credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> str:
    """Dependencia: email verificado del usuario que hace la petición."""
    token = f"Bearer {credentials.credentials}" if credentials else None
    return verified_email(token)


# Modelos de respuesta (aparecen como esquemas y ejemplos en la documentación)
class ApiInfo(BaseModel):
    title: str
    by: str
    code: str
    university: str
    age: int


class RegisterResponse(BaseModel):
    status: Literal["success"]
    message: str = Field(examples=["Archivos cargados correctamente"])


class LoginResponse(BaseModel):
    status: Literal["success", "error"] = Field(
        description="`success` si el rostro coincide con el usuario del token")
    detail: Literal["sin_rostro", "sin_registro"] | None = Field(
        None, description="`sin_rostro` si no se detectó una cara en la foto; "
                          "`sin_registro` si el usuario aún no registró su rostro")

    model_config = {"json_schema_extra": {"examples": [
        {"status": "success"},
        {"status": "error"},
        {"status": "error", "detail": "sin_rostro"},
        {"status": "error", "detail": "sin_registro"},
    ]}}


class FaceStatus(BaseModel):
    registered: bool = Field(description="`true` si el usuario ya registró su rostro")


class ErrorResponse(BaseModel):
    detail: str


def errors(*codes: int) -> dict:
    """Documenta las respuestas de error de un endpoint."""
    descriptions = {
        400: "Petición inválida (tipo de archivo o cantidad de imágenes)",
        401: "Falta el token, es inválido o expiró",
        413: "Una imagen supera los 5 MB",
        422: "Se detectó un rostro en muy pocas fotos (`pocos_rostros`)",
        500: "Error interno procesando las imágenes",
    }
    return {code: {"model": ErrorResponse, "description": descriptions[code]} for code in codes}


def user_dir(base: str, email: str) -> Path:
    """Devuelve la carpeta del usuario asegurando que quede dentro de base."""
    base_path = Path(base).resolve()
    path = (base_path / email).resolve()
    if path.parent != base_path:
        raise HTTPException(status_code=400, detail="Ruta invalida")
    path.mkdir(parents=True, exist_ok=True)
    return path


async def read_image(file: UploadFile) -> bytes:
    """Lee una imagen validando tipo y tamaño."""
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(status_code=400, detail="Solo se permiten imagenes JPEG o PNG")
    content = await file.read(MAX_FILE_BYTES + 1)
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="La imagen supera los 5 MB")
    return content


async def save_image(file: UploadFile, directory: Path, prefix: str) -> Path:
    """Guarda una imagen validada con un nombre generado por el servidor."""
    content = await read_image(file)
    file_path = directory / f"{prefix}_{uuid.uuid4().hex}.jpeg"
    file_path.write_bytes(content)
    return file_path


def has_registered_face(email: str) -> bool:
    """El usuario ya tiene huellas faciales guardadas."""
    return reconocimiento.has_gallery(faces_store_dir, email)


@app.get('/', response_model=ApiInfo, tags=["Información"], summary="Información del proyecto")
def index():
    """Datos básicos del proyecto. No requiere autenticación."""
    salida = {
        'title': 'Prueba API Home',
        'by': 'Edwar Mayorga',
        'code': 'SOF320231001',
        'university': 'Fundación Escuela Tecnológica de Neiva: FET',
        'age': 2023
    }

    return salida


@app.get('/api/rostro/', response_model=FaceStatus, tags=["Ingreso facial"],
         summary="Consultar si el usuario tiene rostro registrado", responses=errors(401))
def face_status(email: Annotated[str, Depends(current_email)]):
    """
    Indica si el usuario del token ya registró su rostro. Por ejemplo, quien entra con Google
    usando un correo distinto al del registro todavía no tiene rostro y debe registrarlo.
    """
    return {"registered": has_registered_face(email)}


@app.post('/api/archivo/', response_model=RegisterResponse, tags=["Registro facial"],
          summary="Registrar el rostro del usuario", responses=errors(400, 401, 413, 422, 500))
async def archivo(
        email: Annotated[str, Depends(current_email)],
        files: List[UploadFile] = File(
            ..., description=f"Entre 1 y {MAX_FILES} fotos JPEG o PNG de máximo 5 MB")):
    """
    Guarda las fotos del usuario autenticado y calcula la huella facial de cada una.
    Si se detecta un rostro en menos de 10 fotos responde 422 con `pocos_rostros`.
    """
    if not files or len(files) > MAX_FILES:
        raise HTTPException(status_code=400, detail=f"Envie entre 1 y {MAX_FILES} imagenes")
    try:
        directory = user_dir(register_input_dir, email)
        for file in files:
            await save_image(file, directory, "imagen")

        # Huellas de todas las fotos del usuario (incluye las de registros anteriores)
        faces = await run_in_threadpool(
            reconocimiento.build_gallery, directory, faces_store_dir, email)
        logger.info("Registro: %s fotos con rostro", faces)
        if faces < reconocimiento.MIN_FACES:
            raise HTTPException(status_code=422, detail="pocos_rostros")

        return {"status": "success", "message": "Archivos cargados correctamente"}

    except HTTPException:
        raise
    except Exception:
        logger.exception("Error procesando el registro")
        raise HTTPException(status_code=500, detail="Error interno procesando las imagenes")


@app.post('/api/filelogin/', response_model=LoginResponse, response_model_exclude_none=True,
          tags=["Ingreso facial"], summary="Verificar el rostro del usuario",
          responses=errors(400, 401, 413, 500))
async def archivologin(
        email: Annotated[str, Depends(current_email)],
        file: UploadFile = File(..., description="Foto JPEG o PNG de máximo 5 MB")):
    """
    Compara la huella del rostro de la foto con las del usuario del token. La foto no se guarda.

    - `success`: el rostro corresponde al usuario del token.
    - `error`: el rostro es de otra persona.
    - `error` + `sin_rostro`: no se detectó una cara (pide al usuario otra foto).
    - `error` + `sin_registro`: el usuario aún no registró su rostro.
    """
    # Sin huellas registradas no hay con qué comparar
    if not has_registered_face(email):
        return {"status": "error", "detail": "sin_registro"}
    content = await read_image(file)
    try:
        result, score = await run_in_threadpool(
            reconocimiento.verify, faces_store_dir, email, content)
        logger.info("Ingreso facial: %s (similitud %s)", result, score)

        if result == "coincide":
            return {"status": "success"}
        if result == "sin_rostro":
            return {"status": "error", "detail": "sin_rostro"}
        return {"status": "error"}

    except HTTPException:
        raise
    except Exception:
        logger.exception("Error procesando el login facial")
        raise HTTPException(status_code=500, detail="Error interno procesando la imagen")
