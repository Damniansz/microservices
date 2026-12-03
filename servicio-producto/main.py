from fastapi import FastAPI

from config.database import engine, Base
from router.producto_router import router as producto_router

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

Base.metadata.create_all(bind=engine)

app.include_router(producto_router, prefix="/api")

@app.get("/")
def inicio():
    return {"message": "Servicio Factura ejecutandose con exito"}   