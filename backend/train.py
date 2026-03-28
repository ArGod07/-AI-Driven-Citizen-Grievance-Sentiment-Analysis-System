from pathlib import Path
import re
import joblib
import pandas as pd
from sklearn.pipeline import Pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression

BASE_DIR = Path(__file__).resolve().parent
DATA_FILE = BASE_DIR / "data" / "grievances.csv"
MODELS_DIR = BASE_DIR / "models"
MODELS_DIR.mkdir(exist_ok=True)


def clean_text(text: str) -> str:
    text = str(text).lower().strip()
    text = re.sub(r"http\S+|www\S+", " ", text)
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def build_pipeline():
    return Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), max_features=5000)),
        ("clf", LogisticRegression(max_iter=1500, class_weight="balanced"))
    ])


df = pd.read_csv(DATA_FILE).dropna(subset=["text", "department", "sentiment"])
df["clean_text"] = df["text"].map(clean_text)

department_model = build_pipeline()
department_model.fit(df["clean_text"], df["department"])
joblib.dump(department_model, MODELS_DIR / "department.joblib")

sentiment_model = build_pipeline()
sentiment_model.fit(df["clean_text"], df["sentiment"])
joblib.dump(sentiment_model, MODELS_DIR / "sentiment.joblib")

print("Models trained and saved.")
