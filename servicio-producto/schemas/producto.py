from typing import Optional
from pydantic import BaseModel, ConfigDict, Field

class ProductoCreate(BaseModel):
    nombre: str
    descripcion: str
    precio: float = Field(ge=0)
    stock: int = Field(ge=0)

class ProductoUpdate(BaseModel):
    nombre: Optional[str] = None
    descripcion: Optional[str] = None
    precio: Optional[float] = Field(default=None, ge=0)
    stock: Optional[int] = Field(default=None, ge=0)

class ProductoResponse(ProductoCreate):
    codigo: int
    model_config = ConfigDict(from_attributes=True)