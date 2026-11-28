from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException


class ServiceError(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(code)
        self.status = status
        self.code = code
        self.message = message


def error_response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"detail": {"code": code, "message": message}})


async def service_error(_request: Request, error: ServiceError) -> JSONResponse:
    return error_response(error.status, error.code, error.message)


async def invalid_request(_request: Request, _error: RequestValidationError) -> JSONResponse:
    # FastAPI's standard validation response echoes invalid input values.
    return error_response(422, "invalid_request", "सवाल या बातचीत का प्रारूप सही नहीं है।")


async def http_error(_request: Request, error: HTTPException) -> JSONResponse:
    response = error_response(error.status_code, "http_error", "यह अनुरोध पूरा नहीं हो सका।")
    if error.headers:
        response.headers.update(error.headers)
    return response
