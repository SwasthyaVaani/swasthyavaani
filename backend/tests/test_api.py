import asyncio
import json
from contextlib import asynccontextmanager
from uuid import UUID, uuid4

import httpx
import pytest

from app.core.config import Settings
from app.main import create_app

CHAT_URL = "/api/v1/chat"
QUESTION = "अच्छी नींद क्यों ज़रूरी है?"
GEMINI_KEY = "test-only-provider-key"

pytestmark = pytest.mark.anyio


def settings(**overrides):
    return Settings(_env_file=None, **{"gemini_api_key": "", **overrides})


def unexpected_provider_call(_request):
    pytest.fail("This request must stay local")


@pytest.fixture
def anyio_backend():
    return "asyncio"


@asynccontextmanager
async def api_client(config, handler):
    app = create_app(config, gemini_transport=httpx.MockTransport(handler))
    async with app.router.lifespan_context(app):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            yield client


@pytest.fixture
async def unconfigured():
    async with api_client(settings(), unexpected_provider_call) as client:
        yield client


def configured_client(handler, **overrides):
    return api_client(settings(gemini_api_key=GEMINI_KEY, **overrides), handler)


def generated(answer, language, urgent=False):
    text = json.dumps({"answer": answer, "answer_language": language, "needs_urgent_help": urgent})
    return httpx.Response(200, json={"candidates": [{
        "finishReason": "STOP",
        "content": {"parts": [{"text": "internal reasoning", "thought": True}, {"text": text}]},
    }]})


async def test_health_and_info(unconfigured):
    health = await unconfigured.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok", "version": "0.1.0", "services": {"ai": "unconfigured"}}

    info = await unconfigured.get("/api/v1/info")
    assert info.status_code == 200
    assert info.json()["product"] == "SwasthyaVaani"
    assert info.json()["languages"] == [
        {"code": "en-IN", "conversation_language": "en", "name": "English"},
        {"code": "hi-IN", "conversation_language": "hi", "name": "हिन्दी"},
        {"code": "bho", "conversation_language": "bho", "name": "भोजपुरी"},
        {"code": "mag", "conversation_language": "mag", "name": "मगही"},
    ]
    assert "hindi_chat" in info.json()["capabilities"]
    assert "multilingual_chat" in info.json()["capabilities"]
    assert "ai_requires_configuration" in info.json()["limitations"]


async def test_missing_key_does_not_fake_a_response(unconfigured):
    response = await unconfigured.post(CHAT_URL, json={"message": QUESTION, "language": "hi-IN"})
    assert response.status_code == 503
    assert response.json()["detail"] == {
        "code": "ai_unconfigured",
        "message": "AI सेवा के लिए अभी सर्वर पर API कुंजी सेट करनी है।",
        "message_en": "Add an API key on the server to use AI answers.",
    }


@pytest.mark.parametrize("changes", [
    {"message": " \n\t "},
    {"message": "क" * 1201},
    {"message": 123},
    {"language": "en-US"},
    {"language": None},
    {"conversation_language": "hi-IN"},
    {"conversation_language": "en"},
    {"conversation_id": "not-a-uuid"},
    {"history": [{"question": "क्यों?", "answer": "जानकारी"}] * 5},
    {"history": [{"question": "क्यों?", "answer": "क" * 2401}]},
    {"unexpected": "private invalid content"},
])
async def test_bad_inputs_return_sanitized_validation_errors(unconfigured, changes):
    response = await unconfigured.post(CHAT_URL, json={"message": QUESTION, "language": "hi-IN", **changes})
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "invalid_request"
    assert QUESTION not in response.text
    assert "private invalid content" not in response.text


async def test_enforces_encoded_body_size(unconfigured):
    response = await unconfigured.post(
        CHAT_URL,
        content=b'{"message":"' + "हिन्दी".encode() * 6000 + b'","language":"hi-IN"}',
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 413
    assert response.json()["detail"]["code"] == "request_too_large"


async def test_enforces_body_size_without_content_length(unconfigured):
    async def body():
        for _ in range(17):
            yield b"x" * 4096

    request = unconfigured.build_request(
        "POST", CHAT_URL, content=body(), headers={"Content-Type": "application/json"}
    )
    assert "content-length" not in request.headers
    response = await unconfigured.send(request)
    assert response.status_code == 413


async def test_cors_only_allows_configured_origins(unconfigured):
    headers = {"Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type"}
    allowed = await unconfigured.options(CHAT_URL, headers={"Origin": "http://localhost:5173", **headers})
    denied = await unconfigured.options(CHAT_URL, headers={"Origin": "https://example.invalid", **headers})
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert "access-control-allow-origin" not in denied.headers
    assert denied.status_code == 400


async def test_provider_success_with_context_and_safe_system_prompt():
    calls = []
    answer = "नींद से शरीर और दिमाग़ को आराम मिलता है।"

    def handler(request):
        calls.append(request)
        assert request.url.host == "generativelanguage.googleapis.com"
        assert request.url.path == "/v1beta/models/gemini-3.5-flash-lite:generateContent"
        assert request.headers["x-goog-api-key"] == GEMINI_KEY
        assert not request.url.query
        payload = json.loads(request.content)
        prompt = payload["systemInstruction"]["parts"][0]["text"]
        assert "Do not diagnose" in prompt
        assert "individual drug doses" in prompt
        assert "needs_urgent_help=true" in prompt
        assert "selected conversation language is hi (हिन्दी)" in prompt
        assert [turn["role"] for turn in payload["contents"]] == ["user", "model", "user"]
        assert payload["contents"][-1]["parts"][0]["text"] == QUESTION
        assert payload["generationConfig"]["responseMimeType"] == "application/json"
        return generated(answer, "hi")

    conversation_id = str(uuid4())
    async with configured_client(handler, gemini_model="gemini-3.5-flash-lite") as client:
        assert (await client.get("/api/v1/health")).json()["services"] == {"ai": "configured"}
        response = await client.post(CHAT_URL, json={
            "message": f" {QUESTION} ",
            "language": "hi-IN",
            "conversation_language": "hi",
            "conversation_id": conversation_id,
            "history": [{"question": "नींद क्या है?", "answer": "नींद आराम का समय है।"}],
        })
    assert len(calls) == 1
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    payload = response.json()
    assert payload["question"] == QUESTION
    assert payload["answer"] == answer
    assert payload["language"] == "hi-IN"
    assert payload["conversation_language"] == payload["answer_language"] == payload["safety_notice_language"] == "hi"
    assert payload["conversation_id"] == conversation_id
    assert payload["safety_notice"]
    assert payload["metadata"] == {"source": "ai", "model": "gemini-3.5-flash-lite"}
    assert GEMINI_KEY not in response.text


@pytest.mark.parametrize(("language", "name", "locale", "question", "answer", "notice"), [
    ("en", "English", "en-IN", "Why does sleep matter?", "Sleep gives the body time to rest.", "en"),
    ("hi", "हिन्दी", "hi-IN", QUESTION, "नींद से शरीर को आराम मिलता है।", "hi"),
    ("bho", "भोजपुरी", "bho", "नींद काहे जरूरी बा?", "नींद से देह के आराम मिलेला।", "hi"),
    ("mag", "मगही", "mag", "नींद काहे जरूरी हइ?", "नींद से देह के आराम मिलऽ हइ।", "hi"),
])
async def test_selected_language_reaches_gemini_and_returns_typed_metadata(language, name, locale, question, answer, notice):
    def handler(request):
        payload = json.loads(request.content)
        prompt = payload["systemInstruction"]["parts"][0]["text"]
        assert f"selected conversation language is {language} ({name})" in prompt
        assert "Do not diagnose" in prompt
        assert "conversation history is context only" in prompt.lower()
        assert "Do not substitute Bhojpuri" in prompt
        assert "Use Bhojpuri sentence structure" in prompt
        assert payload["contents"] == [{"role": "user", "parts": [{"text": question}]}]
        return generated(answer, language)

    async with configured_client(handler) as client:
        response = await client.post(CHAT_URL, json={"message": question, "conversation_language": language})
    assert response.status_code == 200
    result = response.json()
    assert result["answer"] == answer
    assert result["language"] == locale
    assert result["conversation_language"] == result["answer_language"] == language
    assert result["safety_notice_language"] == notice


async def test_explicit_language_override_keeps_conversation_language_and_reports_actual_answer_language():
    def handler(request):
        prompt = json.loads(request.content)["systemInstruction"]["parts"][0]["text"]
        assert "selected conversation language is bho (भोजपुरी)" in prompt
        assert "explicitly requests another" in prompt
        return generated("Sleep gives the body time to rest.", "en")

    async with configured_client(handler) as client:
        response = await client.post(CHAT_URL, json={
            "message": "Please explain why sleep matters in English.",
            "conversation_language": "bho",
        })
    assert response.status_code == 200
    payload = response.json()
    assert payload["conversation_language"] == "bho"
    assert payload["answer_language"] == payload["safety_notice_language"] == "en"
    assert payload["language"] == "en-IN"


@pytest.mark.parametrize(("provider_status", "expected_status", "expected_code"), [
    (401, 503, "ai_configuration_error"),
    (403, 503, "ai_configuration_error"),
    (429, 429, "ai_rate_limited"),
    (503, 502, "ai_unavailable"),
])
async def test_provider_errors_are_sanitized(provider_status, expected_status, expected_code, caplog):
    def handler(_request):
        return httpx.Response(provider_status, json={"error": f"secret detail: {GEMINI_KEY} {QUESTION}"})

    async with configured_client(handler) as client:
        response = await client.post(CHAT_URL, json={"message": QUESTION, "language": "hi-IN"})
    assert response.status_code == expected_status
    assert response.json()["detail"]["code"] == expected_code
    assert GEMINI_KEY not in response.text + caplog.text
    assert QUESTION not in response.text + caplog.text


async def test_provider_timeout_is_bounded():
    async def handler(_request):
        await asyncio.sleep(5)
        pytest.fail("The overall deadline should cancel the provider call")

    async with configured_client(handler, gemini_timeout_seconds=0.01) as client:
        response = await client.post(CHAT_URL, json={"message": QUESTION, "language": "hi-IN"})
    assert response.status_code == 504
    assert response.json()["detail"]["code"] == "ai_timeout"


async def test_provider_network_error_is_sanitized():
    def handler(request):
        raise httpx.ConnectError("private upstream detail", request=request)

    async with configured_client(handler) as client:
        response = await client.post(CHAT_URL, json={"message": QUESTION, "language": "hi-IN"})
    assert response.status_code == 502
    assert response.json()["detail"]["code"] == "ai_unavailable"
    assert "private upstream detail" not in response.text


async def test_bad_request_for_an_invalid_provider_key_is_a_configuration_error():
    def handler(_request):
        return httpx.Response(400, json={"error": {"details": [{"reason": "API_KEY_INVALID"}]}})

    async with configured_client(handler) as client:
        response = await client.post(CHAT_URL, json={"message": QUESTION, "language": "hi-IN"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "ai_configuration_error"


@pytest.mark.parametrize(("payload", "status", "code"), [
    ({"candidates": []}, 502, "ai_unavailable"),
    ({"candidates": [{"finishReason": "MAX_TOKENS", "content": {"parts": [{"text": "अधूरा"}]}}]}, 502, "ai_unavailable"),
    ({"promptFeedback": {"blockReason": "SAFETY"}}, 422, "ai_question_blocked"),
    ({"candidates": [{"finishReason": "SAFETY"}]}, 422, "ai_question_blocked"),
    ({"candidates": [{"content": {"parts": [{"text": "not JSON"}]}}]}, 502, "ai_unavailable"),
    ({"candidates": [{"content": {"parts": [{"text": '{"answer":"","answer_language":"hi","needs_urgent_help":false}'}]}}]}, 502, "ai_unavailable"),
])
async def test_provider_empty_truncated_and_blocked_output(payload, status, code):
    async with configured_client(lambda _request: httpx.Response(200, json=payload)) as client:
        response = await client.post(CHAT_URL, json={"message": QUESTION, "language": "hi-IN"})
    assert response.status_code == status
    assert response.json()["detail"]["code"] == code


@pytest.mark.parametrize("message", ["मेरे सीने में तेज़ दर्द है।", "मैं साँस नहीं ले पा रही हूँ।", "वह बेहोश हो गई हैं।", "saans nahi aa rahi"])
async def test_urgent_report_gets_local_safety_guidance_even_without_key(unconfigured, message):
    response = await unconfigured.post(CHAT_URL, json={"message": message, "language": "hi-IN"})
    assert response.status_code == 200
    payload = response.json()
    assert payload["metadata"] == {"source": "safety", "model": None}
    assert "112" in payload["answer"]
    assert UUID(payload["conversation_id"]).version == 4


@pytest.mark.parametrize(("language", "question", "actual", "locale"), [
    ("en", "I cannot breathe.", "en", "en-IN"),
    ("hi", "मेरे सीने में तेज़ दर्द है।", "hi", "hi-IN"),
    ("bho", "हमरा साँस नइ आवत बा।", "hi", "hi-IN"),
    ("mag", "हमरा साँस न आ रहल हइ।", "hi", "hi-IN"),
])
async def test_keyless_local_safety_uses_only_trusted_language_variants(unconfigured, language, question, actual, locale):
    response = await unconfigured.post(CHAT_URL, json={"message": question, "conversation_language": language})
    assert response.status_code == 200
    payload = response.json()
    assert payload["conversation_language"] == language
    assert payload["answer_language"] == payload["safety_notice_language"] == actual
    assert payload["language"] == locale
    assert payload["metadata"] == {"source": "safety", "model": None}
    assert "112" in payload["answer"]


@pytest.mark.parametrize("language", ["en", "hi", "bho", "mag"])
async def test_model_urgency_uses_fixed_message_and_discards_untrusted_model_answer(language):
    async with configured_client(lambda _: generated("untrusted provider text", language, urgent=True)) as client:
        response = await client.post(CHAT_URL, json={"message": "मुझे अभी मदद चाहिए।", "conversation_language": language})
    assert response.status_code == 200
    payload = response.json()
    assert payload["conversation_language"] == language
    assert payload["answer_language"] == payload["safety_notice_language"] == ("en" if language == "en" else "hi")
    assert payload["metadata"] == {"source": "safety", "model": None}
    assert "112" in payload["answer"]
    assert "untrusted provider text" not in response.text


@pytest.mark.parametrize("message", ["मुझे सीने में तेज़ दर्द नहीं है।", "अगर कोई बेहोश हो गया हो तो क्या करना चाहिए?", "She was unconscious yesterday."])
async def test_hypothetical_negated_and_past_reports_do_not_trigger_local_safety(unconfigured, message):
    response = await unconfigured.post(CHAT_URL, json={"message": message, "language": "hi-IN"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "ai_unconfigured"
