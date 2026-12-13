import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from .detector import Detector, SharedDetector, VehicleDetector, load_shared
from .hub import Hub
from .manager import CameraManager
from .routes import router
from .settings import Settings, load_settings
from .violations import ViolationStore

log = logging.getLogger("backend")


def describe_validation(exc: RequestValidationError) -> str:
    parts = []
    for error in exc.errors():
        location = ".".join(str(p) for p in error.get("loc", ()) if p not in ("body", "query", "path"))
        message = error.get("msg", "invalid value")
        parts.append(f"{location}: {message}" if location else message)
    return "; ".join(parts) or "invalid request"


def add_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(StarletteHTTPException)
    async def http_error(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        return JSONResponse({"detail": str(exc.detail)}, status_code=exc.status_code, headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse({"detail": describe_validation(exc)}, status_code=422)

    @app.exception_handler(Exception)
    async def server_error(request: Request, exc: Exception) -> JSONResponse:
        log.exception("unhandled error on %s", request.url.path)
        return JSONResponse({"detail": "internal server error"}, status_code=500)


def create_app(
    settings: Settings | None = None,
    detector: Detector | None = None,
    vehicles: VehicleDetector | None = None,
) -> FastAPI:
    settings = settings or load_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        settings.data_dir.mkdir(parents=True, exist_ok=True)
        if detector is not None:
            shared = SharedDetector(detector, vehicles)
        else:
            shared = await asyncio.to_thread(load_shared, settings)
        hub = Hub()
        hub.attach(asyncio.get_running_loop())
        store = ViolationStore(settings.db_path)
        manager = CameraManager(settings, shared, store, hub)
        app.state.detector = shared
        app.state.hub = hub
        app.state.store = store
        app.state.manager = manager
        manager.register_samples()
        try:
            yield
        finally:
            await asyncio.to_thread(manager.stop_all)
            hub.detach()
            store.close()

    app = FastAPI(title="Tilang Helm", lifespan=lifespan)
    app.state.settings = settings
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    add_error_handlers(app)
    app.include_router(router)
    return app


logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
app = create_app()
