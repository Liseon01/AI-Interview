/**
 * Python ML 서버 기반 가중치 학습
 * - 4가지 ML 모델 중 선택 가능
 * - 마이크로서비스 아키텍처
 */

const ML_SERVER_URL = process.env.ML_SERVER_URL || 'http://localhost:5000';

/**
 * Python ML 서버로 가중치 업데이트 요청
 * @param {Object} feedback - 사용자 피드백
 * @returns {Object} 업데이트된 가중치
 */
export async function updateWeightsFromFeedback(feedback) {
  console.log('[LEARNING_ML] Python ML 서버로 가중치 학습 요청');
  console.log('[LEARNING_ML] ML 서버 URL:', ML_SERVER_URL);
  
  try {
    // 현재 가중치 로드
    const currentWeights = await loadWeights();
    
    // Python ML 서버로 요청 (엔삼블 최적 모델 선택)
    const response = await fetch(`${ML_SERVER_URL}/ml/update-weights-ensemble`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        feedback,
        currentWeights
      })
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'ML 서버 요청 실패');
    }
    
    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.error || '가중치 업데이트 실패');
    }
    
    // trainingTime/메모리: 엔삼블 응답에 맞춰 유연 추출
    const selectedModel = result.model;
    const selectedMetrics = result.metrics?.[selectedModel] || {};
    const trainingTime = result.trainingTime ?? selectedMetrics.training_time ?? 0;
    const memoryMb = result.metrics?.memory_mb ?? selectedMetrics.memory_usage_mb ?? null;

    console.log('[LEARNING_ML] ML 서버 응답 받음:', {
      model: selectedModel,
      trainingTime,
      memory: memoryMb
    });
    
    // 새 가중치에 메타데이터 추가
    const newWeights = {
      ...result.newWeights,
      totalFeedbacks: (currentWeights.totalFeedbacks || 0) + 1,
      lastUpdated: new Date().toISOString(),
      mlModel: selectedModel
    };
    
    // 가중치 저장
    await saveWeights(newWeights);
    
    // 피드백 히스토리 저장
    await saveFeedbackHistory({
      feedback,
      oldWeights: currentWeights,
      newWeights: { ...newWeights },
      mlModel: selectedModel,
      trainingTime
    });
    
    console.log('[LEARNING_ML] 가중치 학습 완료!');
    console.log(`[LEARNING_ML] 사용 모델: ${selectedModel}`);
    console.log(`[LEARNING_ML] 학습 시간: ${Number(trainingTime).toFixed(4)}초`);
    
    return {
      success: true,
      updatedWeights: newWeights,
      mlModel: selectedModel,
      trainingTime,
      changes: Object.keys(newWeights)
        .filter(key => !['totalFeedbacks', 'lastUpdated', 'mlModel'].includes(key))
        .map(key => ({
          metric: key,
          before: currentWeights[key],
          after: newWeights[key],
          change: ((newWeights[key] - currentWeights[key]) / currentWeights[key] * 100).toFixed(2) + '%'
        }))
    };
    
  } catch (error) {
    console.error('[LEARNING_ML] 가중치 학습 실패:', error);
    console.error('[LEARNING_ML] ML 서버가 실행 중인지 확인하세요: python app.py');
    throw error;
  }
}

/**
 * ML 서버 헬스 체크
 */
export async function checkMLServer() {
  try {
    const response = await fetch(`${ML_SERVER_URL}/health`);
    const data = await response.json();
    return data;
  } catch (error) {
    return {
      status: 'unavailable',
      error: error.message
    };
  }
}

/**
 * ML 모델 변경
 * @param {string} modelName - 'linear', 'random_forest', 'xgboost', 'neural_network'
 */
export async function setMLModel(modelName) {
  try {
    const response = await fetch(`${ML_SERVER_URL}/ml/set-model`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: modelName })
    });
    
    const result = await response.json();
    return result;
  } catch (error) {
    console.error('[LEARNING_ML] 모델 변경 실패:', error);
    throw error;
  }
}

// feedbackLearning.js의 함수들 import
import {
  loadWeights,
  resetWeights,
  getFeedbackStats
} from './feedbackLearning.js';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEIGHTS_FILE = path.join(__dirname, 'weights.json');
const FEEDBACK_HISTORY_FILE = path.join(__dirname, 'feedback_history.json');

async function saveWeights(weights) {
  try {
    await fs.writeFile(WEIGHTS_FILE, JSON.stringify(weights, null, 2), 'utf-8');
    console.log('[LEARNING_ML] 가중치 저장 완료');
  } catch (error) {
    console.error('[LEARNING_ML] 가중치 저장 실패:', error);
    throw error;
  }
}

async function saveFeedbackHistory(feedback) {
  try {
    let history = [];
    try {
      const data = await fs.readFile(FEEDBACK_HISTORY_FILE, 'utf-8');
      history = JSON.parse(data);
    } catch {
      // 파일이 없으면 빈 배열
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
  } catch (error) {
    console.error('[LEARNING_ML] 피드백 히스토리 저장 실패:', error);
  }
}

// Re-export
export { loadWeights, resetWeights, getFeedbackStats };







