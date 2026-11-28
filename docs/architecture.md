# Architecture

The application has two services and no database. The React client keeps the draft and conversation in memory. FastAPI validates messages and uses a single HTTPX client for Gemini calls. The browser handles speech capture and synthesis and may use its vendor's network for recognition.

```mermaid
sequenceDiagram
    actor Person
    participant UI as React application
    participant Speech as Browser speech APIs
    participant API as FastAPI
    participant Gemini as Gemini Developer API
    Person->>UI: Press microphone
    UI->>Speech: Start hi-IN recognition
    Speech-->>UI: Recognition state and transcript
    Person->>UI: Review or type Hindi question and submit
    UI->>API: POST /api/v1/chat
    alt A priority phrase matches
        API-->>UI: Emergency safety message
    else Key absent
        API-->>UI: 503 with ai_unconfigured
    else General question with key
        API->>Gemini: System prompt, message and bounded context
        Gemini-->>API: Generated text or provider error
        API-->>UI: Validated answer or sanitized error
    end
    opt Person selects playback and Hindi voice is available
        Person->>UI: Play response
        UI->>Speech: Speak in Hindi
    end
```

## Frontend

`useHealthChat` owns the draft, conversation, current request and retry state. Its fetch adapter uses same-origin `/api` paths. Successful AI answers contribute up to four previous turns to the next request. Emergency guidance turns are visible in history and excluded from provider context. An in-flight guard prevents repeat submissions and clearing the conversation aborts the active client request.

`useVoice` coordinates the browser adapters. Recognition starts from a user gesture, uses `hi-IN`, and switches to listening on the browser's start event. Modern Chrome passes the permitted microphone track explicitly and releases it when the capture ends or is canceled. Older implementations manage microphone capture through the recognizer. Interim text is provisional. The final transcript lands in the editable composer and requires a separate send action. Synthesis prefers a local `hi-IN` voice, then a matching remote or alternative Hindi voice. Playback can be stopped, and a new playback request cancels the previous one.

## Backend

FastAPI routes expose health, product information, and chat. Request and response models constrain the API shape, language and sizes. A bounded emergency phrase matcher routes selected current reports to a static, labeled safety message. Other requests go to Gemini with a separate system prompt for plain Hindi educational answers. The server sanitizes validation and provider errors. The health response reports configuration presence rather than upstream availability.

## Deployment

Vite proxies `/api` to the local backend during development. Docker builds frontend assets with Node and serves them through Nginx. Nginx proxies `/api/` to FastAPI on the Compose network and serves the frontend from the same origin. The frontend waits for the backend process health check. `.env` values go to the backend service at runtime and credentials are absent from both build contexts.

The keyless judge build publishes the frontend port to the host. The example environment binds the frontend to loopback for a local configured demo. The backend host port always binds to loopback. An HTTPS deployment needs a TLS endpoint and a review of provider terms, audience, and operational controls before public use.
