"""Vercel Python serverless entrypoint for FastAPI."""

import json
from pathlib import Path
import sys
import traceback

ROOT_DIR = str(Path(__file__).resolve().parent.parent)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)


def _load_app():
    """Import the FastAPI app or return an ASGI fallback reporting import errors."""
    try:
        from app.main import app as fastapi_app

        return fastapi_app
    except Exception as exc:
        startup_error = f"{type(exc).__name__}: {exc}"
        startup_trace = traceback.format_exc()
        print("STARTUP IMPORT ERROR:", startup_trace, file=sys.stderr)

        async def fallback_app(scope, receive, send):
            """Minimal ASGI fallback so import errors surface clearly instead of 500."""
            if scope["type"] != "http":
                return
            body = json.dumps(
                {
                    "status": "startup_error",
                    "error": startup_error,
                    "traceback": startup_trace,
                }
            ).encode("utf-8")
            await send(
                {
                    "type": "http.response.start",
                    "status": 500,
                    "headers": [(b"content-type", b"application/json")],
                }
            )
            await send({"type": "http.response.body", "body": body})

        return fallback_app


app = _load_app()
