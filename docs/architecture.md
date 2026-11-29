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
    UI->>Speech: Start recognition with the selected language tag
    Speech-->>UI: Recognition state and transcript
    Person->>UI: Review or type the question and submit
    UI->>API: POST /api/v1/chat
    alt A priority phrase matches
        API-->>UI: Emergency safety message
    else Key absent
        API-->>UI: 503 with ai_unconfigured
    else General question with key
        API->>Gemini: Safety policy, selected language style, and bounded context
        Gemini-->>API: Structured answer and urgency or provider error
        API-->>UI: Validated answer or sanitized error
    end
    opt Person selects playback and a compatible voice is available
        Person->>UI: Play response
        UI->>Speech: Speak with a voice for the actual reply language
    end
```

## Frontend

The preferences provider loads appearance, website language, conversation language, voice, and accessibility settings from local storage. A small script applies saved appearance in the document head before React loads. System mode tracks OS colour changes. Shared CSS tokens style the app and Settings drawer in each theme and palette.

`useHealthChat` owns drafts, the conversation, request state, and retries. The fetch adapter uses same-origin `/api` paths. Each conversation language has its own draft and ID. A request sends up to four successful AI turns for that language. Safety guidance remains visible in the history and stays out of provider context. An in-flight guard prevents repeat submissions. Clearing the conversation aborts the active client request.

`useVoice` starts recognition from a user gesture and switches to listening on the browser's start event. Modern Chrome passes the permitted microphone track explicitly and releases it when capture ends or is cancelled. Older implementations manage capture through the recognizer. Bhojpuri and Magahi use their exact tags when the browser confirms on-device recognition, otherwise the user can type. Final transcripts land in the editable composer for review. Playback prefers matching voices, uses the actual reply language, and offers a labelled Hindi approximation for dialect replies when the person enables it. A new playback request cancels the previous one.

## Backend

FastAPI routes expose health, product information, and chat. Request and response models constrain the API shape, language, and sizes. A bounded phrase matcher routes selected acute reports to fixed English or Hindi emergency guidance. Other requests go to Gemini with the shared health policy and the selected language's style instructions. A model urgency flag can also trigger the fixed guidance. The API distinguishes the requested language, actual answer language, and safety notice language. It sanitizes errors and reports key configuration in the health response.

## Deployment

Vite proxies `/api` to the local backend during development. Docker builds frontend assets with Node and serves them through Nginx. Nginx proxies `/api/` to FastAPI on the Compose network and serves the frontend from the same origin. The frontend waits for the backend process health check. `.env` values go to the backend service at runtime and credentials are absent from both build contexts.

The keyless judge build publishes the frontend port to the host. The example environment binds the frontend to loopback for a local configured demo. The backend host port always binds to loopback. An HTTPS deployment needs a TLS endpoint and a review of provider terms, audience, and operational controls before public use.
