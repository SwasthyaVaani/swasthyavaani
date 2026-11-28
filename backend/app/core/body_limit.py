from starlette.datastructures import Headers
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.config import API_PREFIX
from app.core.errors import error_response


class ChatBodyLimit:
    def __init__(self, app: ASGIApp, max_bytes: int) -> None:
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if (
            scope["type"] != "http"
            or scope["method"] != "POST"
            or scope["path"].rstrip("/") != f"{API_PREFIX}/chat"
        ):
            await self.app(scope, receive, send)
            return

        content_length = Headers(scope=scope).get("content-length")
        if content_length is not None:
            if not content_length.isascii() or not content_length.isdecimal() or len(content_length) > 18:
                await error_response(400, "invalid_request", "अनुरोध का आकार मान्य नहीं है।")(
                    scope, receive, send
                )
                return
            if int(content_length) > self.max_bytes:
                await self.reject(scope, receive, send)
                return

        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > self.max_bytes:
                await self.reject(scope, receive, send)
                return
            body.extend(chunk)
            if not message.get("more_body", False):
                break

        replay_body = True

        async def receive_body() -> Message:
            nonlocal replay_body
            if replay_body:
                replay_body = False
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return await receive()

        await self.app(scope, receive_body, send)

    async def reject(self, scope: Scope, receive: Receive, send: Send) -> None:
        await error_response(413, "request_too_large", "इस अनुरोध का आकार बहुत बड़ा है।")(
            scope, receive, send
        )
