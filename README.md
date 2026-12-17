# Bienvenido

# Banco Papaya

## Descripción

La empresa **BANCO PAPAYA**, ha creado este proyecto bajo el desarrollador **Edwar Mayorga**. El proyecto se especializa en el inicio de sesion con el reconocimiento facial. Estudio en la **Universidad FET**, mi codigo es **SOF320231001** y curso la materia **Inteligencia Artificial**.

## Instalación

Para instalar y ejecutar este proyecto, sigue estos pasos:

1. Clona el repositorio:
```
git clone https://github.com/emmllanitos/banpapaya-app.git
```

2. Navega hasta el directorio del proyecto:
```
cd banpapaya-app
```

3. Instala Python si aún no lo has hecho (consulta la [página oficial de Python](https://www.python.org/downloads/) para obtener instrucciones de instalación).

4. Crea un entorno virtual con Python:
```
python3 -m venv .venv
```

5. Activa el entorno virtual:
- En Windows:
  ```
  .venv\Scripts\activate
  ```
- En Unix o MacOS:
  ```
  source .venv/bin/activate
  ```

6. Instala las dependencias necesarias:
```
pip install -r requirements.txt
```

7. Instala Node.js y npm (consulta la [página oficial de Node.js](https://nodejs.org/en/download/) para obtener instrucciones de instalación).


8. Ingresa a la carpeta client e instala las dependencias de npm:
```
cd client
npm i
```


9. Navega hasta el directorio 'api' e inicia el servidor de FastAPI con Uvicorn:
```
cd api
uvicorn main:app --reload
```

10. Navega de nuevo al directorio 'client' e inicia el servidor de npm:
 ```
 cd client
 npm run dev
 ```

## Documentación de la API

Con la API encendida, la documentación interactiva queda en:

- Swagger: http://127.0.0.1:8000/docs (pulsa **Authorize** y pega el ID token de Firebase para probar los endpoints)
- ReDoc: http://127.0.0.1:8000/redoc

## Pruebas

- API: `pip install -r requirements-dev.txt` y luego, dentro de `api`, `pytest`
- Cliente: dentro de `client`, `npm test` y `npm run lint`

Si tienes alguna duda, no dudes en escribirme en **Linkedin!**.