"""
Digital Twin 2.0 — AI Model Training
Trains GPA prediction and risk classification models on synthetic student data.
"""
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
import joblib
import os

MODELS_DIR = os.path.join(os.path.dirname(__file__), 'models')
os.makedirs(MODELS_DIR, exist_ok=True)

def generate_synthetic_data(n=1200):
    np.random.seed(42)
    
    attendance = np.clip(np.random.normal(80, 12, n), 40, 100)
    study_hours = np.clip(np.random.normal(4, 2, n), 0, 16)
    assignment_completion = np.clip(np.random.normal(78, 15, n), 20, 100)
    social_media_hours = np.clip(np.random.exponential(2.5, n), 0, 12)
    sleep_hours = np.clip(np.random.normal(7, 1.2, n), 3, 12)
    mood_avg = np.clip(np.random.normal(6.5, 1.5, n), 1, 10)
    exercise_days = np.clip(np.random.normal(3, 1.5, n).astype(int), 0, 7)
    
    # GPA formula (out of 10)
    gpa = (
        (attendance / 100) * 2.5 +
        np.minimum(study_hours / 8, 1) * 3.0 +
        (assignment_completion / 100) * 2.0 +
        np.maximum(0, 1 - social_media_hours / 8) * 1.5 +
        (np.minimum(sleep_hours, 8) / 8) * 0.8 +
        (mood_avg / 10) * 0.7 -
        np.maximum(0, social_media_hours - 4) * 0.3 +
        exercise_days / 7 * 0.5 +
        np.random.normal(0, 0.3, n)
    )
    gpa = np.clip(gpa, 3.5, 10.0)
    
    # Risk levels: 0=LOW, 1=MEDIUM, 2=HIGH, 3=CRITICAL
    risk = np.zeros(n, dtype=int)
    risk[gpa < 7.5] = 1
    risk[gpa < 6.5] = 2
    risk[gpa < 5.5] = 3

    df = pd.DataFrame({
        'attendance': attendance,
        'study_hours': study_hours,
        'assignment_completion': assignment_completion,
        'social_media_hours': social_media_hours,
        'sleep_hours': sleep_hours,
        'mood_avg': mood_avg,
        'exercise_days': exercise_days,
        'gpa': gpa,
        'risk': risk
    })
    return df

def train_models():
    print("🧬 Training Digital Twin AI models...")
    df = generate_synthetic_data(1200)
    
    features = ['attendance', 'study_hours', 'assignment_completion', 'social_media_hours', 'sleep_hours', 'mood_avg', 'exercise_days']
    X = df[features].values
    y_gpa = df['gpa'].values
    y_risk = df['risk'].values
    
    X_train, X_test, yg_train, yg_test = train_test_split(X, y_gpa, test_size=0.2, random_state=42)
    _, _, yr_train, yr_test = train_test_split(X, y_risk, test_size=0.2, random_state=42)
    
    # GPA model
    gpa_pipeline = Pipeline([('scaler', StandardScaler()), ('model', LinearRegression())])
    gpa_pipeline.fit(X_train, yg_train)
    gpa_score = gpa_pipeline.score(X_test, yg_test)
    
    # Risk model
    risk_pipeline = Pipeline([('scaler', StandardScaler()), ('model', LogisticRegression(max_iter=500, multi_class='ovr'))])
    risk_pipeline.fit(X_train, yr_train)
    risk_score = risk_pipeline.score(X_test, yr_test)
    
    # Save models
    joblib.dump(gpa_pipeline, os.path.join(MODELS_DIR, 'gpa_model.pkl'))
    joblib.dump(risk_pipeline, os.path.join(MODELS_DIR, 'risk_model.pkl'))
    
    # Save feature names
    joblib.dump(features, os.path.join(MODELS_DIR, 'features.pkl'))
    
    print(f"✅ GPA model R² score: {gpa_score:.3f}")
    print(f"✅ Risk model accuracy: {risk_score:.3f}")
    print(f"📁 Models saved to {MODELS_DIR}")
    return True

if __name__ == '__main__':
    train_models()
