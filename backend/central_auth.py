import os
from functools import lru_cache

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

bearer = HTTPBearer(auto_error=False)


def login_config():
    issuer = os.getenv("CENTRAL_AUTH_ISSUER", "").rstrip("/")
    client = os.getenv("DA1_CLIENT_ID", "")
    portal = os.getenv("PORTAL_URL", "").rstrip("/")
    if not (issuer.startswith("https://") and client and portal):
        raise HTTPException(503, "DA1 chưa được cấu hình đăng nhập chung.")
    return {"issuer": issuer, "clientId": client, "portal": portal}


@lru_cache(maxsize=2)
def key_set(issuer):
    return jwt.PyJWKClient(issuer + "/.well-known/jwks.json", timeout=5)


def require_account(credentials: HTTPAuthorizationCredentials = Depends(bearer)):
    if credentials is None:
        raise HTTPException(401, "Cần đăng nhập.")
    cfg = login_config()
    try:
        key = key_set(cfg["issuer"]).get_signing_key_from_jwt(credentials.credentials)
        claims = jwt.decode(credentials.credentials, key.key, algorithms=["ES256", "RS256"],
                            issuer=cfg["issuer"], audience="authenticated",
                            options={"require": ["sub", "exp", "client_id"]})
    except jwt.PyJWKClientConnectionError as exc:
        raise HTTPException(503, "Không thể kiểm tra phiên đăng nhập.") from exc
    except jwt.PyJWTError as exc:
        raise HTTPException(401, "Phiên không hợp lệ.") from exc
    if claims["client_id"] != cfg["clientId"] or claims.get("role") != "authenticated":
        raise HTTPException(401, "Phiên không thuộc DA1.")
    return claims["sub"]
