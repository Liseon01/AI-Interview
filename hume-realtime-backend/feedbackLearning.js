/**
 * 피드백 기반 가중치 학습 모듈
 * - 사용자 피드백을 받아 감정 분석 가중치를 자동으로 조정
 * - 경사하강법 스타일의 학습 알고리즘 적용
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WEIGHTS_FILE = path.join(__dirname, 'weights.json');
const FEEDBACK_HISTORY_FILE = path.join(__dirname, 'feedback_history.json');

// 학습 파라미터
const LEARNING_RATE = 0.1;  // 학습률
const MIN_WEIGHT = 0.5;     // 최소 가중치
const MAX_WEIGHT = 1.3;     // 최대 가중치

/**
 * 저장된 가중치 로드
 * @returns {Object} 각 면접 지표별 학습된 가중치
 */
export async function loadWeights() {
  try {
    const data = await fs.readFile(WEIGHTS_FILE, 'utf-8');
    const weights = JSON.parse(data);
    console.log('[LEARNING] 저장된 가중치 로드 완료:', weights);
    return weights;
  } catch (error) {
    // 파일이 없으면 기본 가중치 반환
    console.log('[LEARNING] 저장된 가중치 없음, 기본값 사용');
    return getDefaultWeights();
  }
}

/**
 * 기본 가중치 반환
 */
function getDefaultWeights() {
  return {
    confidence: 1.0,
    nervousness: 0.8,
    engagement: 0.9,
    enthusiasm: 0.7,
    composure: 0.8,
    negativity: 0.7,
    totalFeedbacks: 0,
    lastUpdated: null
  };
}

/**
 * 가중치 저장
 * @param {Object} weights - 업데이트된 가중치
 */
async function saveWeights(weights) {
  try {
    await fs.writeFile(WEIGHTS_FILE, JSON.stringify(weights, null, 2), 'utf-8');
    console.log('[LEARNING] 가중치 저장 완료:', weights);
  } catch (error) {
    console.error('[LEARNING] 가중치 저장 실패:', error);
    throw error;
  }
}

/**
 * 피드백 히스토리 저장
 */
async function saveFeedbackHistory(feedback) {
  try {
    let history = [];
    try {
      const data = await fs.readFile(FEEDBACK_HISTORY_FILE, 'utf-8');
      history = JSON.parse(data);
    } catch {
      // 파일이 없으면 빈 배열로 시작
    }
    
    history.push({
      ...feedback,
      timestamp: new Date().toISOString()
    });
    
    // 최근 100개만 유지
    if (history.length > 100) {
      history = history.slice(-100);
    }
    
    await fs.writeFile(FEEDBACK_HISTORY_FILE, JSON.stringify(history, null, 2), 'utf-8');
    console.log('[LEARNING] 피드백 히스토리 저장 완료');
  } catch (error) {
    console.error('[LEARNING] 피드백 히스토리 저장 실패:', error);
  }
}

/**
 * 사용자 피드백을 바탕으로 가중치 업데이트
 * 
 * 학습 로직:
 * - 만족도가 높으면(4-5점) 현재 가중치 유지 또는 약간 증가
 * - 만족도가 낮으면(1-2점) 가중치 조정 (긍정지표는 증가, 부정지표는 감소)
 * - 만족도가 보통이면(3점) 작은 조정
 * 
 * @param {Object} feedback - 사용자 피드백
 *   {
 *     metrics: [
 *       { key: 'confidence', rating: 4, comment: '자신감 평가가 정확했어요' },
 *       { key: 'nervousness', rating: 2, comment: '긴장도가 과하게 평가된 것 같아요' },
 *       ...
 *     ],
 *     overallRating: 4, // 전반적 만족도 (1-5)
 *   }
 * @returns {Object} 업데이트된 가중치
 */
export async function updateWeightsFromFeedback(feedback) {
  console.log('[LEARNING] 피드백 기반 가중치 학습 시작');
  console.log('[LEARNING] 받은 피드백:', JSON.stringify(feedback, null, 2));
  
  // 현재 가중치 로드
  const currentWeights = await loadWeights();
  const newWeights = { ...currentWeights };
  
  // 각 지표별 피드백 처리
  feedback.metrics.forEach(metric => {
    const { key, rating, isPositive } = metric;
    
    if (!newWeights.hasOwnProperty(key)) {
      console.warn(`[LEARNING] 알 수 없는 지표: ${key}`);
      return;
    }
    
    const currentWeight = newWeights[key];
    let adjustment = 0;
    
    /**
     * 학습 알고리즘:
     * 
     * rating 5 (매우 만족): 가중치 약간 증가 (+5%)
     * rating 4 (만족): 가중치 유지
     * rating 3 (보통): 가중치 약간 조정 (±2%)
     * rating 2 (불만족): 가중치 조정 필요 (±10%)
     * rating 1 (매우 불만족): 가중치 큰 조정 (±15%)
     * 
     * 긍정 지표 vs 부정 지표:
     * - 긍정 지표 (confidence, engagement 등): 낮은 평가 시 가중치 증가
     * - 부정 지표 (nervousness, negativity): 낮은 평가 시 가중치 감소
     */
    
    if (rating === 5) {
      // 매우 만족: 현재 가중치가 잘 작동하고 있음
      adjustment = 0.05;
    } else if (rating === 4) {
      // 만족: 가중치 유지
      adjustment = 0;
    } else if (rating === 3) {
      // 보통: 작은 조정
      if (isPositive) {
        // 긍정 지표인데 평가가 보통이면 가중치 약간 증가
        adjustment = 0.02;
      } else {
        // 부정 지표인데 평가가 보통이면 가중치 약간 감소
        adjustment = -0.02;
      }
    } else if (rating === 2) {
      // 불만족: 조정 필요
      if (isPositive) {
        // 긍정 지표인데 낮은 평가 = 가중치를 더 높여야 함
        adjustment = 0.1;
      } else {
        // 부정 지표인데 낮은 평가 = 가중치를 낮춰야 함
        adjustment = -0.1;
      }
    } else if (rating === 1) {
      // 매우 불만족: 큰 조정 필요
      if (isPositive) {
        adjustment = 0.15;
      } else {
        adjustment = -0.15;
      }
    }
    
    // 가중치 업데이트 (learning rate 적용)
    const delta = adjustment * LEARNING_RATE * currentWeight;
    let updatedWeight = currentWeight + delta;
    
    // 가중치 범위 제한
    updatedWeight = Math.max(MIN_WEIGHT, Math.min(MAX_WEIGHT, updatedWeight));
    
    console.log(`[LEARNING] ${key}: ${currentWeight.toFixed(3)} → ${updatedWeight.toFixed(3)} (rating: ${rating}, adjustment: ${adjustment > 0 ? '+' : ''}${adjustment.toFixed(2)})`);
    
    newWeights[key] = updatedWeight;
  });
  
  // 메타데이터 업데이트
  newWeights.totalFeedbacks = (currentWeights.totalFeedbacks || 0) + 1;
  newWeights.lastUpdated = new Date().toISOString();
  newWeights.overallRating = feedback.overallRating;
  
  // 가중치 저장
  await saveWeights(newWeights);
  
  // 피드백 히스토리 저장
  await saveFeedbackHistory({
    feedback,
    oldWeights: currentWeights,
    newWeights: { ...newWeights }
  });
  
  console.log('[LEARNING] 가중치 학습 완료!');
  console.log(`[LEARNING] 총 피드백 수: ${newWeights.totalFeedbacks}`);
  
  return {
    success: true,
    updatedWeights: newWeights,
    changes: Object.keys(newWeights)
      .filter(key => !['totalFeedbacks', 'lastUpdated', 'overallRating'].includes(key))
      .map(key => ({
        metric: key,
        before: currentWeights[key],
        after: newWeights[key],
        change: ((newWeights[key] - currentWeights[key]) / currentWeights[key] * 100).toFixed(2) + '%'
      }))
  };
}

/**
 * 가중치 리셋 (초기화)
 */
export async function resetWeights() {
  const defaultWeights = getDefaultWeights();
  await saveWeights(defaultWeights);
  console.log('[LEARNING] 가중치 초기화 완료');
  return defaultWeights;
}

/**
 * 피드백 통계 조회
 */
export async function getFeedbackStats() {
  try {
    const weights = await loadWeights();
    const history = await fs.readFile(FEEDBACK_HISTORY_FILE, 'utf-8');
    const feedbackHistory = JSON.parse(history);
    
    // 평균 만족도 계산
    const avgRating = feedbackHistory.reduce((sum, item) => 
      sum + (item.feedback.overallRating || 0), 0) / feedbackHistory.length;
    
    return {
      currentWeights: weights,
      totalFeedbacks: weights.totalFeedbacks || 0,
      lastUpdated: weights.lastUpdated,
      averageRating: avgRating.toFixed(2),
      recentFeedbacks: feedbackHistory.slice(-10) // 최근 10개
    };
  } catch (error) {
    return {
      currentWeights: await loadWeights(),
      totalFeedbacks: 0,
      lastUpdated: null,
      averageRating: 0,
      recentFeedbacks: []
    };
  }
}



