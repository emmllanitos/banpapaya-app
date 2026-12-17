# Banco Papaya

[![CI](https://github.com/emmllanitos/banpapaya-app/actions/workflows/ci.yml/badge.svg)](https://github.com/emmllanitos/banpapaya-app/actions/workflows/ci.yml)

Banco ficticio con **ingreso por contraseña y reconocimiento facial**. Proyecto universitario de
la materia Inteligencia Artificial en la Fundación Escuela Tecnológica de Neiva (FET).

![Portada de Banco Papaya](docs/portada.jpg)

## ¿Cómo funciona?

El ingreso tiene dos pasos: primero el usuario inicia sesión con Firebase (correo y contraseña,
o Google) y después la cámara toma una foto que la API compara con su rostro registrado.

```mermaid
sequenceDiagram
    actor U as Usuario
    participant C as Cliente (React)
    participant F as Firebase Auth
    participant A as API (FastAPI)
    participant D as Firestore
    U->>C: Correo y contraseña, o Google
    C->>F: Inicia sesión
    F-->>C: ID token
    C->>A: Foto + ID token
    A->>A: YuNet encuentra el rostro y SFace calcula su huella
    A->>D: Lee las huellas del usuario del token
    A->>A: Compara la foto con esas huellas
    A-->>C: success / error
    C-->>U: Abre la cuenta si el rostro coincide
```

- **YuNet** encuentra el rostro y sus puntos de referencia (ojos, nariz y boca).
- **SFace** alinea el rostro y lo convierte en una huella de 128 números.
- Al registrarse se guardan en **Firestore** las huellas de unas 100 fotos; las fotos se
  descartan. Al ingresar, la huella de la foto se compara **solo con las del usuario que inició
  sesión** (similitud coseno, umbral 0.45).

Así una misma persona puede tener varias cuentas, los cambios de luz afectan poco y una cara
desconocida se rechaza en lugar de confundirse con otro usuario. Tras 5 verificaciones fallidas
seguidas, el ingreso facial de esa cuenta se bloquea 15 minutos.

### Dónde se guardan los datos

| Dato | Dónde |
|---|---|
| Cuentas (correo, contraseña, Google) | Firebase Authentication |
| Huellas faciales (128 números por foto, unos 50 KB por usuario) | Firestore, colección `faces`, un documento por correo |
| Fotos del registro y del ingreso | En ningún lado: se usan para calcular la huella y se descartan |

Una huella no permite reconstruir la cara, pero es un dato biométrico: las
[reglas de Firestore](firestore.rules) bloquean todo acceso desde el navegador y solo la API la
lee y escribe.

## Estructura

```
api/                    API de reconocimiento facial (FastAPI)
  main.py               Endpoints, autenticación y límites
  faces.py              Motor de reconocimiento (YuNet + SFace)
  store.py              Dónde se guardan las huellas (Firestore o archivos locales)
  download_models.py    Descarga y verifica los modelos
  upload_faces.py       Sube a Firestore huellas guardadas en el computador
  tests/                Pruebas con pytest
client/                 Página web (React 19, Vite, Tailwind 4)
  src/routes/           Inicio, ingreso, registro y cuenta
  src/components/       Piezas de interfaz y cámara
  src/context/          Sesión de Firebase y verificación del rostro
  src/lib/              Cliente de la API y utilidades (con sus pruebas)
docs/                   Imágenes del README
firestore.rules         Reglas de Firestore: nada accesible desde el navegador
```

Los modelos (`api/modelos`) se descargan con un script y no se versionan.

## Instalación

Necesitas Python 3.12 o superior y Node.js LTS.

1. Clona el repositorio:
   ```
   git clone https://github.com/emmllanitos/banpapaya-app.git
   cd banpapaya-app
   ```
2. Crea y activa un entorno virtual, e instala las dependencias de la API:
   ```
   python -m venv .venv
   .venv\Scripts\activate          # en macOS o Linux: source .venv/bin/activate
   pip install -r requirements.txt
   ```
3. Descarga los modelos de reconocimiento facial (YuNet y SFace de
   [OpenCV Zoo](https://github.com/opencv/opencv_zoo), unos 39 MB; el script verifica su
   huella SHA-256):
   ```
   cd api
   python download_models.py
   ```
4. Configura el entorno:
   - Copia `client/.env.example` a `client/.env` con la configuración web de tu proyecto de
     Firebase.
   - La API lee `ALLOWED_ORIGINS`, `FIREBASE_PROJECT_ID` y `FACE_STORE` de las variables de
     entorno (ejemplo en `api/.env.example`); los valores por defecto sirven para desarrollo
     local.
5. Prepara Firestore (una sola vez):
   - En la consola de Firebase, crea la base de datos de **Firestore** del proyecto y publica
     las reglas de [`firestore.rules`](firestore.rules).
   - Instala [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) e inicia sesión con
     la cuenta dueña del proyecto. La API usa esa sesión, **sin archivos de llave**:
     ```
     gcloud auth application-default login
     gcloud auth application-default set-quota-project banpapaya-app
     ```
   - Para trabajar sin internet, inicia la API con `FACE_STORE=local`: las huellas se guardan
     en `api/rostros`.
6. Inicia la API (desde `api`):
   ```
   uvicorn main:app --reload
   ```
7. En otra terminal, instala e inicia el cliente:
   ```
   cd client
   npm install
   npm run dev
   ```

La página queda en http://localhost:5173.

Si tienes huellas o fotos de registro de versiones anteriores en `api/rostros` o `api/images`,
súbelas a Firestore con `python upload_faces.py` (desde `api`) y después puedes borrar esas
carpetas.

## Documentación de la API

Con la API encendida, la documentación interactiva queda en:

- Swagger: http://127.0.0.1:8000/docs (pulsa **Authorize** y pega el ID token de Firebase)
- ReDoc: http://127.0.0.1:8000/redoc

| Método | Ruta | Para qué |
|---|---|---|
| `GET` | `/api/face/status` | Saber si el usuario ya registró su rostro |
| `POST` | `/api/face/register` | Registrar el rostro con las fotos de la cámara |
| `POST` | `/api/face/verify` | Verificar el rostro al ingresar |

## Pruebas

- API: `pip install -r requirements-dev.txt` y luego, dentro de `api`, `pytest`.
- Cliente: dentro de `client`, `npm run lint`, `npm test` y `npm run build`.

El [CI](.github/workflows/ci.yml) ejecuta todo esto en cada pull request.

## Convenciones

- El código (variables, funciones, módulos y rutas de la API) va en inglés.
- Los textos de la app, los comentarios y las descripciones de las pruebas van en español.
- Los nombres de los datos guardados (`images/`, `rostros/`, `modelos/` y la clave de sesión del
  navegador) no cambian, para no perder los datos existentes.

## Autor

**Edwar Mayorga** · código SOF320231001 ·
[portafolio](https://emmllanitos.github.io/emmllanitos/)
