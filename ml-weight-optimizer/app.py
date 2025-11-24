"""
Flask ML Server for Weight Optimization
Node.js 백엔드에서 호출하는 ML 마이크로서비스
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
import json
from pathlib import Path
import logging
import time
import os

from models import (
    LinearRegressionOptimizer,
    RandomForestOptimizer,
    XGBoostOptimizer,
    NeuralNetworkOptimizer
)

# Flask 앱 설정
app = Flask(__name__)
CORS(app)

# 로깅 설정
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# 모델 저장 디렉토리
MODEL_DIR = Path('saved_models')
MODEL_DIR.mkdir(exist_ok=True)

# 학습 로그 디렉토리 및 출력 보정 설정
LOG_DIR = Path('training_logs')
LOG_DIR.mkdir(exist_ok=True)
HISTORY_FILE = LOG_DIR / 'history.jsonl'

OUTPUT_GAIN = float(os.getenv('OUTPUT_GAIN', '1.0'))
MIN_WEIGHT = float(os.getenv('MIN_WEIGHT', '0.5'))
MAX_WEIGHT = float(os.getenv('MAX_WEIGHT', '2.0'))

# 멀티 모델 레지스트리 및 누적 데이터 (온라인 학습용)
model_registry = {}
X_history = []  # List[np.ndarray] each shape (7,)
y_history = []  # List[np.ndarray] each shape (6,)

def get_all_models():
    """모든 모델 인스턴스 반환 (싱글톤 레지스트리)"""
    global model_registry
    if not model_registry:
        model_registry = {
            'linear': LinearRegressionOptimizer(alpha=1.0),
            'random_forest': RandomForestOptimizer(n_estimators=100, max_depth=10),
            'xgboost': XGBoostOptimizer(n_estimators=100, max_depth=6, learning_rate=0.1),
            'neural_network': NeuralNetworkOptimizer(hidden_layers=[64, 32, 16], epochs=100)
        }
    return model_registry

def append_training_sample(X_row: np.ndarray, y_row: np.ndarray):
    """누적 학습 버퍼에 1개 샘플 추가"""
    X_history.append(X_row.reshape(-1))
    y_history.append(y_row.reshape(-1))

def get_training_dataset() -> tuple:
    """누적된 학습 데이터 반환 (np.ndarray)"""
    if not X_history:
        return None, None
    return np.array(X_history), np.array(y_history)

def log_training_event(record: dict):
    """학습 이벤트를 JSONL로 기록"""
    try:
        record_with_ts = {'ts': int(time.time() * 1000), **record}
        with open(HISTORY_FILE, 'a', encoding='utf-8') as f:
            f.write(json.dumps(record_with_ts, ensure_ascii=False) + "\n")
    except Exception as e:
        logger.error(f"학습 로그 기록 실패: {e}")


@app.route('/health', methods=['GET'])
def health_check():
    """헬스 체크"""
    try:
        models = list(get_all_models().keys())
    except Exception:
        models = []
    return jsonify({
        'status': 'healthy',
        'service': 'ML Weight Optimizer',
        'available_models': models,
        'num_samples': len(X_history)
    })


@app.route('/ml/update-weights-ensemble', methods=['POST'])
def update_weights_ensemble():
    """
    여러 모델을 동시에 학습/예측하고, 가장 좋은 성능의 결과를 반환

    선택 기준:
    - 현재 샘플(target y) 대비 예측 RMSE가 가장 낮은 모델
    - 동률이면 기본 모델 우선순위: xgboost > random_forest > neural_network > linear
    """
    try:
        data = request.json
        feedback = data['feedback']
        current_weights = data['currentWeights']

        logger.info("[Ensemble] 가중치 업데이트 요청")

        weight_names = ['confidence', 'nervousness', 'engagement', 'enthusiasm', 'composure', 'negativity']

        # 입력 특징 생성 (1, 7)
        X = []
        for metric in feedback['metrics']:
            X.append(metric['rating'])
        X.append(feedback['overallRating'])
        X = np.array([X])

        # 타깃 가중치 y (1, 6)
        y = []
        for weight_name in weight_names:
            current_val = current_weights.get(weight_name, 1.0)
            metric_feedback = next((m for m in feedback['metrics'] if m['key'] == weight_name), None)
            if metric_feedback:
                rating = metric_feedback['rating']
                is_positive = metric_feedback.get('isPositive', True)
                if rating >= 4:
                    target = current_val * 1.02
                elif rating == 3:
                    target = current_val
                else:
                    target = current_val * (1.1 if is_positive else 0.9)
                target = max(MIN_WEIGHT, min(MAX_WEIGHT, target))
                y.append(target)
            else:
                y.append(current_val)
        y = np.array([y])

        # 누적 데이터에 추가 후 전체 데이터셋 획득
        append_training_sample(X[0], y[0])
        X_all, y_all = get_training_dataset()

        models = get_all_models()

        # 각 모델 학습 및 현재 샘플에 대한 예측/스코어 계산
        model_metrics = {}
        for name, model in models.items():
            try:
                train_result = model.train(X_all, y_all)
                y_pred = model.predict(X)[0]
                rmse = float(np.sqrt(np.mean((y_pred - y[0]) ** 2)))
                model_metrics[name] = {
                    'rmse': rmse,
                    'training_time': train_result.get('training_time', 0.0),
                    'memory_usage_mb': train_result.get('memory_usage_mb', 0.0)
                }
            except Exception as me:
                logger.error(f"[Ensemble] 모델 {name} 학습 실패: {me}")
                model_metrics[name] = {
                    'rmse': float('inf'),
                    'training_time': None,
                    'memory_usage_mb': None,
                    'error': str(me)
                }

        # 베스트 모델 선택
        priority = ['xgboost', 'random_forest', 'neural_network', 'linear']
        best_name = min(models.keys(), key=lambda n: (model_metrics[n]['rmse'], priority.index(n)))
        best_model = models[best_name]
        best_pred = best_model.predict(X)[0]

        # 출력 보정: 전역 게인 및 클램프 적용
        adjusted = np.clip(best_pred * OUTPUT_GAIN, MIN_WEIGHT, MAX_WEIGHT)

        # 응답 가중치 포맷
        new_weights = {w: float(adjusted[i]) for i, w in enumerate(weight_names)}
        new_weights['totalFeedbacks'] = current_weights.get('totalFeedbacks', 0) + 1
        new_weights['lastUpdated'] = None
        new_weights['model'] = best_name

        # 로그 기록
        log_training_event({
            'type': 'ensemble_update',
            'selected_model': best_name,
            'models': model_metrics,
            'feedback_overall': feedback.get('overallRating', None),
            'weights_before': current_weights,
            'weights_after': new_weights
        })

        return jsonify({
            'success': True,
            'newWeights': new_weights,
            'model': best_name,
            'metrics': model_metrics
        })

    except Exception as e:
        logger.error(f"[Ensemble] 업데이트 실패: {str(e)}")
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/ml/training-history', methods=['GET'])
def training_history():
    """최근 학습 이벤트 조회 (기본 50개)"""
    try:
        limit = int(request.args.get('limit', 50))
        if not HISTORY_FILE.exists():
            return jsonify({'events': []})
        with open(HISTORY_FILE, 'r', encoding='utf-8') as f:
            lines = f.readlines()
        events = [json.loads(l) for l in lines[-limit:]]
        return jsonify({'events': events})
    except Exception as e:
        logger.error(f"히스토리 조회 실패: {e}")
        return jsonify({'events': [], 'error': str(e)}), 500


@app.route('/ml/reset-history', methods=['POST'])
def reset_history():
    """누적 학습 히스토리 및 모델 인스턴스 초기화"""
    try:
        global model_registry, X_history, y_history
        model_registry = {}
        X_history.clear()
        y_history.clear()
        logger.info("학습 히스토리 초기화 완료")
        return jsonify({'success': True, 'cleared': True, 'num_samples': 0})
    except Exception as e:
        logger.error(f"히스토리 리셋 실패: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


if __name__ == '__main__':
    logger.info("=" * 70)
    logger.info("🚀 ML Weight Optimizer Server Starting...")
    try:
        logger.info(f"📊 Available Models: {list(get_all_models().keys())}")
    except Exception:
        logger.info("📊 Available Models: []")
    logger.info("=" * 70)
    
    app.run(
        host='0.0.0.0',
        port=5000,
        debug=True
    )



