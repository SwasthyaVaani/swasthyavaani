# Swasthya Vaani AI Engine

**Member 3 — AI & Voice Developer** — Swasthya Vaani, Scaler Build for Bharat, Round 2.

A small, testable speech/AI service boundary that provides Speech-to-Text,
Text-to-Speech, and healthcare-access response generation for the four
supported Indian languages: English (en-IN), Hindi (hi-IN), Tamil (ta-IN),
and Telugu (te-IN).

The engine is **import-safe**: it starts and serves HTTP even when no
``GEMINI_API_KEY`` is present.  In that case every answer comes from a
deterministic multilingual fallback knowledge base.

---

## Quick start (local, no keys required)

```bash
# 1. Clone this repository
git clone https://github.com/SwasthyaVaani/swasthyavaani-ai-engine.git
cd swasthyavaani-ai-engine

# 2. (Optional) copy the env example — the app works without it
cp .env.example .env

# 3. Install deps (includes optional deps for live AI/TTS)
pip install -r requirements.txt

# 4. Run the FastAPI wrapper
uvicorn main:app --host 0.0.0.0 --port 8001 --reload
```

The service will be reachable at ``http://127.0.0.1:8001``.

---

## API contract

All endpoints are under the ``/api/v1`` prefix (the FastAPI wrapper also
serves a ``/health`` root endpoint).  The schemas match the contract
documented in the top-level ``swasthyavaani`` repository.

### ``GET /health``

Return ``{"status":"ok","version":"0.1.0","services":{"ai":"configured"|"unconfigured"}}``.

### ``GET /api/v1/languages``

Returns the supported languages with TTS voice assignments.

### ``POST /api/v1/voice/query``

**Request:**

```json
{
  "text": "What should I do if I have mild fever?",
  "language": "hi-IN",
  "session_id": "demo-session-001"
}
```

**Response (demo mode, no key):**

```json
{
  "answer": "For a mild fever, rest and drink fluids. Contact a qualified clinician if symptoms worsen or persist.",
  "language": "hi-IN",
  "audio_url": null,
  "audio_base64": null,
  "source_mode": "demo",
  "emergency": false
}
```

**Response (live mode, key present):**

Same fields, ``source_mode`` may be ``"live"`` and ``audio_base64`` may
contain a base64-encoded MP3 when TTS is enabled.

### ``POST /api/v1/voice/speech-to-text``

Accepts audio file bytes (``.wav``, ``.webm``, ``.mp3``, ``.ogg``) and an
optional ``language`` hint.  Returns ``{ "text": "...", "language": "...",
"source_mode": "live" | "demo" }``.

If ``GEMINI_API_KEY`` is missing, returns a realistic sample transcription
in the requested language with ``source_mode: "demo"``.

### ``POST /api/v1/voice/text-to-speech``

Accepts ``{ "text": "...", "language": "hi-IN" }``.

When ``edge-tts`` is available and a key is configured, returns
``audio_base64`` containing the generated MP3.  When offline or ``edge-tts``
fails, returns ``audio_base64: null, audio_url: null`` without crashing so
the frontend falls back to browser Web Speech API.

### ``GET /api/v1/info`` (helper)

Returns product metadata, languages, capabilities, and limitations.

---

## Safety boundary

The AI engine strictly positions itself as a **healthcare access and
information assistant**.

* **Never** diagnoses conditions, prescribes medicines, gives dosage advice,
  fabricates citations, or claims clinical accuracy.
* Every answer carries the standard disclaimer: *"This is general health
  information and not a diagnosis. For advice about your own situation,
  please consult a qualified doctor or clinician."*
* **Urgent red-flag symptoms** (chest pain, difficulty breathing, severe
  bleeding, stroke signs, unconsciousness, severe allergic reaction,
  seizure, poisoning/overdose, suicidal intent, severe burns) immediately
  direct users to local emergency services (112 / 108 in India) with
  fixed guidance and never return a generated AI answer for those inputs.
* If a generated answer contains forbidden patterns (diagnosis, dosage,
  prescription, fabricated citation, clinical accuracy claim) the service
  replaces the answer with a safe refusal and still appends the disclaimer.

---

## Provider replaceability

The module owns a replaceable LLM provider boundary:

* ``ai_engine.providers.base.LLMProvider`` — abstract interface.
* ``ai_engine.providers.gemini_provider.GeminiProvider`` — Google Gemini
  implementation using ``google-genai``.
* Swapping in an OpenAI, Anthropic, or local rule-based provider requires
  only a new concrete class that implements ``LLMProvider.answer()``.

When no provider is configured the service degrades gracefully to the
deterministic multilingual fallback KB — no external dependency is required
for the prototype to function.

---

## Testing

Run the module-level test suite:

```bash
pytest -q
```

Tests cover:

* ``test_service.py`` — end-to-end tests for live mock, zero-key demo mode,
  STT, and TTS.
* ``test_safety_and_lang.py`` — tests for emergency red-flags, no-diagnosis
  guardrails, language-code normalisation, and the safety boundary.

---

## Docker

Build and run via the root ``docker-compose.yml`` in the parent
``swasthyavaani`` repository.  The AI engine service is defined under the
service name ``ai-engine`` and exposes port ``8001``.

```bash
# From the parent swasthyavaani directory
docker compose up --build
```

The main screen (frontend on port 8080) loads without any API keys.  External
AI or speech features show a clear "not configured" state and automatically
fall back to the deterministic demo mode.

---

## Directory structure

```text
swasthyavaani-ai-engine/
├── ai_engine/
│   ├── __init__.py
│   ├── config.py                # Pydantic BaseSettings; safe defaults when GEMINI_API_KEY is unset
│   ├── schemas.py               # Strict Pydantic request/response models matching API contract
│   ├── service.py               # Unified AIEngineService orchestrating language, safety, LLM/fallback, STT, TTS
│   ├── speech/
│   │   ├── __init__.py
│   │   ├── stt.py               # Gemini multimodal audio STT + size/mime validation + demo fallback
│   │   └── tts.py               # edge-tts Indian neural voices + base64 encoding + graceful offline fallback
│   ├── language/
│   │   ├── __init__.py
│   │   └── handler.py           # Language validation, BCP-47 normalization (hi -> hi-IN), supported list
│   ├── response/
│   │   ├── __init__.py
│   │   ├── safety.py            # Red-flag emergency symptom detector (112/108) + medical disclaimer rules
│   │   ├── generator.py         # Prompt builder + LLM orchestration + fallback routing
│   │   └── fallback_kb.py       # Comprehensive multilingual local knowledge base (en-IN, hi-IN, ta-IN, te-IN)
│   └── providers/
│       ├── __init__.py
│       ├── base.py              # Abstract LLMProvider interface (replaceable provider boundary)
│       └── gemini_provider.py   # Google Gemini (google-genai) implementation
├── tests/
│   ├── __init__.py
│   ├── test_service.py          # End-to-end tests for live mock, zero-key demo mode, STT, TTS
│   └── test_safety_and_lang.py  # Tests for emergency red-flags, no-diagnosis guardrails, language codes
├── main.py                      # FastAPI HTTP wrapper (/health, /api/v1/languages, /api/v1/voice/query, /stt, /tts)
├── Dockerfile                   # Production-ready slim Python 3.11 container for Docker Compose integration
├── requirements.txt
├── .env.example
├── .gitignore
└── README.md
```

---

## Integration with the team repos

This repository is owned by **Member 3 (AI & Voice Developer)** and is
intended to integrate seamlessly with:

* ``swasthyavaani-backend`` (Member / Team Lead) — FastAPI orchestration,
  health endpoint, main ``/api/v1/voice/query`` entry point.
* ``swasthyavaani-frontend`` (Member 2) — React/Vite UI, microphone handling,
  playback of ``audio_base64`` payloads.
* ``swasthyavaani`` (Team Lead) — root Docker Compose, final integration.

The backend calls ``AIEngineService.process_query()`` (direct Python import)
or hits the HTTP endpoints listed above.  The frontend sends recognised text
to the backend and plays back ``audio_base64`` received in the query response.

See the ``INTEGRATION_GUIDE.md`` in the parent ``swasthyavaani`` repo for
the exact shared schema and example curl commands.
