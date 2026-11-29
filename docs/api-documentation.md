# API v1

The API speaks JSON. The frontend uses the same-origin prefix `/api/v1`. FastAPI serves the interactive OpenAPI reference at [localhost:8000/docs](http://localhost:8000/docs) when the backend is running.

## `GET /api/v1/health`

```json
{"status":"ok","version":"0.1.0","services":{"ai":"unconfigured"}}
```

HTTP `200` indicates backend liveness. `services.ai` is `configured` when the server has a nonempty key and `unconfigured` otherwise. The health check does not contact Gemini.

## `GET /api/v1/info`

HTTP `200` returns `product`, `version`, `languages`, `capabilities`, and `limitations`. Each language has a stable `conversation_language` code, a BCP 47 `code`, and a display `name`.

| `conversation_language` | `code` | `name` |
| --- | --- | --- |
| `en` | `en-IN` | English |
| `hi` | `hi-IN` | हिन्दी |
| `bho` | `bho` | भोजपुरी |
| `mag` | `mag` | मगही |

These entries describe chat languages. Recognition and playback depend on the browser and device.

## `POST /api/v1/chat`

```json
{
  "message": "अच्छी नींद के लिए क्या करूँ?",
  "conversation_language": "hi",
  "history": []
}
```

- `message` is required and limited to 1,200 Unicode code points after trimming.
- `conversation_language` accepts `en`, `hi`, `bho`, or `mag`. Website language is a separate client preference.
- Existing clients may send `language: "hi-IN"` in place of `conversation_language`. If both are present, they must agree on Hindi. Missing, unsupported, and conflicting language selections return `422`.
- `conversation_id` is an optional UUID, issued in a successful response and reused for follow-ups.
- `history` accepts up to four `{ "question": "…", "answer": "…" }` pairs. Previous questions have the same limit as `message`, and answers allow up to 2,400 code points. The server does not retrieve previous turns by conversation ID.
- Request bodies default to a maximum of 65,536 bytes. The backend rejects invalid fields and input without echoing submitted health content in errors.

### Success response

| Field | Meaning |
| --- | --- |
| `question` | Submitted question after trimming |
| `answer` | Plain-text answer or fixed emergency guidance |
| `conversation_language` | Requested conversation language |
| `answer_language` | Language of `answer` as a stable conversation code |
| `language` | BCP 47 tag corresponding to `answer_language` |
| `conversation_id` | UUID reused for follow-ups |
| `safety_notice` | General health information notice |
| `safety_notice_language` | Language of `safety_notice`, `en` or `hi` |
| `metadata.source` | `ai` for generated information or `safety` for fixed emergency guidance |
| `metadata.model` | Configured Gemini model when `source` is `ai`, otherwise `null` |

For general health questions, Gemini receives instructions for the selected language and can honor an explicit request in the current message to answer in another supported language. The selected code stays in `conversation_language`. Use `answer_language` to select playback and `safety_notice_language` to annotate the notice. Bhojpuri and Magahi answers use a Hindi safety notice.

For urgent requests, the backend returns fixed English guidance for `en` and fixed Hindi guidance for `hi`, `bho`, and `mag`. A limited phrase check can trigger this response without a provider key. If Gemini flags an urgent request, the backend uses the same fixed guidance. For a Bhojpuri request in either path, for example, `conversation_language` is `bho`, `answer_language` and `safety_notice_language` are `hi`, and `language` is `hi-IN`.

### Error format

```json
{
  "detail": {
    "code": "ai_unconfigured",
    "message": "AI सेवा के लिए अभी सर्वर पर API कुंजी सेट करनी है।",
    "message_en": "Add an API key on the server to use AI answers."
  }
}
```

`code` is stable across website languages. `message` retains the Hindi text for existing clients and `message_en` provides English text.

| Status | Code | Cause |
| --- | --- | --- |
| `400`, `422` | `invalid_request` | Malformed length header or invalid chat payload |
| `413` | `request_too_large` | Body exceeds configured size |
| `422` | `ai_question_blocked` | Provider blocked the prompt or answer |
| `429` | `ai_rate_limited` | Provider quota or rate limit |
| `502` | `ai_unavailable` | Upstream failure or unusable output |
| `503` | `ai_unconfigured`, `ai_configuration_error` | Missing key or rejected provider credentials |
| `504` | `ai_timeout` | Provider did not complete within the configured timeout |
