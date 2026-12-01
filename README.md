# SwasthyaVaani — Multilingual AI-Powered Healthcare Documentation

<p align="center">
  <img src="docs/assets/swasthyavaani-banner.png" alt="SwasthyaVaani — Healthcare in the language people speak" width="100%">
</p>

<p align="center">
  <strong>Making healthcare conversations easier to understand, document, and review.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Project-Healthcare%20AI-7357D5?style=for-the-badge" alt="Healthcare AI">
  <img src="https://img.shields.io/badge/AI-Multilingual-16A085?style=for-the-badge" alt="Multilingual AI">
  <img src="https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/Frontend-React-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React">
  <img src="https://img.shields.io/badge/Containerized-Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker">
  <img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" alt="MIT License">
</p>

---

## 1. Overview

**SwasthyaVaani (स्वास्थ्यवाणी)** is an AI-assisted, multilingual healthcare documentation platform designed to help patients and community health workers communicate health concerns in familiar languages and convert those conversations into structured digital patient intake reports.

In many primary healthcare settings, patients explain their symptoms in their preferred regional language, while healthcare workers must manually interpret, organize, document, and communicate that information to clinicians.

This process can create documentation workload, repeated data entry, communication gaps, and delays.

SwasthyaVaani aims to simplify this workflow through voice-enabled patient intake, AI-assisted information organization, human verification, clinician review, and downloadable digital reports.

The platform also includes a separate **General Health Assistant** for accessible healthcare education and general health-related questions.

### Our vision

Make essential healthcare information and digital documentation more accessible to people, regardless of the language they speak.

---

## 2. The Problem

Consider a patient visiting a rural primary healthcare centre.

1. The patient describes their health concerns in Bhojpuri, Hindi, or another familiar language.
2. A community health worker listens to the patient.
3. The worker manually records symptoms and relevant information.
4. Physical reports accumulate and are subsequently shared with a doctor.
5. The clinician must read and interpret the documentation before deciding on the next steps.

This workflow can result in:

- Significant manual documentation workload.
- Language-related communication difficulties.
- Repeated information entry.
- Inconsistent patient records.
- Delays in sharing information with clinicians.
- Potential loss of important patient-reported details.

## 3. Our Solution

SwasthyaVaani introduces an AI-assisted digital documentation workflow.

Instead of relying entirely on manual report preparation, the platform helps capture patient concerns through voice or text, organize the information into structured sections, allow corrections, and make verified records available for clinical review.

**The key principle: AI assists with documentation; humans remain responsible for verification and clinical decisions.**

---

## 4. Key Features

### 4.1 Multilingual Patient Intake

Patients can communicate their concerns in familiar languages instead of being restricted to English.

Supported interface and conversation language options include:

- English
- Hindi
- Bhojpuri
- Magahi

The platform is designed to support voice-based and typed input, with transcript review and correction before information is finalized.

Language availability may vary depending on the speech-recognition and AI provider capabilities configured for the application.

### 4.2 AI-Assisted Medical Documentation

Patient statements can be organized into structured intake information, helping healthcare workers prepare consistent digital documentation.

The intended documentation structure includes:

| Section | Description |
|---|---|
| Chief complaint | Main reason for the patient's visit |
| Symptoms | Patient-reported symptoms |
| Duration | How long the concern has been present |
| Severity | Severity when explicitly described |
| Medical history | Relevant history provided by the patient |
| Medications | Current medications, when reported |
| Allergies | Reported allergies |
| Additional observations | Relevant information recorded during intake |

The original patient statement should remain accessible alongside the structured information.

AI-generated organization must not be treated as independently verified medical findings.

### 4.3 Patient Confirmation

Patients and authorized healthcare workers can review the captured information before it is finalized.

This workflow helps identify transcription errors, misunderstandings, and missing details before the report moves to the next stage.

### 4.4 Health Worker Dashboard

The health worker workflow supports patient documentation and verification.

Core workflow areas include:

- Patient records.
- New patient intake.
- Patient visit information.
- Pending verification.
- Verified records.
- Report preview.
- Search and filtering.
- Patient history.

### 4.5 Clinician Review

Structured patient intake information can be made available to authorized clinicians for review.

The review workflow is intended to provide:

- Original patient statements.
- Structured intake information.
- Patient-reported history.
- Health worker observations.
- Review status.
- Clinician notes.
- Report history.

Clinical decisions remain with qualified healthcare professionals.

### 4.6 Digital Patient Reports

SwasthyaVaani supports printable patient intake documentation.

The intended report includes:

- Patient and visit identifiers.
- Date and time.
- Preferred language.
- Original patient statement.
- Structured patient-reported information.
- Health worker observations.
- Verification status.
- Clinician review information, where available.
- Healthcare disclaimer.

Authorized users can generate and download PDF reports where the required functionality is configured.

### 4.7 Separate General Health Assistant

SwasthyaVaani also provides a General Health Assistant, separate from the patient documentation workflow.

It is designed to answer a broad range of general healthcare education questions, including:

- Nutrition and hydration.
- Sleep and physical activity.
- Hygiene and preventive healthcare.
- General health awareness.
- Common health concerns.
- Maternal and child health education.
- When to seek professional medical assistance.

The assistant supports language selection and is intended to make general healthcare information more accessible.

It is not a replacement for a doctor, diagnostic system, or emergency medical service.

### 4.8 User Experience and Accessibility

The application is designed around a clean, accessible healthcare interface.

User interface capabilities include:

- English-first website interface.
- Independent conversation-language selection.
- Dark mode.
- Light mode.
- System/device theme.
- Multiple accent colour themes.
- Responsive layouts.
- Voice and text interaction.
- Clear feedback and error states.

---

## 5. Application Architecture

SwasthyaVaani follows a modular frontend-backend architecture.

The React frontend provides the user interface, while the FastAPI backend manages application APIs, patient documentation workflows, AI service integration, and report-related operations.

### High-level architecture

```mermaid
flowchart TB
    U["Patients / Health Workers / Clinicians"]

    subgraph FRONTEND["Frontend — React"]
        UI["Responsive Web Application"]
        LANG["Language and Theme Settings"]
        VOICE["Voice and Text Input"]
        DASH["Patient and Clinician Dashboards"]
        REPORTUI["Report Preview and Download"]
    end

    subgraph BACKEND["Backend — FastAPI"]
        API["REST API Layer"]
        AUTH["Authentication and Access Control"]
        PATIENT["Patient and Visit Management"]
        INTAKE["Patient Intake Processing"]
        DOC["AI-Assisted Documentation"]
        REVIEW["Verification and Clinical Review"]
        PDF["PDF Report Generation"]
        ASSIST["General Health Assistant"]
    end

    subgraph SERVICES["External and Supporting Services"]
        STT["Speech Recognition"]
        LLM["AI / Language Model Provider"]
        TTS["Speech Synthesis"]
    end

    DB[("Configured Data Storage")]

    U --> UI
    UI --> LANG
    UI --> VOICE
    UI --> DASH
    UI --> REPORTUI

    LANG --> API
    VOICE --> API
    DASH --> API
    REPORTUI --> API

    API --> AUTH
    API --> PATIENT
    API --> INTAKE
    API --> DOC
    API --> REVIEW
    API --> PDF
    API --> ASSIST

    INTAKE --> STT
    DOC --> LLM
    ASSIST --> LLM
    ASSIST --> TTS

    PATIENT --> DB
    INTAKE --> DB
    DOC --> DB
    REVIEW --> DB
    PDF --> DB
```

*Note: This is a conceptual system architecture. Actual integrations and data persistence depend on the configured implementation.*

### Technology Stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React | User interface and interactions |
| Frontend tooling | Vite | Development and production build |
| Backend | Python, FastAPI | REST APIs and application logic |
| Data validation | Pydantic | Request and response validation |
| AI integration | Configured AI provider | Language understanding and documentation assistance |
| Speech processing | Configured speech services / browser capabilities | Voice input and output |
| PDF generation | Backend PDF tooling | Printable patient reports |
| Containerization | Docker | Reproducible application environment |
| Orchestration | Docker Compose | Running application services together |
| Web serving | Nginx, where configured | Frontend serving and API proxying |

---

## 6. Patient Documentation Workflow

The primary workflow is designed around preserving the patient's original statement while making the information easier for healthcare professionals to review.

```mermaid
flowchart TD
    A["Patient visits healthcare centre"]
    B["Patient registration / visit creation"]
    C["Voice or text-based concern capture"]
    D["Speech recognition, where applicable"]
    E["Transcript review and correction"]
    F["AI-assisted information organization"]
    G["Patient / authorized worker confirmation"]
    H["Health worker verification"]
    I["Clinician review"]
    J["Digital patient intake report"]
    K["PDF generation and download"]

    A --> B --> C --> D --> E --> F --> G --> H --> I --> J --> K
```

### Workflow principles

1. Preserve the patient's original words.
2. Make transcription editable.
3. Do not invent missing medical information.
4. Distinguish patient-reported information from worker observations.
5. Require appropriate human verification.
6. Keep clinical decision-making with qualified clinicians.

---

## 7. General Health Assistant Workflow

The General Health Assistant operates independently of the patient intake and documentation process.

```mermaid
flowchart TD
    A["User opens General Health Assistant"]
    B["Selects preferred conversation language"]
    C["Asks a question through voice or text"]
    D["Input processing"]
    E["AI generates general health information"]
    F["Response displayed in selected language"]
    G["Speech playback, where supported"]
    H["Safety guidance and clinician referral when appropriate"]

    A --> B --> C --> D --> E --> F
    F --> G
    F --> H
```

The assistant is intended for educational purposes, not diagnosis, treatment decisions, or prescription recommendations.

---

## 8. Repository Structure

The repository is organized into frontend, backend, and supporting documentation components.

```text
swasthyavaani/
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── assets/
│   │   ├── core/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── tests/
│   │   └── main.py
│   │
│   ├── Dockerfile
│   ├── requirements.txt
│   └── requirements-dev.txt
│
├── frontend/
│   ├── public/
│   ├── src/
│   ├── tests/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   └── vite.config.ts
│
├── docs/
│   ├── assets/
│   ├── architecture/
│   └── guides/
│
├── docker-compose.yml
├── .env.example
├── .gitignore
├── LICENSE
└── README.md
```

*The structure above describes the intended organization; retain the actual repository's filenames and directories if they differ.*

---

## 9. Getting Started

You can run SwasthyaVaani locally using Docker Compose.

### Prerequisites

Install:

- [Git](https://git-scm.com/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- A configured AI provider API key, if required by the enabled AI functionality.

### Step 1 — Clone the repository

```bash
git clone https://github.com/SwathyaVaani/swasthyavaani.git

cd swasthyavaani
```

### Step 2 — Configure environment variables

Create a local environment file using the example configuration:

```bash
cp .env.example .env
```

Open `.env` and configure the required values.

For example, if the project uses Gemini:

```env
GEMINI_API_KEY=your_api_key_here
```

Use the actual variable names documented in `.env.example` and the backend configuration.

**Never commit your `.env` file or expose API credentials in frontend code.**

### Step 3 — Start the application

Ensure Docker Desktop is running, then execute:

```bash
docker compose up --build
```

Docker Compose builds and starts the configured application services.

### Step 4 — Open the application

Use the frontend URL and port specified in the root `docker-compose.yml`.

For example, if the frontend maps port `8080`:

```text
http://localhost:8080
```

The backend API documentation may be available at:

```text
http://localhost:<backend-port>/docs
```

Check the actual port mappings in `docker-compose.yml`.

### Step 5 — Stop the application

```bash
docker compose down
```

To stop containers while retaining named volumes:

```bash
docker compose down
```

To rebuild after code changes:

```bash
docker compose up --build
```

---

## 10. Development Setup

For contributors who want to run frontend and backend independently, use the following as a starting point.

### Backend

```bash
cd backend

python -m venv .venv
```

Activate the environment.

macOS / Linux:

```bash
source .venv/bin/activate
```

Windows:

```powershell
.venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Run the FastAPI application using the actual application entry point:

```bash
uvicorn app.main:app --reload
```

### Frontend

Open another terminal:

```bash
cd frontend

npm install

npm run dev
```

Use the local URL printed by Vite.

Ensure the frontend API configuration points to the running backend.

---

## 11. Testing

Testing is important because the platform handles sensitive healthcare-related information and multiple connected workflows.

### Backend tests

```bash
cd backend

pytest
```

### Frontend tests

Run the test scripts configured in `frontend/package.json`.

For example:

```bash
cd frontend

npm test
```

If the repository uses a different test command, follow its package scripts.

### Recommended end-to-end test

Use synthetic patient data to verify the complete documentation workflow:

```text
Patient Registration
        ↓
New Patient Visit
        ↓
Voice / Text Intake
        ↓
Transcript Review
        ↓
AI-Assisted Documentation
        ↓
Patient Confirmation
        ↓
Health Worker Verification
        ↓
Clinician Review
        ↓
PDF Report Generation
        ↓
Report Download
```

Also test the General Health Assistant independently.

Record actual test results rather than assuming that a successful build means the application is fully functional.

---

## 12. Privacy, Safety and Responsible AI

Healthcare applications require careful handling of user information.

SwasthyaVaani is designed as an AI-assisted documentation and healthcare education platform.

Important principles:

- AI-generated documentation is not a substitute for clinical verification.
- Patient-reported information must remain distinguishable from verified clinical observations.
- The application must not invent patient history or symptoms.
- Access to patient records should be restricted to authorized users.
- API keys and credentials must remain private.
- Synthetic data should be used for public demonstrations and testing.
- Sensitive patient information should not be exposed through application logs.
- General health information must not be presented as a definitive diagnosis.
- Users should be encouraged to consult qualified healthcare professionals for diagnosis and treatment.
- Emergency symptoms require appropriate urgent medical assistance.

**SwasthyaVaani is not intended to replace doctors, qualified healthcare professionals, or emergency medical services.**

---

## 13. Current Scope and Limitations

The project is intended to support multilingual patient intake, AI-assisted documentation, healthcare worker verification, clinician review, and general healthcare education.

Actual functionality depends on the implementation and configured external services.

Some capabilities, particularly regional-language speech recognition and speech synthesis, may vary by provider, browser, operating system, and language.

Bhojpuri and Magahi support should be evaluated using real speakers and representative language samples. A Hindi transcription or response should never be presented as verified Bhojpuri or Magahi output.

The platform should not be described as clinically validated or production-certified without the necessary independent validation, security assessment, and regulatory review.

---

## 14. Roadmap

The following areas represent potential directions for future development:

- Improved Bhojpuri and Magahi speech recognition.
- Better handling of regional accents and dialect variations.
- Additional Indian language support.
- Offline and low-connectivity workflows.
- More comprehensive patient visit history.
- Improved clinician review and reporting.
- Stronger privacy and access-control mechanisms.
- Healthcare information source grounding.
- Interoperability with appropriate healthcare information systems.
- Field testing with community health workers and primary healthcare centres.

---

## 15. Screenshots and Product Gallery

The following screenshots should be added to `docs/assets/` to help contributors, reviewers, and hackathon judges understand the application.

| Screenshot | Suggested file |
|---|---|
| Application homepage | `homepage.png` |
| Patient intake interface | `patient-intake.png` |
| Voice interaction | `voice-interaction.png` |
| Structured patient report | `patient-report.png` |
| Health worker dashboard | `health-worker-dashboard.png` |
| Clinician review | `clinician-review.png` |
| General Health Assistant | `health-assistant.png` |
| PDF report preview | `pdf-report.png` |

Once these files have been added, display them in the README using:

```markdown
<p align="center">
  <img src="docs/assets/homepage.png" width="85%" alt="SwasthyaVaani homepage">
</p>

<p align="center">
  <em>Designed to make healthcare conversations easier to capture and understand.</em>
</p>
```

Use genuine screenshots from the working application. Do not use mockups as evidence of implemented functionality.

---

## 16. Contributing

Contributions, suggestions, and feedback are welcome.

A suggested contribution workflow:

1. Fork the repository.
2. Create a feature branch.
3. Make focused changes.
4. Run relevant tests.
5. Verify Docker compatibility where applicable.
6. Submit a pull request describing the changes.

Keep patient data private and use synthetic data in examples and tests.

---

## 17. Project Information

**Project:** SwasthyaVaani (स्वास्थ्यवाणी)

**Category:** AI for Healthcare Accessibility and Digital Documentation

**Primary users:** Patients, community health workers, and clinicians.

**Primary focus:** Multilingual patient communication and AI-assisted healthcare documentation.

**License:** MIT

**Repository:** [SwasthyaVaani on GitHub](https://github.com/SwathyaVaani/swasthyavaani)

---

## 18. Acknowledgement

SwasthyaVaani is built around a simple idea:

**A patient's language should not become a barrier to documenting their health concerns.**

By combining multilingual interaction, AI-assisted documentation, human verification, and digital reporting, the project aims to make healthcare communication more accessible and documentation workflows more efficient.

<p align="center">
  <strong>SwasthyaVaani — Healthcare in the language people speak.</strong>
</p>

<p align="center">
  Made with the vision of more accessible healthcare for India.
</p>
