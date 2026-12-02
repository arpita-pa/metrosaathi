
# MetroSaathi — Missed Stop Recovery

A modular, full-stack prototype for the **Missed Stop Recovery** feature of **MetroSaathi** (Pune Metro commuter companion). Built so it can run standalone today and be dropped cleanly into a larger MetroSaathi GitHub repository.

## Features

- **Verified Pune Metro Data (`verifiedPuneMetro.js`)**:
  - **Line 1 (Purple Line)**: 14 ordered stations from `PCMC Bhavan` to `Swargate`.
  - **Line 2 (Aqua Line)**: 16 ordered stations from `Vanaz` to `Ramwadi`.
  - **Interchange**: `Civil Court` connecting Purple Line and Aqua Line.
- **Separated Sample Scenarios (`sampleScenarios.js`)**: Quick-try commuter scenarios kept strictly separate from verified network data.
- **Route Graph & Missed Stop Detection**:
  - Detects `MISSED`, `MISSED_INTERCHANGE`, `APPROACHING`, `INTERCHANGE_REQUIRED`, and `ARRIVED`.
  - Uses a `(stationId, lineId)` route graph (`routeGraph.js`) with Dijkstra shortest-path routing across lines and interchanges.
  - Shows **Next Station**, **Opposite-Direction Platform Instructions**, **Target Destination**, and a **Visual Route Timeline**.
- **Gemini AI Assistant**: Node.js integration using `@google/genai` (`gemini-3.5-flash-lite`) via `POST /api/missed-stop/recover` and `POST /api/missed-stop/explain` in **English**, **Hindi**, and **Marathi**, strictly grounded in the backend route with automatic fallback if unavailable.

## Project Structure

```text
metrosaathi/
├── backend/
│   ├── data/
│   │   ├── verifiedPuneMetro.js       # Verified Pune Metro corridors, stations & interchange
│   │   └── sampleScenarios.js         # Sample test scenarios (separate from verified data)
│   ├── routes/missedStopRoutes.js     # Express router (/api/missed-stop/*)
│   ├── services/
│   │   ├── routeGraph.js              # Directed metro graph + shortest-path solver
│   │   ├── routeRecoveryService.js    # Missed stop & interchange detection engine
│   │   └── geminiService.js           # @google/genai integration + fallback
│   ├── tests/
│   │   └── missedStopDetection.test.js # Automated scenario tests (node --test)
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── frontend/
    ├── src/
    │   ├── data/
    │   │   ├── verifiedPuneMetro.js   # Verified frontend station dataset
    │   │   └── sampleScenarios.js     # Sample demo presets
    │   └── features/missed-stop-recovery/
    │       ├── api/recoveryApi.js
    │       ├── components/
    │       │   ├── StationSelectorForm.jsx
    │       │   ├── RecoveryStatusBanner.jsx
    │       │   ├── RouteTimeline.jsx
    │       │   └── GeminiAssistantCard.jsx
    │       ├── MissedStopRecovery.jsx
    │       ├── MissedStopRecovery.css
    │       └── index.js
    ├── package.json
    └── vite.config.js
```

## How to Run & Test

### 1. Run Backend Tests

```bash
cd backend
npm test
```

### 2. Start Backend & Frontend

```bash
# Terminal 1 (Backend on http://localhost:5000)
cd backend
copy .env.example .env
npm run dev

# Terminal 2 (Frontend on http://localhost:5173)
cd frontend
npm run dev
```

## Integrating into a Larger MetroSaathi Repo

- **Frontend**: Copy `frontend/src/features/missed-stop-recovery/`, `frontend/src/data/verifiedPuneMetro.js`, and `frontend/src/data/sampleScenarios.js`, then render `<MissedStopRecovery />` from `index.js`.
- **Backend**: Copy `backend/routes/missedStopRoutes.js`, `backend/services/`, and `backend/data/`, then mount `app.use('/api/missed-stop', missedStopRoutes)`.

