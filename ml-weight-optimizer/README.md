# 🤖 ML Weight Optimizer Server

**Python 기반 머신러닝 마이크로서비스**

Node.js 백엔드와 분리된 독립적인 ML 서버로, 4가지 머신러닝 모델을 비교하고 가중치 최적화를 수행합니다.

---

## 📊 구현된 4가지 ML 모델

| 모델 | 설명 | 장점 | 단점 |
|------|------|------|------|
| **Linear Regression** | Ridge 회귀 | 빠르고 해석 가능 | 비선형 관계 포착 불가 |
| **Random Forest** | 앙상블 의사결정 트리 | 과적합 저항성 우수 | 메모리 사용량 많음 |
| **XGBoost** | Gradient Boosting | 최고 수준의 성능 | 하이퍼파라미터 튜닝 복잡 |
| **Neural Network** | 딥러닝 MLP | 복잡한 패턴 학습 | 데이터 많이 필요 |

---

## 🏗️ 프로젝트 구조

```
ml-weight-optimizer/
├── models/                          # ML 모델들
│   ├── base_model.py                # 기본 인터페이스
│   ├── linear_regression_model.py   # 모델 1
│   ├── random_forest_model.py       # 모델 2
│   ├── xgboost_model.py             # 모델 3
│   └── neural_network_model.py      # 모델 4
│
├── benchmark/                       # 성능 비교
│   └── model_comparison.py          # 벤치마크 시스템
│
├── app.py                           # Flask API 서버
├── run_benchmark.py                 # 벤치마크 실행 스크립트
├── requirements.txt                 # 의존성
└── README.md                        # 이 파일
```

---

## 🚀 빠른 시작

### 1. 환경 설정

#### Python 가상환경 생성
```bash
cd ml-weight-optimizer
python -m venv venv

# Windows
venv\Scripts\activate

# Mac/Linux
source venv/bin/activate
```

#### 의존성 설치
```bash
pip install -r requirements.txt
```

### 2. Flask 서버 실행

```bash
python app.py
```

서버가 `http://localhost:5000`에서 시작됩니다.

---

## 📡 API 엔드포인트

### 1. 헬스 체크
```http
GET /health

Response:
{
  "status": "healthy",
  "service": "ML Weight Optimizer",
  "current_model": "xgboost",
  "model_trained": true
}
```

### 2. 가중치 업데이트 (핵심)
```http
POST /ml/update-weights

Request:
{
  "feedback": {
    "metrics": [
      {"key": "confidence", "rating": 4, "isPositive": true},
      {"key": "nervousness", "rating": 2, "isPositive": false},
      ...
    ],
    "overallRating": 4
  },
  "currentWeights": {
    "confidence": 1.5,
    "nervousness": 1.3,
    ...
  }
}

Response:
{
  "success": true,
  "newWeights": {
    "confidence": 1.52,
    "nervousness": 1.27,
    ...
  },
  "model": "xgboost",
  "trainingTime": 0.123
}
```

### 3. 모델 변경
```http
POST /ml/set-model

Request:
{
  "model": "neural_network"
}

Response:
{
  "success": true,
  "model": "neural_network",
  "message": "Model switched to neural_network"
}
```

### 4. 모델 정보 조회
```http
GET /ml/model-info

Response:
{
  "model": "xgboost",
  "trained": true,
  "metrics": {
    "name": "XGBoost",
    "training_time": 0.234,
    "memory_usage_mb": 12.5
  }
}
```

---

## 🧪 벤치마크 실행 (논문용)

### 방법 1: 정적 벤치마크 (한 번에 학습 후 비교)
```bash
python run_benchmark.py --samples 200 --noise 0.1
```

**출력 파일:**
```
benchmark_results/
├── model_comparison.csv          # 성능 비교 표
├── performance_comparison.png    # 4가지 그래프
└── full_report.json              # 상세 결과
```

### 방법 2: 🆕 온라인 학습 벤치마크 (피드백 받을수록 개선도 비교) ⭐
**실제 시스템 동작 방식과 동일!**

```bash
python run_online_benchmark.py --samples 200 --batch-size 10 --eval-interval 10
```

**출력 파일:**
```
online_benchmark_results/
├── learning_curves.png              # 📈 학습 곡선 (핵심!)
│                                    #   - RMSE/MAE over feedbacks
│                                    #   - Improvement Rate 비교
│                                    #   - Convergence Speed 비교
├── online_learning_comparison.csv   # 📋 개선율 비교 표
└── learning_history.json            # 💾 전체 학습 히스토리
```

**학습 곡선 예시:**
```
RMSE
  ↑
0.15|
    |  Linear ──────────────────── (빠르게 수렴, 낮은 성능)
0.10|       RF ────────────────── (중간 속도)
    |          XGBoost ───────── (빠른 수렴, 높은 성능) ✅
0.05|              NN ────────── (느린 수렴, 높은 성능)
    |
  0 └────────────────────────────→ Feedbacks
    0   20   40   60   80  100
```

### 비교: 정적 vs 온라인

| 벤치마크 유형 | 장점 | 논문 활용 |
|------------|------|----------|
| **정적** | 전통적인 ML 평가 방식 | Baseline 비교 |
| **온라인** ⭐ | 실제 시스템 동작 반영 | **Learning Curve 분석** |

**💡 논문에는 온라인 학습 벤치마크를 메인으로 사용하세요!**

---

## 📊 벤치마크 결과 예시

```
모델           학습시간(초)  메모리(MB)  RMSE    MAE     R²      CV_MSE
linear         0.003        2.45        0.0845  0.0612  0.9234  0.0071
random_forest  0.124        45.23       0.0623  0.0421  0.9567  0.0039
xgboost        0.089        23.45       0.0512  0.0345  0.9698  0.0026
neural_network 2.345        78.12       0.0534  0.0356  0.9672  0.0028
```

### 결론 (예시)
- **최고 성능**: XGBoost (R² = 0.9698, 가장 낮은 RMSE)
- **가장 빠름**: Linear Regression (0.003초)
- **메모리 효율**: Linear Regression (2.45 MB)
- **균형**: XGBoost (성능 + 속도 + 메모리)

---

## 🔗 Node.js 서버와 통합

### 1. Node.js에서 ML 서버 호출

```javascript
// server.js에서 import 변경
// Before:
import { updateWeightsFromFeedback } from './feedbackLearning.js';

// After (ML 서버 사용):
import { updateWeightsFromFeedback } from './feedbackLearning_ml.js';
```

### 2. 환경 변수 설정

```bash
# .env
ML_SERVER_URL=http://localhost:5000
```

### 3. 실행 순서

```bash
# 터미널 1: Python ML 서버
cd ml-weight-optimizer
python app.py

# 터미널 2: Node.js 백엔드
cd hume-realtime-backend
npm start

# 터미널 3: React 프론트엔드
cd hume-realtime-frontend
npm start
```

---

## 📈 논문 작성 가이드

### 실험 섹션 구성

1. **실험 환경**
   ```
   - Python 3.11
   - scikit-learn 1.3.2
   - XGBoost 2.0.3
   - TensorFlow 2.15.0
   - 데이터: 200 샘플 (80% 학습, 20% 테스트)
   ```

2. **평가 지표**
   - RMSE (Root Mean Squared Error)
   - MAE (Mean Absolute Error)
   - R² Score
   - 학습 시간
   - 메모리 사용량
   - 5-Fold 교차 검증

3. **결과 표 (Table 1)**
   `benchmark_results/model_comparison.csv` 사용

4. **결과 그래프 (Figure 1)**
   `benchmark_results/performance_comparison.png` 사용

5. **분석**
   - 각 모델의 장단점 비교
   - 실무 적용 시 고려사항
   - 최적 모델 선택 근거

---

## 🎯 성능 최적화 팁

### 1. XGBoost 하이퍼파라미터 튜닝
```python
model = XGBoostOptimizer(
    n_estimators=200,      # 트리 개수 증가
    max_depth=8,           # 깊이 증가
    learning_rate=0.05,    # 학습률 감소
    subsample=0.9,         # 서브샘플링
    colsample_bytree=0.9   # 특징 서브샘플링
)
```

### 2. Neural Network 아키텍처 조정
```python
model = NeuralNetworkOptimizer(
    hidden_layers=[128, 64, 32],  # 층 크기 증가
    dropout_rate=0.3,              # 드롭아웃 증가
    epochs=200,                    # 에폭 증가
    batch_size=16                  # 배치 크기 감소
)
```

---

## 🐛 문제 해결

### ModuleNotFoundError
```bash
pip install -r requirements.txt
```

### CORS 에러
```python
# app.py에서 CORS 설정 확인
CORS(app, resources={r"/*": {"origins": "*"}})
```

### TensorFlow 경고
```python
import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'
```

---

## 📚 참고 문헌 (논문용)

```bibtex
@article{scikit-learn,
  title={Scikit-learn: Machine Learning in Python},
  author={Pedregosa, F. and others},
  journal={JMLR},
  year={2011}
}

@inproceedings{xgboost,
  title={XGBoost: A Scalable Tree Boosting System},
  author={Chen, T. and Guestrin, C.},
  booktitle={KDD},
  year={2016}
}

@software{tensorflow,
  title={TensorFlow},
  author={Abadi, M. and others},
  year={2015}
}
```

---

## 🤝 기여하기

1. Fork the repository
2. Create feature branch
3. Commit changes
4. Push to branch
5. Create Pull Request

---

## 📄 라이센스

ISC

---

## 💡 향후 개선 사항

- [ ] Hyperparameter auto-tuning (Optuna)
- [ ] Model ensemble (Voting/Stacking)
- [ ] Online learning 최적화
- [ ] GPU 가속 지원
- [ ] A/B 테스팅 프레임워크
- [ ] 모델 성능 모니터링 대시보드

---

**논문 작성에 성공하시길 바랍니다! 🎓**

