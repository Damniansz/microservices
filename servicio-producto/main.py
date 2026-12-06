from fastapi import FastAPI

from config.database import engine, Base
from router.producto_router import router as producto_router

import jwt
from fastapi import Request
from fastapi.responses import JSONResponse

import os

ENVIRONMENT = os.getenv("ENVIRONMENT", "production")
ENABLE_DOCS = ENVIRONMENT == "development"

app = FastAPI(
    title="Servicio Prorducto",
    description="Servicio desarrollado en Clases de Arquitectura de Software",
    version="1.0",
    redirect_slashes=False,
    docs_url="/docs" if ENABLE_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_DOCS else None,
    redoc_url="/redoc" if ENABLE_DOCS else None,
    swagger_ui_parameters={
        "url":"/openapi/productos.json",
    }
)

# No confiar en peticiones internas, toda ruta de la API exige un JWT válido
@app.middleware("http")
async def verificar_token(request: Request, call_next):
    ruta = request.url.path
    if ruta == "/" or ruta.startswith(("/docs", "/openapi", "/redoc")):
        return await call_next(request)
    token = request.headers.get("authorization", "").removeprefix("Bearer ")
    try:
        jwt.decode(token, os.environ["JWT_SECRET"], algorithms=["HS256"])
    except jwt.PyJWTError:
        return JSONResponse({"detail": "Token inválido o ausente"}, status_code=401)
    return await call_next(request)

Base.metadata.create_all(bind=engine)

app.include_router(producto_router, prefix="/api")

@app.get("/")
def inicio():
    return {"message": "Servicio Factura ejecutandose con exito"}   