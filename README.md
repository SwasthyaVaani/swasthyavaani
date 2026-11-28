# SwasthyaVaani · स्वास्थ्यवाणी

SwasthyaVaani is a Hindi-first voice assistant for general healthcare information. It gives Hindi-speaking adults and caregivers a way to ask questions in everyday language and read or listen to the answer. The MVP supports Hindi (`hi-IN`). Additional Indian languages and dialects are planned.

![SwasthyaVaani desktop interface](docs/images/desktop.png)

[Mobile preview](docs/images/mobile.png)

## How it works

1. Press the microphone and speak in Hindi, or type a question.
2. Review and edit the transcript before sending it.
3. Read the answer, listen with an available Hindi voice, or copy it.
4. Ask a follow-up or clear the conversation.

The app keeps the conversation in the open tab. The backend provides a clearly labeled emergency message for a limited set of urgent reports. General AI answers require a configured Gemini Developer API key.

```mermaid
flowchart LR
  U[User] -->|Speech or typing| F[React and TypeScript]
  F -->|Speech capture and playback| B[Browser Web Speech APIs]
  F -->|Reviewed text and bounded context| A[FastAPI]
  A -->|General educational requests| G[Gemini Developer API]
  A -->|Matching acute reports| S[Emergency guidance rules]
  A -->|Hindi answer or service status| F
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

Browser tests expect the Compose app on port 8080. Set `E2E_BASE_URL` for a different preview URL or `E2E_CHROME_PATH` for a locally installed Chromium-compatible browser. The suite exercises the real API's unconfigured and emergency paths and uses test doubles for speech events and a successful provider answer. The [demo script](docs/demo-script.md) covers the live smoke test with a configured key and a supported device.

### Troubleshooting

- **No AI answers** · Check `/api/v1/health`. `configured` means a key is present. Provider errors can still occur with a configured key. Correct the key or model, then restart the backend.
- **Microphone unavailable** · Try on `localhost` or HTTPS in a browser that exposes Web Speech recognition. Check site permissions and the selected microphone. The composer accepts typed Hindi whenever speech is unavailable.
- **Playback unavailable** · The browser must expose a Hindi voice. Check the operating system’s voice settings or read the on-screen answer.
- **Ports already in use** · Change `FRONTEND_PORT` and `BACKEND_PORT` in `.env`. The frontend still routes through its own origin.

## Safety and privacy

SwasthyaVaani provides general educational information. A qualified clinician or pharmacist should guide individual diagnosis, treatment, and medication decisions. In an emergency, contact local emergency services immediately. The emergency rules cover a limited set of phrases and cannot assess urgency reliably. [Safety and privacy details](docs/security-and-safety.md)

The app has no accounts or conversation database. Browser speech services may process microphone audio. The API receives the submitted text and up to four prior AI turns. For general answers, Gemini processes that text under its data terms. Keep names, contact details, and identifying health records out of prompts. [Gemini API terms](https://aistudio.google.com/docs/terms#data-use-unpaid)

## Repository guide

| Path | Contents |
| --- | --- |
| `frontend/` | React, TypeScript, Vite, Tailwind, Framer Motion, Lucide, Web Speech adapters, and Playwright |
| `backend/` | FastAPI, Pydantic, HTTPX, Gemini integration, and pytest |
| `docker-compose.yml` | Local web and API services with health checks |
| `docs/` | [Architecture](docs/architecture.md), [API](docs/api-documentation.md), [Safety](docs/security-and-safety.md), [Hackathon requirements](docs/hackathon-requirements.md), [Demo script](docs/demo-script.md), [Pitch PDF](docs/SwasthyaVaani-Pitch.pdf), and [Delivery report](docs/delivery-report.md) |

Future work includes testing Hindi across more browsers and accents, evaluating more Indian languages with native speakers, and testing provider behavior and privacy requirements before wider use.

[MIT License](LICENSE)
