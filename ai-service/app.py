"""
Digital Twin 2.0 — Python Flask AI Microservice
Provides GPA prediction, risk classification, anomaly detection, and recommendations.
"""
from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
import os
import joblib

app = Flask(__name__)
CORS(app)

MODELS_DIR = os.path.join(os.path.dirname(__file__), 'models')
RISK_LABELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']

# Load or train models on startup
gpa_model = None
risk_model = None
features = None

def load_models():
    global gpa_model, risk_model, features
    gpa_path = os.path.join(MODELS_DIR, 'gpa_model.pkl')
    risk_path = os.path.join(MODELS_DIR, 'risk_model.pkl')
    feat_path = os.path.join(MODELS_DIR, 'features.pkl')
    
    if not os.path.exists(gpa_path):
        print("🔧 Models not found, training now...")
        from train import train_models
        train_models()
    
    gpa_model = joblib.load(gpa_path)
    risk_model = joblib.load(risk_path)
    features = joblib.load(feat_path) if os.path.exists(feat_path) else ['attendance','study_hours','assignment_completion','social_media_hours','sleep_hours','mood_avg','exercise_days']
    print("✅ Models loaded successfully")

load_models()

def build_feature_vector(data):
    return np.array([[
        float(data.get('attendance', 80)),
        float(data.get('study_hours', 4)),
        float(data.get('assignment_completion', 78)),
        float(data.get('social_media_hours', 2.5)),
        float(data.get('sleep_hours', 7)),
        float(data.get('mood_avg', 6.5)),
        float(data.get('exercise_days', 3)),
    ]])

def calculate_burnout(data):
    study = float(data.get('study_hours', 4))
    sleep = float(data.get('sleep_hours', 7))
    mood = float(data.get('mood_avg', 6.5))
    social = float(data.get('social_media_hours', 2.5))
    exercise = float(data.get('exercise_days', 3))

    # More sensitive burnout estimation for realistic daily routines.
    # Positive contributors
    study_pressure = max(0, study - 6) * 8
    sleep_debt = max(0, 7 - sleep) * 12
    low_mood = max(0, 6.5 - mood) * 7
    social_overuse = max(0, social - 2.5) * 6

    # Protective factors
    healthy_sleep_bonus = max(0, sleep - 7) * 2
    exercise_bonus = min(exercise, 7) * 3

    baseline = 12
    burnout = baseline + study_pressure + sleep_debt + low_mood + social_overuse - healthy_sleep_bonus - exercise_bonus
    return max(0, min(100, round(burnout)))

def calculate_distraction_impact(data):
    social = float(data.get('social_media_hours', 2.5))
    study = float(data.get('study_hours', 4))
    if study == 0: return 80
    ratio = social / (social + study)
    return min(100, round(ratio * 100 * 1.2))

def calculate_memory_retention(data):
    # Based on sleep and study consistency
    sleep = float(data.get('sleep_hours', 7))
    study = float(data.get('study_hours', 4))
    mood = float(data.get('mood_avg', 6.5))
    
    retention_quality = (min(sleep, 8) / 8) * 0.4 + (min(study, 8) / 8) * 0.4 + (mood / 10) * 0.2
    risk = (1 - retention_quality) * 100
    return min(100, max(0, round(risk)))

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({ 'status': 'ok', 'models_loaded': gpa_model is not None })

@app.route('/api/predict', methods=['POST'])
def predict():
    try:
        data = request.get_json()
        X = build_feature_vector(data)
        
        gpa = float(gpa_model.predict(X)[0])
        gpa = max(3.5, min(10.0, round(gpa, 2)))
        
        risk_idx = int(risk_model.predict(X)[0])
        risk_proba = risk_model.predict_proba(X)[0]
        confidence = round(float(max(risk_proba)) * 100)
        
        burnout = calculate_burnout(data)
        distraction = calculate_distraction_impact(data)
        memory_risk = calculate_memory_retention(data)
        
        return jsonify({
            'predicted_gpa': gpa,
            'risk_level': RISK_LABELS[risk_idx],
            'burnout_risk': burnout,
            'distraction_impact': distraction,
            'memory_retention_risk': memory_risk,
            'confidence_score': confidence,
        })
    except Exception as e:
        return jsonify({ 'error': str(e) }), 500

@app.route('/api/simulate', methods=['POST'])
def simulate():
    return predict()

@app.route('/api/validate', methods=['POST'])
def validate():
    try:
        data = request.get_json()
        anomalies = []
        trust_delta = 0
        warnings = []
        
        attendance = float(data.get('attendance', 80))
        study = float(data.get('study_hours', 4))
        social = float(data.get('social_media_hours', 2.5))
        sleep = float(data.get('sleep_hours', 7))
        assignment = float(data.get('assignment_completion', 80))
        mood = float(data.get('mood_avg', 6.5))
        
        # Impossible values
        if attendance > 100:
            anomalies.append({'type': 'impossible_value', 'field': 'attendance', 'severity': 'major'})
            trust_delta -= 15
        if study > 18:
            anomalies.append({'type': 'impossible_value', 'field': 'study_hours', 'severity': 'major', 'message': 'Exceeds physically possible study time'})
            trust_delta -= 15
        if assignment > 100:
            anomalies.append({'type': 'impossible_value', 'field': 'assignment_completion', 'severity': 'major'})
            trust_delta -= 10
        
        # Z-score outliers (population norms: attendance~80, study~4, social~2.5)
        norms = {'attendance': (80, 12), 'study_hours': (4, 2), 'social_media_hours': (2.5, 1.5)}
        for field, (mean, std) in norms.items():
            val = float(data.get(field, mean))
            z = abs((val - mean) / std)
            if z > 2.5:
                anomalies.append({'type': 'statistical_outlier', 'field': field, 'z_score': round(z, 2), 'severity': 'minor'})
                trust_delta -= 5
                warnings.append(f'{field} value appears unusually high/low')
        
        # Behavioral consistency
        total_hours = study + social + sleep
        if total_hours > 22:
            anomalies.append({'type': 'time_conflict', 'severity': 'major', 'message': f'Study+Social+Sleep = {total_hours}h — likely overlapping activities'})
            trust_delta -= 10
        
        # Mismatch detection
        if attendance > 95 and assignment < 20:
            anomalies.append({'type': 'data_mismatch', 'severity': 'moderate', 'message': 'High attendance but very low assignment completion is unusual'})
            trust_delta -= 8
        
        is_valid = len([a for a in anomalies if a.get('severity') == 'major']) == 0
        
        return jsonify({
            'is_valid': is_valid,
            'anomalies': anomalies,
            'trust_score_delta': trust_delta,
            'warnings': warnings
        })
    except Exception as e:
        return jsonify({ 'error': str(e) }), 500

@app.route('/api/recommendations', methods=['POST'])
def recommendations():
    try:
        data = request.get_json()
        recs = []
        
        attendance = float(data.get('attendance', 80))
        study = float(data.get('study_hours', 4))
        social = float(data.get('social_media_hours', 2.5))
        sleep = float(data.get('sleep_hours', 7))
        mood = float(data.get('mood_avg', 6.5))
        assignment = float(data.get('assignment_completion', 80))
        exercise = float(data.get('exercise_days', 3))
        predicted_gpa = float(data.get('predicted_gpa', 7.0))
        burnout = float(data.get('burnout_risk', 40))
        overdue = int(data.get('overdue_topics', 0))
        
        if attendance < 75:
            recs.append({'priority': 'URGENT', 'category': 'academic', 'message': f'⚠️ Your attendance is at {attendance:.0f}% — below the 75% minimum. Missing more classes could affect your eligibility for exams.', 'gpa_impact': 0.8, 'action': 'Attend all classes this week'})
        
        if social > 4 and predicted_gpa < 7.5:
            recs.append({'priority': 'URGENT', 'category': 'social', 'message': f'📱 You are spending {social:.1f}h/day on social media. This is reducing your GPA by an estimated {(social-2)*0.3:.1f} points.', 'gpa_impact': (social-2)*0.3, 'action': 'Set a 2-hour daily social media limit'})
        
        if burnout > 70:
            recs.append({'priority': 'URGENT', 'category': 'health', 'message': f'🔥 Burnout risk at {burnout:.0f}%. You need to slow down before this seriously impacts your performance.', 'gpa_impact': 0.5, 'action': 'Take a 2-day study break and prioritize sleep'})
        
        if overdue > 3:
            recs.append({'priority': 'RECOMMENDED', 'category': 'memory', 'message': f'📚 You have {overdue} overdue revision topics. Forgetting curve is reducing retention daily — review them now.', 'gpa_impact': 0.4, 'action': 'Open Memory Mesh and revise 2 topics today'})
        
        if sleep < 6:
            recs.append({'priority': 'RECOMMENDED', 'category': 'health', 'message': f'😴 Averaging {sleep:.1f}h of sleep significantly impairs memory consolidation and focus. Aim for 7-8 hours.', 'gpa_impact': 0.6, 'action': 'Set a consistent 11PM bedtime this week'})
        
        if assignment < 60:
            recs.append({'priority': 'URGENT', 'category': 'academic', 'message': f'📝 Assignment completion at {assignment:.0f}%. Incomplete assignments directly reduce your grade and GPA.', 'gpa_impact': 0.7, 'action': 'Complete all pending assignments before new ones arrive'})
        
        if study < 2:
            recs.append({'priority': 'WARNING', 'category': 'habits', 'message': f'⏱ Only studying {study:.1f}h/day. To achieve your target GPA, aim for at least 4-6 hours of focused study.', 'gpa_impact': 1.2, 'action': 'Schedule 2 dedicated study blocks daily'})
        
        if exercise == 0:
            recs.append({'priority': 'TIP', 'category': 'health', 'message': '🏃 No exercise this week. Even 20 minutes of walking daily improves mood, memory, and focus by up to 20%.', 'gpa_impact': 0.2, 'action': 'Add a 20-minute walk to your daily schedule'})
        
        if mood > 7 and predicted_gpa > 7.5:
            recs.append({'priority': 'TIP', 'category': 'academic', 'message': f'🌟 Great momentum! Your mood ({mood:.1f}/10) and predicted GPA ({predicted_gpa:.1f}) are both strong. Keep your current routine.', 'gpa_impact': 0, 'action': 'Maintain current habits and share your routine with peers'})
        
        # Sort by priority
        priority_order = {'URGENT': 0, 'RECOMMENDED': 1, 'WARNING': 2, 'TIP': 3}
        recs.sort(key=lambda x: priority_order.get(x['priority'], 4))
        
        return jsonify({ 'recommendations': recs[:8] })
    except Exception as e:
        return jsonify({ 'error': str(e) }), 500

if __name__ == '__main__':
    port = int(os.getenv('PORT', '8000'))
    app.run(host='0.0.0.0', port=port, debug=False)
