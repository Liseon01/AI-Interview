# Hume AI 면접 감정 분석 백엔드

실시간 멀티모달 감정 분석 및 면접 평가 시스템

## 주요 기능

### 1. 실시간 감정 분석 (WebSocket)
- Hume AI Expression Measurement API를 사용한 실시간 감정 분석
- 음성(Prosody) + 얼굴 표정(Face) 멀티모달 분석
- WebSocket을 통한 양방향 실시간 통신

### 2. 면접 지표 재가공
Hume AI의 48개 기본 감정을 면접 평가에 적합한 6개 지표로 재분류:
- **자신감** (Confidence): 면접자의 자기 확신과 안정감
- **긴장도** (Nervousness): 불안감과 긴장 정도 ⚠️
- **집중도** (Engagement): 질문과 대화에 대한 몰입도
- **열정** (Enthusiasm): 직무와 회사에 대한 열의
- **안정감** (Composure): 감정 조절과 침착함
- **부정적 태도** (Negativity): 지루함, 혼란, 피로 등 ⚠️

### 3. 🆕 피드백 기반 가중치 학습 시스템
사용자 피드백을 바탕으로 감정 분석 알고리즘의 가중치를 자동으로 개선하는 기계학습 시스템:
- 면접 종료 후 사용자가 각 지표의 정확도를 평가 (1-5점)
- 피드백을 바탕으로 가중치를 자동으로 조정
- 학습된 가중치는 파일에 저장되어 다음번 분석에 즉시 반영
- 경사하강법 스타일의 학습 알고리즘 적용

### 4. OpenAI GPT 기반 면접 보고서 생성
- 감정 분석 결과를 바탕으로 전문적인 면접 피드백 보고서 자동 생성
- 강점, 개선점, 구체적인 조언 포함

---

## 설치 및 실행

### 1. 환경 설정
```bash
npm install
```

### 2. 환경 변수 설정
`.env` 파일 생성:
```env
HUME_API_KEY=your_hume_api_key
OPENAI_API_KEY=your_openai_api_key
PORT=8000
```

### 3. 서버 시작
```bash
npm start
```

서버가 `http://localhost:8000`에서 시작됩니다.

---

## API 엔드포인트

### WebSocket
- **연결**: `ws://localhost:8000/ws`
- **용도**: 실시간 감정 분석 스트림

### REST API

#### 1. Health Check
```
GET /health
```

#### 2. 면접 보고서 생성
```
POST /api/generate-report
Content-Type: application/json

{
  "emotionHistory": [...],  // 감정 데이터 배열
  "interviewDuration": 120000  // 면접 시간 (ms)
}
```

#### 3. 🆕 피드백 제출 (가중치 학습)
```
POST /api/submit-feedback
Content-Type: application/json

{
  "metrics": [
    {
      "key": "confidence",
      "label": "자신감",
      "rating": 4,
      "isPositive": true,
      "comment": "정확했어요"
    },
    ...
  ],
  "overallRating": 4,
  "comment": "전반적으로 좋았습니다"
}
```

#### 4. 🆕 현재 가중치 조회
```
GET /api/weights
```

#### 5. 🆕 피드백 통계 조회
```
GET /api/feedback-stats
```

#### 6. 🆕 가중치 초기화
```
POST /api/reset-weights
```

---

## 피드백 기반 학습 시스템

### 작동 원리

1. **피드백 수집**: 면접 종료 후 사용자가 각 지표의 정확도를 1-5점으로 평가
2. **가중치 조정**: 피드백 점수에 따라 가중치를 자동으로 조정
   - 긍정 지표: 낮은 평가 시 가중치 증가 (더 민감하게 감지)
   - 부정 지표: 낮은 평가 시 가중치 감소 (덜 민감하게 감지)
3. **즉시 반영**: 조정된 가중치가 즉시 다음 분석에 적용됨
4. **히스토리 저장**: 최근 100개의 피드백 히스토리 저장

### 학습 파라미터
- **학습률**: 0.1 (급격한 변화 방지)
- **가중치 범위**: 0.5 ~ 2.0
- **저장 파일**:
  - `weights.json`: 학습된 가중치
  - `feedback_history.json`: 피드백 히스토리

### 상세 가이드
피드백 시스템의 자세한 사용법은 [FEEDBACK_API_GUIDE.md](./FEEDBACK_API_GUIDE.md)를 참고하세요.

---

## 프로젝트 구조

```
hume-realtime-backend/
├── server.js                    # Express + WebSocket 서버
├── emotionAnalyzer.js          # 감정 분석 및 재가공 모듈
├── feedbackLearning.js         # 🆕 피드백 기반 가중치 학습 모듈
├── weights.json                # 🆕 학습된 가중치 저장 파일 (자동 생성)
├── feedback_history.json       # 🆕 피드백 히스토리 (자동 생성)
├── package.json
├── README.md
└── FEEDBACK_API_GUIDE.md       # 🆕 피드백 API 상세 가이드
```

---

## 기술 스택

- **Node.js** + **Express**: REST API 서버
- **WebSocket (ws)**: 실시간 양방향 통신
- **Hume AI API**: 멀티모달 감정 분석
- **OpenAI GPT-4o-mini**: 면접 보고서 생성
- **머신러닝**: 피드백 기반 가중치 자동 조정

---

## 개발 로그

### 콘솔 로그 형식
```
[BOOT]      - 서버 시작 관련
[CLIENT]    - 클라이언트 연결 관련
[REPORT]    - 보고서 생성 관련
[FEEDBACK]  - 피드백 제출 관련
[LEARNING]  - 가중치 학습 관련
[WEIGHTS]   - 가중치 조회/관리 관련
[STATS]     - 통계 조회 관련
[EMOTION_ANALYZER] - 감정 분석 모듈 관련
```

---

## 테스트

### 1. 현재 가중치 확인
```bash
curl http://localhost:8000/api/weights
```

### 2. 테스트 피드백 제출
```bash
curl -X POST http://localhost:8000/api/submit-feedback \
  -H "Content-Type: application/json" \
  -d '{
    "metrics": [
      {"key": "confidence", "label": "자신감", "rating": 4, "isPositive": true},
      {"key": "nervousness", "label": "긴장도", "rating": 2, "isPositive": false}
    ],
    "overallRating": 4
  }'
```

### 3. 가중치 변경 확인
```bash
curl http://localhost:8000/api/weights
```

---

## 라이센스

ISC

---

## 문의

추가 기능이 필요하거나 문제가 발생하면 이슈를 등록해주세요!







