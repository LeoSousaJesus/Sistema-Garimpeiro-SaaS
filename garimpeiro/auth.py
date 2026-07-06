import os
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from garimpeiro.utils import logger
from garimpeiro.db import DatabaseManager
import json

# ==============================================================================
# CONFIGURAÇÕES DE SEGURANÇA
# ==============================================================================
# Em produção, isso deve vir de variáveis de ambiente.
SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "b3394628fc08c908f0a0d0d828a1c9a6a8b79234b6b6ec4fb65ef251b68a30f7")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 dias

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")

CONFIG_FILE = "garimpeiro_config.json"

def get_admin_credentials():
    """Lê as credenciais de admin do banco, ou insere o padrão se não existir."""
    default_user = "admin"
    default_pass = "$2b$12$iFEJ2fO.BgT89nYFluvPTOhzbbpT4lNmEk2ieet1IZZZ3QSfbFqym" # "admin123" hasheado
    
    db = DatabaseManager()
    user = db.obter_usuario_por_username(default_user)
    if user:
        return {"username": user["username"], "password_hash": user["password_hash"], "id": user["id"]}
    
    # Se não existe, cria
    new_id = db.criar_usuario(default_user, default_pass)
    return {"username": default_user, "password_hash": default_pass, "id": new_id or 1}

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(token: str = Depends(oauth2_scheme)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Credenciais inválidas ou token expirado",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
        
    db = DatabaseManager()
    user = db.obter_usuario_por_username(username)
    
    if not user:
        # Se for o usuário admin padrão, tenta inicializá-lo
        if username == "admin":
            admin_creds = get_admin_credentials()
            if username != admin_creds["username"]:
                raise credentials_exception
            return admin_creds
        raise credentials_exception
        
    return user
