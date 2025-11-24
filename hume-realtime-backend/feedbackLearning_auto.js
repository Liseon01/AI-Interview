/**
 * 자동 모드 선택 모듈
 * ML 서버가 실행 중이면 자동으로 ML 모드 사용
 * 아니면 규칙 기반 모드로 폴백
 */

const ML_SERVER_URL = process.env.ML_SERVER_URL || 'http://localhost:5000';
const USE_ML_SERVER = process.env.USE_ML_SERVER !== 'false'; // 기본값: true

let mlServerAvailable = false;
let usingMLServer = false;

/**
 * ML 서버 상태 확인
 */
async function checkMLServerHealth() {
  if (!USE_ML_SERVER) {
    return false;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000); // 2초 타임아웃

    const response = await fetch(`${ML_SERVER_URL}/health`, {
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    if (response.ok) {
      const data = await response.json();
      return data.status === 'healthy';
    }
    return false;
  } catch (error) {
    return false;
  }
}

/**
 * 초기화 시 ML 서버 확인
 */
async function initializeLearningMode() {
  mlServerAvailable = await checkMLServerHealth();
  
  if (mlServerAvailable) {
    console.log('[LEARNING_AUTO] ✅ ML 서버 감지됨! ML 모드로 작동합니다.');
    console.log('[LEARNING_AUTO] 📊 4가지 ML 모델 사용 가능 (Linear, RF, XGBoost, NN)');
    usingMLServer = true;
  } else {
    console.log('[LEARNING_AUTO] ⚠️  ML 서버 미감지. 규칙 기반 모드로 작동합니다.');
    console.log('[LEARNING_AUTO] 💡 ML 서버를 사용하려면: cd ml-weight-optimizer && python app.py');
    usingMLServer = false;
  }
}

// 서버 시작 시 자동 확인
initializeLearningMode();

/**
 * 가중치 업데이트 (자동 모드 선택)
 */
export async function updateWeightsFromFeedback(feedback) {
  // 주기적으로 ML 서버 상태 재확인 (30초마다)
  const now = Date.now();
  if (!lastHealthCheck || now - lastHealthCheck > 30000) {
    mlServerAvailable = await checkMLServerHealth();
    lastHealthCheck = now;
    
    // 상태 변경 시 알림
    if (mlServerAvailable !== usingMLServer) {
      if (mlServerAvailable) {
        console.log('[LEARNING_AUTO] 🔄 ML 서버 재연결됨! ML 모드로 전환합니다.');
      } else {
        console.log('[LEARNING_AUTO] 🔄 ML 서버 연결 끊김. 규칙 기반 모드로 전환합니다.');
      }
      usingMLServer = mlServerAvailable;
    }
  }

  // ML 서버 사용 가능 시도
  if (usingMLServer) {
    try {
      const { updateWeightsFromFeedback: mlUpdate } = await import('./feedbackLearning_ml.js');
      const result = await mlUpdate(feedback);
      
      console.log('[LEARNING_AUTO] ✅ ML 서버로 가중치 업데이트 완료');
      return result;
      
    } catch (error) {
      console.error('[LEARNING_AUTO] ❌ ML 서버 요청 실패:', error.message);
      console.log('[LEARNING_AUTO] 🔄 규칙 기반 모드로 폴백합니다...');
      
      // 실패 시 ML 서버 비활성화
      mlServerAvailable = false;
      usingMLServer = false;
    }
  }

  // 규칙 기반 폴백
  const { updateWeightsFromFeedback: ruleUpdate } = await import('./feedbackLearning.js');
  const result = await ruleUpdate(feedback);
  
  console.log('[LEARNING_AUTO] ✅ 규칙 기반으로 가중치 업데이트 완료');
  return result;
}

// 헬스 체크 타이머
let lastHealthCheck = null;

/**
 * 현재 모드 확인
 */
export function getCurrentMode() {
  return {
    mlServerAvailable,
    usingMLServer,
    mode: usingMLServer ? 'ML Server' : 'Rule-based'
  };
}

/**
 * ML 서버 강제 재연결 시도
 */
export async function reconnectMLServer() {
  console.log('[LEARNING_AUTO] 🔄 ML 서버 재연결 시도 중...');
  mlServerAvailable = await checkMLServerHealth();
  usingMLServer = mlServerAvailable;
  
  if (mlServerAvailable) {
    console.log('[LEARNING_AUTO] ✅ ML 서버 연결 성공!');
  } else {
    console.log('[LEARNING_AUTO] ❌ ML 서버 연결 실패');
  }
  
  return getCurrentMode();
}

// Re-export 다른 함수들
export { loadWeights, resetWeights, getFeedbackStats } from './feedbackLearning.js';







