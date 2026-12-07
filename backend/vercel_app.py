"""
Vercel entrypoint: `backend/` is the service root there, so the package is `app`, not `backend.app`.
"""
from app.main import app

__all__ = ["app"]
