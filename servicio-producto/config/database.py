from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv
import os

load_dotenv(dotenv_path = ".env")
database_url = os.getenv("DATABASE_URL")

engine = create_engine(database_url)

SessionLocal = sessionmaker(
    autoflush = False,
    autocommit = False,
    bind = engine
)

Base = declarative_base()

def  obtener_db():
    db = SessionLocal()
    try:
        # yield db Trasnfiere componentes entre diferentes bibliotecas
        yield db
    except:
        print("Ocurrio un error en la captura de datos")
        raise
    finally:
        db.close()