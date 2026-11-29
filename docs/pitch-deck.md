# SwasthyaVaani pitch

[Read the submission pitch PDF](SwasthyaVaani-Pitch.pdf).

## 1. Product overview

General health information, spoken in Hindi. SwasthyaVaani lets adults ask an everyday health question aloud, check the words it heard, and listen to a plain-language answer on a supported device.

## 2. Problem and solution

Medical vocabulary and text-heavy interfaces can make a simple question hard to ask. SwasthyaVaani gives people a Hindi interface where they can speak or type, review what the browser recognized, and read or hear the reply. The product provides general health education and guidance to seek qualified care.

## 3. Product walkthrough

Ask **नींद का स्वास्थ्य पर क्या प्रभाव पड़ता है?** Review the editable transcript, display a live reply, and play it aloud. Type a follow-up in the same tab. The [demo script](demo-script.md) covers the recording.

![SwasthyaVaani desktop app with Hindi voice and text input](images/desktop.png)

## 4. Target users and potential reach

The first users are Hindi-preferring adults with everyday health questions and the adult caregivers who help them. The Census of India reported 528,347,193 people in its Hindi mother-tongue category in 2011. This is historical language context. It includes all ages and aggregates several reported mother tongues. Actual reach among adult users with supported devices and adoption remain unmeasured. [Census of India 2011, C-16, Statement 4](https://censusindia.gov.in/nada/index.php/catalog/42458/download/46089/C-16_25062018.pdf)

## 5. Architecture and dependencies

| Browser | FastAPI | Gemini API |
| --- | --- | --- |
| React and TypeScript interface, Web Speech API, editable transcript, and tab session | Validates requests and bounds context, checks urgent wording, uses a server-side provider key | Generates text when configured, under Hindi health-education instructions |

The application backend receives submitted text, including limited conversation context. A browser or operating-system speech service can handle audio independently of the app. [Speech recognition reference](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) · [Voice availability reference](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/getVoices)

## 6. Outage response

When browser recognition fails or the microphone is unavailable, typing remains available. If the device lacks a Hindi voice, the displayed answer remains usable. A model timeout or quota failure preserves the draft and returns a retryable error. Without a key, the main screen and independent safety rule work, and the app shows the configuration status.

## 7. Costs and sustainability

Gemini 3.5 Flash-Lite has a quota-limited free tier for synthetic demos. On 28 November 2026, standard paid rates were USD $0.30 per million input tokens and $2.50 per million output tokens, including thinking tokens. As an illustration, 1,000 answers at 1,000 input and 500 output tokens each would cost USD $1.55 in model usage. Hosting and taxes are separate. Measure token usage, set usage limits, and confirm pricing and data terms before expanding. [Gemini API pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) · [Gemini API terms](https://aistudio.google.com/docs/terms)

## 8. Safety and privacy

The assistant provides general education, presents immediate-help guidance for some urgent phrases, and keeps conversation state in the browser tab. Submitted text may reach the provider. Use scripted examples with synthetic information for demos. Review provider data terms, intended adult audience and acceptable use before a public pilot.

## 9. Launch, acquisition, and scale

Ask local digital-literacy facilitators and community groups to invite a small group of adult Hindi-preferring volunteers to a moderated pilot. Observe task completion, transcript corrections, playback, and comprehension on common phones using scripted examples. If results support expansion, distribute a short Hindi walkthrough through participating groups and opt-in messaging. Monitor provider capacity, outages, and costs. Add languages after native-speaker safety review and device testing.

## 10. Repository and judging

Run `docker compose up --build` and open `http://localhost:8080`. The default judge build starts without an `.env` file or API key. The configured build was verified with two live Hindi Gemini turns and native Chrome transcription and playback using test audio. See the [requirements matrix](hackathon-requirements.md) for verification status. [Project repository](https://github.com/SwasthyaVaani/swasthyavaani)
