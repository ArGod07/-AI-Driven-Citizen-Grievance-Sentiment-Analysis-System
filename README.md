# AI-Driven Citizen Grievance & Sentiment Analysis System

A deployable full-stack web app for analyzing citizen complaints, routing them to the correct government department, and assigning urgency using sentiment analysis.

This project is built for the Government/Public Sector use case and follows a dual-output NLP workflow:
- Department classification
- Sentiment and priority scoring

## Features

- Submit a citizen grievance in plain text
- Predict responsible department (Water, Electricity, Roads, Sanitation, Transport, Health)
- Predict complaint sentiment (Positive, Neutral, Negative, Critical)
- Assign a priority score from 0 to 100
- View dashboard summaries for departments, sentiment distribution, and recent complaints
- Plug in an external API later through a configurable source adapter

## Tech Stack

### Backend
- FastAPI
- scikit-learn
- pandas
- joblib
- SQLite

### Frontend
- React
- Vite
- CSS

### ML
- TF-IDF vectorization
- Logistic Regression baseline models

## Project Structure

```text
citizen-grievance-ai/
├─ backend/
│  ├─ app/
│  │  └─ main.py
│  ├─ data/
│  │  └─ grievances.csv
│  ├─ models/
│  ├─ requirements.txt
│  └─ train.py
├─ frontend/
│  ├─ src/
│  │  ├─ App.jsx
│  │  ├─ main.jsx
│  │  └─ index.css
│  ├─ index.html
│  └─ package.json
├─ .gitignore
├─ Dockerfile
├─ render.yaml
└─ README.md
```

## Problem Statement

Government grievance handling often suffers from delayed routing, manual review, and poor prioritization. This project uses NLP to automatically classify complaints into departments and score urgency based on sentiment so officials can triage issues faster.

## Dataset

The model is trained on a **synthetic 311-style grievance dataset adapted for Indian public-sector use**.

### Why this dataset?
The internship brief allows using a dataset of public grievances or civic feedback and explicitly mentions synthetic 311 service request data as an acceptable example. For that reason, this project uses a custom synthetic dataset with Indian municipal/government categories such as:
- Water
- Electricity
- Roads
- Sanitation
- Transport
- Health

### Dataset fields
The training file is stored at:

```text
backend/data/grievances.csv
```

Columns:
- `complaint_id`
- `text`
- `department`
- `sentiment`
- `city`
- `state`
- `status`
- `source`
- `created_at`


## Frontend Experience

The frontend is designed around the three user personas in the project brief:
- Citizen / User: submit a raw complaint and receive instant routing and urgency results
- Civic Official: view a priority triage queue of AI-tagged complaints
- Policy Maker: review municipality-level complaint patterns and aggregate sentiment panels

This makes the UI closer to the document's required workflow of citizen submission, official dispatch prioritization, and policy-level sentiment monitoring.

## How the system works

1. User enters a raw complaint.
2. Backend cleans the text.
3. Department classifier predicts which department should handle it.
4. Sentiment classifier predicts emotional severity.
5. Rule-based priority scoring converts sentiment into a queue priority.
6. Result is stored in SQLite and shown on the dashboard.

## Local Setup

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd citizen-grievance-ai
```

### 2. Create Python environment

```bash
python -m venv .venv
```

Activate it:

#### Linux / macOS
```bash
source .venv/bin/activate
```

#### Windows
```bash
.venv\Scripts\activate
```

### 3. Install backend dependencies

```bash
pip install -r backend/requirements.txt
```

### 4. Train models

```bash
python backend/train.py
```

### 5. Install frontend dependencies

```bash
cd frontend
npm install
npm run build
cd ..
```

### 6. Copy frontend build into backend static folder

#### Linux / macOS
```bash
cp -r frontend/dist backend/frontend_dist
```

#### Windows PowerShell
```powershell
Copy-Item -Recurse frontend/dist backend/frontend_dist
```

### 7. Start the app

```bash
uvicorn backend.app.main:app --reload
```

Open:
- App: `http://localhost:8000/`
- API docs: `http://localhost:8000/docs`

## API Endpoints

### Health check
```http
GET /api/health
```

### Predict grievance
```http
POST /api/predict
```

Request body:
```json
{
  "text": "Water pipeline burst near the market and the road is flooded"
}
```

Response:
```json
{
  "cleaned_text": "water pipeline burst near the market and the road is flooded",
  "department": "Water",
  "sentiment": "critical",
  "priority_score": 100
}
```

### Dashboard data
```http
GET /api/dashboard
```

### External or sample feed
```http
GET /api/live
```

If `SOURCE_API_URL` is set, the app fetches live items from that API. Otherwise it falls back to the local sample grievance dataset.

## Environment Variables

Optional:

```bash
SOURCE_API_URL=https://your-approved-data-source/api
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

## Docker Deployment

Build the image:

```bash
docker build -t citizen-grievance-ai .
```

Run the container:

```bash
docker run -p 8000:8000 citizen-grievance-ai
```

## Render Deployment

This repository includes a `render.yaml` file for Docker deployment.

### Steps
1. Push the repo to GitHub
2. Create a new Web Service on Render
3. Connect the GitHub repo
4. Render detects `render.yaml`
5. Deploy

## Future Improvements

- Add spaCy or NLTK lemmatization
- Add confusion matrix and classification report notebook
- Increase dataset size
- Upgrade sentiment model to BERT
- Add multilingual grievance support for Hindi and Marathi
- Add authentication for officials
- Add charts with historical trends and filters

## Disclaimer

This project currently uses a synthetic dataset for demonstration, training, and deployment purposes. It is designed to be API-ready so that an approved public-sector data source can be integrated later without changing the core architecture.
