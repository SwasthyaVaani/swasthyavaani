# Hackathon requirements and evidence

## Round 2 submission

This matrix uses the official rules excerpt supplied by the project owner in the conversation. The excerpt gives 30 November at 11:59 p.m. as the deadline. Confirm the time zone in the submission portal and leave time for video processing.

| Requirement | Evidence and status |
| --- | --- |
| One submission | Prepare one complete entry containing the public repository, YouTube demo, and pitch PDF. The project owner submits the final entry. |
| Public GitHub repository | [SwasthyaVaani repository](https://github.com/SwasthyaVaani/swasthyavaani). Verify the final revision and access while signed out. |
| Compose starts the main screen on an exposed port without an `.env` file or API keys | `docker compose up --build` serves the Hindi main screen at `http://localhost:8080`. An isolated checkout with no `.env` started both healthy services and rendered the real main screen. The isolated smoke used port 8081 to avoid the active demo. The default Compose mapping publishes port 8080. Live generation requires a backend key. |
| `.env.example` uses placeholders | Root `.env.example` gives optional variable names and defaults, with an empty provider-key value. |
| Approximately 300 or more lines of original code | Counted 1,546 lines across handwritten Python and TypeScript application source, including comments and blank lines. The implementation exceeds the threshold before tests and documentation are counted. |
| Public or unlisted YouTube video up to three minutes | The 1:12 upload-ready MP4 shows actual native transcription, live Gemini replies, playback controls, and the safety result. YouTube upload and signed-out link verification are pending. [Demo script](demo-script.md) |
| PDF pitch with readable text | [Pitch PDF](SwasthyaVaani-Pitch.pdf) covers the problem and solution, target users and contextual count, dependencies and costs, outage behavior, initial acquisition and scale. [Versioned outline](pitch-deck.md) |
| Live deployment URL is optional for bonus consideration | Local Compose review is the primary path. Include a live link only if deployed and verified. |

## Product implementation checks

| Workflow | Evidence |
| --- | --- |
| Hindi speech recognition and transcript editing | Native Chrome recognized synthetic Hindi audio through a media track. Browser tests exercised transcript editing and submission. Recognition availability depends on the browser and device. |
| Hindi generation and follow-up | Two live Gemini 3.5 Flash-Lite turns through Compose returned Hindi text. The second used the same conversation ID and first-turn context. Thirty-two backend tests passed, including mocked provider calls. |
| Hindi speech playback and stop | Native Chrome on macOS started and stopped Hindi playback using the Lekha voice on an actual safety response. |
| Typed fallback | Browser tests exercised typing against Compose. General AI success in the automated browser suite uses an explicit fixture. |
| Missing provider and safety path | Live local API checks verified the urgent-help response and the unconfigured-provider error. Use synthetic prompts for free-tier demos. |
| Running app and screenshots | Both Compose services became healthy. Same-origin health and info calls passed. Nine Playwright tests passed against the keyless Compose build. Screenshots show the running [desktop](images/desktop.png) and [mobile](images/mobile.png) app. |
