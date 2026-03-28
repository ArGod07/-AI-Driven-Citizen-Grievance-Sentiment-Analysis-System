from pathlib import Path
import os
import re
import sqlite3
import joblib
import pandas as pd
import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"
FRONTEND_DIST = BASE_DIR / "frontend_dist"
DB_PATH = DATA_DIR / "app.db"
DATA_DIR.mkdir(parents=True, exist_ok=True)


def parse_origins() -> list[str]:
    raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    return [item.strip() for item in raw.split(",") if item.strip()]


def clean_text(text: str) -> str:
    text = str(text).lower().strip()
    text = re.sub(r"http\S+|www\S+", " ", text)
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def compute_priority(sentiment: str, text: str) -> int:
    base = {
        "positive": 20,
        "neutral": 45,
        "negative": 75,
        "critical": 95,
    }.get(sentiment.lower(), 50)
    urgent_terms = ["urgent", "immediately", "accident", "hospital", "fire", "collapsed", "unsafe", "emergency"]
    if any(term in text for term in urgent_terms):
        base = min(100, base + 5)
    return base


def init_db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS predictions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            raw_text TEXT NOT NULL,
            cleaned_text TEXT NOT NULL,
            department TEXT NOT NULL,
            sentiment TEXT NOT NULL,
            priority_score INTEGER NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
        """
    )
    conn.commit()
    conn.close()


def save_prediction(raw_text: str, cleaned_text: str, department: str, sentiment: str, priority_score: int):
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        "INSERT INTO predictions (raw_text, cleaned_text, department, sentiment, priority_score) VALUES (?, ?, ?, ?, ?)",
        (raw_text, cleaned_text, department, sentiment, priority_score),
    )
    conn.commit()
    conn.close()


class PredictRequest(BaseModel):
    text: str = Field(..., min_length=5, max_length=1000)


class PredictResponse(BaseModel):
    cleaned_text: str
    department: str
    sentiment: str
    priority_score: int


app = FastAPI(title="Citizen Grievance AI", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=parse_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

init_db()

department_model = joblib.load(MODELS_DIR / "department.joblib")
sentiment_model = joblib.load(MODELS_DIR / "sentiment.joblib")


@app.get("/api/health")
def health():
    return {"ok": True}


@app.post("/api/predict", response_model=PredictResponse)
def predict(req: PredictRequest):
    cleaned = clean_text(req.text)
    if not cleaned:
        raise HTTPException(status_code=400, detail="Complaint is empty after cleaning.")

    department = str(department_model.predict([cleaned])[0])
    sentiment = str(sentiment_model.predict([cleaned])[0])
    priority_score = compute_priority(sentiment, cleaned)

    save_prediction(req.text, cleaned, department, sentiment, priority_score)

    return {
        "cleaned_text": cleaned,
        "department": department,
        "sentiment": sentiment,
        "priority_score": priority_score,
    }


@app.get("/api/dashboard")
def dashboard():
    conn = sqlite3.connect(DB_PATH)
    total = conn.execute("SELECT COUNT(*) FROM predictions").fetchone()[0]
    dept_rows = conn.execute(
        "SELECT department, COUNT(*) AS count FROM predictions GROUP BY department ORDER BY count DESC"
    ).fetchall()
    sentiment_rows = conn.execute(
        "SELECT sentiment, COUNT(*) AS count FROM predictions GROUP BY sentiment ORDER BY count DESC"
    ).fetchall()
    recent_rows = conn.execute(
        "SELECT raw_text, department, sentiment, priority_score, created_at FROM predictions ORDER BY id DESC LIMIT 8"
    ).fetchall()
    conn.close()

    return {
        "total": total,
        "departments": [{"label": r[0], "value": r[1]} for r in dept_rows],
        "sentiments": [{"label": r[0], "value": r[1]} for r in sentiment_rows],
        "recent": [
            {
                "text": r[0],
                "department": r[1],
                "sentiment": r[2],
                "priority_score": r[3],
                "created_at": r[4],
            }
            for r in recent_rows
        ],
    }


@app.get("/api/live")
async def live(limit: int = 20):
    source_url = os.getenv("SOURCE_API_URL")
    if source_url:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(source_url)
            response.raise_for_status()
            payload = response.json()
            items = payload if isinstance(payload, list) else payload.get("results", [])
            return {"source": "external", "items": items[:limit]}

    df = pd.read_csv(DATA_DIR / "grievances.csv").head(limit).fillna("")
    return {"source": "sample", "items": df.to_dict(orient="records")}


if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")
