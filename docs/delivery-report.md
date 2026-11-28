# SwasthyaVaani delivery report

The Hindi-first prototype starts with Docker Compose from a checkout containing no `.env` file or Gemini key. The judge screen retains questions when AI is unconfigured and returns labeled emergency guidance for selected urgent reports. A separate configured local instance passed live Hindi Gemini generation.

## Implementation milestones

| Phase | Delivered in | Verification and outcome |
| --- | --- | --- |
| 1. Audit and plan | Existing Git history, [requirements matrix](hackathon-requirements.md) | Verified public repository, `main`, initial commit, and existing files. Mapped the organizer rules provided by the project owner. |
| 2. Foundation | `frontend/package.json`, `frontend/vite.config.ts`, `backend/requirements.txt`, `.env.example` | Installed Node and Python dependencies. Started Vite and Uvicorn locally. |
| 3. Frontend | `frontend/src/App.tsx`, components and styles | Built with TypeScript and Vite. Inspected Chrome layouts at 320, 390, 768, 1024, and 1440 pixels. Checked keyboard entry, mobile navigation, and bundled Devanagari font loading. |
| 4. Backend | `backend/app`, `backend/tests` | Verified running health and info routes, validation, and the Hindi missing-key response. |
| 5. AI | `backend/app/services/ai_service.py` and `prompt.py` | Tested the Gemini request and response contract, rate limits, rejected credentials, safety refusals, and timeouts with an HTTPX mock. Confirmed two live Gemini 3.5 Flash-Lite replies in Hindi through Compose. The follow-up used the first turn as context. |
| 6. Voice | `frontend/src/hooks/useVoice.ts` and speech services | Verified native Chrome transcription with synthetic Hindi microphone input. Submitted an edited native transcript and started and stopped Hindi playback with macOS Lekha on the real safety response. |
| 7. Integration | `frontend/src/hooks/useHealthChat.ts`, `frontend/tests/e2e` | Browser tests covered review and editing, typed input, a loading state, rendered replies, playback controls, history, and clearing. Speech events and provider success were fixtures. Emergency and missing-key responses came from the running API. |
| 8. Quality and safety | API error handling, request limits, app guidance and both test suites | `python -m pytest -q` passed 32 tests. `npm run test:e2e` passed 9 tests on the keyless Compose checkout in Chrome. The suite includes offline and unsupported speech fallback. |
| 9. Docker | Both Dockerfiles, `docker-compose.yml`, `frontend/nginx.conf` | `docker compose up --build --detach --wait` built both images and reached healthy status without `.env`. Verified the default frontend port `8080` and used port `8081` for the isolated test to keep the configured demo running separately. |
| 10. Documentation | [README](../README.md), [architecture](architecture.md), [API](api-documentation.md), [safety](security-and-safety.md) | Checked setup and API names against the running app. Preserved the original MIT license. |
| 11. Hackathon assets | [Demo script](demo-script.md), [pitch content](pitch-deck.md), `docs/images/` | Prepared the [10-page pitch PDF](SwasthyaVaani-Pitch.pdf) with selectable text and checked screenshots from the real application. Recorded a 1:12 demo of native Hindi capture, live Gemini follow-up, playback controls and labeled safety guidance. The recording discloses its prerecorded microphone sample. The voice track uses the same Hindi voice and exact recorded answer. |
| 12. Final audit | [Requirements matrix](hackathon-requirements.md) | Checked the build, tests, ignore rules, and staged source for common key patterns. Verified the core requirements against the supplied rules. The YouTube upload and one-time submission are manual steps. |

The browser tests ran with Chrome 158.0.8127.37 on macOS. Device recognition and Hindi voice availability may differ on other systems. [Gemini model and price](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite)

## Before submitting

1. Upload the demo to YouTube as public or unlisted and check that the link opens while signed out.
2. Verify the organizer portal's time zone for the 30 November 11:59 p.m. deadline. Open the public repository and PDF from the links or files you intend to submit.
3. Submit one entry with the GitHub repository, YouTube demo link, and pitch PDF. A hosted app link is optional.
