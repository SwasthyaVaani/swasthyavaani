# SwasthyaVaani · स्वास्थ्यवाणी

SwasthyaVaani is a general health information assistant for adults and caregivers. Read the website in English or Hindi. Ask questions in English, Hindi, Bhojpuri, or Magahi. The interface starts in English with Hindi selected for conversation.

Open **Settings** to choose Light, Dark, or System, select one of four colour palettes, pick a voice, and adjust text size, contrast, or motion. Preferences stay on this device. Drafts and conversation history stay in the current tab.

## How it works

1. Choose a conversation language independently of the website language. Type a question, or use the microphone when recognition is available.
2. Review and edit the transcript before sending it.
3. Read or copy the answer. If your device offers a compatible voice, play, pause, resume, stop, or replay it.
4. Ask a follow-up or clear the conversation.

The app keeps the conversation in the open tab. The backend provides a clearly labeled emergency message for a limited set of urgent reports. General AI answers require a configured Gemini Developer API key.

```mermaid
flowchart LR
  U[User] -->|Speech or typing| F[React and TypeScript]
  F -->|Speech capture and playback| B[Browser Web Speech APIs]
  F -->|Reviewed text and bounded context| A[FastAPI]
  A -->|General educational requests| G[Gemini Developer API]
  A -->|Matching acute reports| S[Emergency guidance rules]
  A -->|Answer with language metadata or service status| F
```

## Run with Docker

Prerequisites are Docker Engine or Desktop and Docker Compose. Run from a fresh checkout. The judge build requires only this command.

```bash
docker compose up --build
```

Open [SwasthyaVaani](http://localhost:8080). Compose publishes the frontend on port `8080` so the judge runner can reach it. The frontend container proxies relative `/api/` requests to `backend:8000`. The backend host port binds to loopback and serves the [health check](http://localhost:8000/api/v1/health) and [OpenAPI explorer](http://localhost:8000/docs).

The interface loads without a `.env` file or a key. To test general AI answers, copy `.env.example` to `.env` if it does not already exist, add a Gemini key, and restart with `FRONTEND_BIND_ADDRESS=127.0.0.1 docker compose up --build`. That keeps the configured demo on your machine. Use synthetic prompts for an unpaid demo. [Google Gemini API keys](https://aistudio.google.com/docs/api-key) · [Pricing and data terms](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite)

## Local development

Use Python 3.12 and Node.js 22.12 or later. Optionally create the root `.env` as above. Start each service in a separate terminal.

```bash
cd backend
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m uvicorn app.main:app --reload --no-access-log
```

```bash
cd frontend
npm ci
npm run dev
```

Open [the Vite development server](http://localhost:5173). Vite forwards `/api` to `http://127.0.0.1:8000`. Set `VITE_PROXY_TARGET` in the shell before starting Vite if the local API is on another address.

| Setting | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Empty | Server-only key for general AI answers |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model identifier |
| `GEMINI_TIMEOUT_SECONDS` | `20` | Overall provider call timeout, up to 60 seconds |
| `API_MAX_REQUEST_BYTES` | `65536` | Maximum chat request size in bytes |
| `API_CORS_ORIGINS` | Local Vite and Compose URLs in `.env.example` | Comma-separated origins for direct API requests |
| `FRONTEND_BIND_ADDRESS` | `0.0.0.0` without `.env` | Frontend host interface. The example opts into loopback for local development. |
| `FRONTEND_PORT` / `BACKEND_PORT` | `8080` / `8000` | Host ports for Compose |

### Tests

```bash
(cd backend && .venv/bin/python -m pytest -q)
(cd frontend && npm run build)
(cd frontend && npx playwright install chromium)
(cd frontend && npm run test:e2e)
```

Browser tests expect the Compose app on port 8080. Set `E2E_BASE_URL` for a different preview URL or `E2E_CHROME_PATH` for a locally installed Chromium-compatible browser. The browser regression suite uses fixtures for speech and provider output. Live Gemini and browser speech were exercised separately.

## Voice compatibility

| Conversation | Typed Gemini chat | Browser speech |
| --- | --- | --- |
| English | `en` | Recognition and playback exercised in Chrome on macOS. Voice selection prefers `en-IN`. |
| हिन्दी | `hi` | `hi-IN` recognition and playback exercised in Chrome on macOS. |
| भोजपुरी | `bho` | Recognition requires confirmed on-device support for `bho`. The tested Chrome environment used typed input. Playback prefers a matching voice, with optional Hindi approximation. |
| मगही | `mag` | Recognition requires confirmed on-device support for `mag`. The tested Chrome environment used typed input. Playback prefers a matching voice, with optional Hindi approximation. |

The browser exposed English and Hindi voices during testing. Hindi playback for Bhojpuri and Magahi requires opt-in and is labelled as an approximation. Gemini returned live text in all four modes. Bhojpuri and Magahi fluency still needs review by speakers. [Web Speech API specification](https://wicg.github.io/speech-api/)

For a future dialect speech service, BHASHINI lists Bhojpuri ASR models, and IISc's SraVaani model card documents Bhojpuri and Magahi benchmarks and self-hosting options. Production selection would require evaluating recordings from target users and reviewing data terms, deployment cost, and accuracy. [BHASHINI model catalog](https://bhashini-developer-portal.bhashini.co.in/docs/get-started/models) · [SraVaani model card](https://huggingface.co/ARTPARK-IISc/SraVaani-1.0)

### Troubleshooting

- **No AI answers** · Check `/api/v1/health`. `configured` means a key is present. Provider errors can still occur with a configured key. Correct the key or model, then restart the backend.
- **Microphone unavailable** · Try on `localhost` or HTTPS in a browser that exposes Web Speech recognition. Check site permissions and the selected microphone. Every conversation language supports typed input.
- **Playback unavailable** · The browser must expose a matching voice. Check the operating system’s voice settings, enable the labelled Hindi approximation for Bhojpuri or Magahi, or read the answer.
- **Ports already in use** · Change `FRONTEND_PORT` and `BACKEND_PORT` in `.env`. The frontend still routes through its own origin.

## Safety and privacy

SwasthyaVaani provides general educational information. A qualified clinician or pharmacist should guide individual diagnosis, treatment, and medication decisions. In an emergency, contact local emergency services immediately. The emergency rules cover a limited set of phrases and cannot assess urgency reliably. [Safety and privacy details](docs/security-and-safety.md)

The app has no accounts or conversation database. Browser speech services may process microphone audio. The API receives the submitted text and up to four prior AI turns for the selected conversation language. For general answers, Gemini processes that text under its data terms. Keep names, contact details, and identifying health records out of prompts. [Gemini API terms](https://aistudio.google.com/docs/terms#data-use-unpaid)

## Repository guide

| Path | Contents |
| --- | --- |
| `frontend/` | React, TypeScript, Vite, Tailwind, Framer Motion, Lucide, Web Speech adapters, and Playwright |
| `backend/` | FastAPI, Pydantic, HTTPX, Gemini integration, and pytest |
| `docker-compose.yml` | Local web and API services with health checks |
| `docs/` | [Architecture](docs/architecture.md), [API](docs/api-documentation.md), [Safety](docs/security-and-safety.md), [Hackathon requirements](docs/hackathon-requirements.md), [Demo script](docs/demo-script.md), [Pitch PDF](docs/SwasthyaVaani-Pitch.pdf), and [Delivery report](docs/delivery-report.md) |

The [desktop capture](docs/images/desktop.png), [mobile capture](docs/images/mobile.png), and pitch materials document the original Round 2 submission.

[MIT License](LICENSE)
