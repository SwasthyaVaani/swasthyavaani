# Security, privacy, and healthcare safety

## Information scope

SwasthyaVaani offers general educational health information for adults. The Gemini system instructions call for simple Hindi, appropriate uncertainty, and referral to a qualified professional for individual decisions. They prohibit diagnosis, prescribing, dosage advice, and changes to prescribed medication. Generated answers can still be wrong or incomplete. The app displays a safety notice alongside each answer.

A limited rule set recognizes selected acute reports and returns a labeled emergency message without calling Gemini. It gives local emergency guidance and includes India's 112 number. It can miss emergencies or match a non-emergency. People should contact emergency services immediately when there is danger. [India Emergency Response Support System](https://www.mha.gov.in/emergency-response-support-system-erss)

## What data moves

| Data | Where it goes |
| --- | --- |
| Microphone audio | The browser may use its own speech recognition service. SwasthyaVaani's API receives text. |
| Draft and displayed history | React memory in the current tab. Clearing the conversation or reloading removes it from the app. |
| Submitted question and up to four previous AI turns | FastAPI. For general AI requests with a configured key, FastAPI forwards that text to Gemini. |
| Answer playback | The browser's Hindi voice. The voice may be supplied by the operating system or a speech service. |
| Copied answer | The device clipboard, after the person clicks copy. |

Use synthetic examples for the unpaid Gemini demo. Google restricts use in clinical practice and medical advice and sets requirements around adult audiences and handling personal data. Verify the applicable terms before any wider or data-bearing trial. [Use restrictions](https://aistudio.google.com/docs/terms#use-restrictions) · [Unpaid service data use](https://aistudio.google.com/docs/terms#data-use-unpaid)

## Application safeguards

- Keep the provider key in `.env` or in the backend process environment. Git and Docker build ignore rules exclude local environment files.
- Requests are validated for size and shape. The API returns sanitized errors and records upstream status categories without question text, answer text, raw provider errors, or credentials.
- The frontend renders generated output as text. The Docker web server sets a content security policy and limits microphone usage to the same origin.
- The judge build publishes the frontend host port. For a configured local demo, bind it to `127.0.0.1` as shown in `.env.example`. Browser permission and service availability vary by browser and OS.

Any public pilot needs a separate review of adult access, provider data terms, abuse controls, usage limits, and healthcare safety. This implementation has not undergone a regulatory or clinical assessment.
