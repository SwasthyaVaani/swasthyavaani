# API v1

The API speaks JSON. The frontend uses the same-origin prefix `/api/v1`. FastAPI serves the interactive OpenAPI reference at [localhost:8000/docs](http://localhost:8000/docs) when the backend is running.

## `GET /api/v1/health`

```json
{"status":"ok","version":"0.1.0","services":{"ai":"unconfigured"}}
```

HTTP `200` indicates backend liveness. `services.ai` is `configured` when the server has a nonempty key and `unconfigured` otherwise. The health check does not contact Gemini.

## `GET /api/v1/info`

HTTP `200` returns `product`, `version`, `languages`, `capabilities`, and `limitations`. `languages` contains `{ "code": "hi-IN", "name": "हिन्दी" }`.

## `POST /api/v1/chat`

```json
{
  "message": "अच्छी नींद के लिए क्या करूँ?",
  "language": "hi-IN",
  "history": []
}
```

- `message` is required and limited to 1,200 Unicode code points after trimming.
- `language` accepts `hi-IN`.
- `conversation_id` is an optional UUID, issued in a successful response and reused for follow-ups.
- `history` accepts up to four `{ "question": "…", "answer": "…" }` pairs. Previous questions have the same limit as `message`, and answers allow up to 2,400 code points. The server does not retrieve previous turns by conversation ID.
- Request bodies default to a maximum of 65,536 bytes. The backend rejects invalid fields and input without echoing submitted health content in errors.

HTTP `200` returns `question`, `answer`, `language`, `conversation_id`, `safety_notice`, and `metadata`. `metadata.source` is `ai` for Gemini and `safety` for an emergency message. `metadata.model` is the configured model for `ai` and `null` for `safety`.

### Error format

```json
{"detail":{"code":"ai_unconfigured","message":"AI सेवा के लिए अभी सर्वर पर API कुंजी सेट करनी है।"}}
```

| Status | Code | Cause |
| --- | --- | --- |
| `400`, `422` | `invalid_request` | Malformed length header or invalid chat payload |
| `413` | `request_too_large` | Body exceeds configured size |
| `422` | `ai_question_blocked` | Provider blocked the prompt |
| `429` | `ai_rate_limited` | Provider quota or rate limit |
| `502` | `ai_unavailable` | Upstream failure or unusable output |
| `503` | `ai_unconfigured`, `ai_configuration_error` | Missing key or rejected provider credentials |
| `504` | `ai_timeout` | Provider did not complete within the configured timeout |
