/**
 * Hume AI 감정 데이터 분석 및 재가공 모듈
 * - Hume AI의 기본 감정들을 면접 평가 지표로 변환
 * - 감정 통계 계산 및 분석
 * - 피드백 기반 동적 가중치 적용
 */

import { loadWeights } from './feedbackLearning.js';

// 면접 관련 감정 매핑 정의 (기본값)
// 100점 만점 기준 45~75점 범위로 조정 (배율 2.5 적용)
const BASE_INTERVIEW_EMOTION_MAPPING = {
  // 자신감 (긍정)
  confidence: {
    label: '자신감',
    emotions: ['Determination', 'Calmness', 'Satisfaction', 'Concentration', 'Admiration'],
    weight: 1.0,
    isPositive: true
  },
  // 긴장도 (부정)
  nervousness: {
    label: '긴장도',
    emotions: ['Anxiety', 'Fear', 'Awkwardness', 'Embarrassment', 'Distress'],
    weight: 0.8,
    isPositive: false
  },
  // 집중도/몰입도 (긍정)
  engagement: {
    label: '집중도',
    emotions: ['Concentration', 'Interest', 'Contemplation', 'Realization'],
    weight: 0.9,
    isPositive: true
  },
  // 열정/적극성 (긍정)
  enthusiasm: {
    label: '열정',
    emotions: ['Excitement', 'Joy', 'Amusement', 'Surprise (positive)', 'Ecstasy'],
    weight: 0.7,
    isPositive: true
  },
  // 안정감 (긍정)
  composure: {
    label: '안정감',
    emotions: ['Calmness', 'Relief', 'Contentment', 'Satisfaction'],
    weight: 0.8,
    isPositive: true
  },
  // 부정적 태도 (부정)
  negativity: {
    label: '부정적 태도',
    emotions: ['Boredom', 'Confusion', 'Disappointment', 'Sadness', 'Tiredness', 'Disgust'],
    weight: 0.7,
    isPositive: false
  }
};

// 동적 가중치가 적용된 매핑 (초기화 시 로드됨)
export let INTERVIEW_EMOTION_MAPPING = { ...BASE_INTERVIEW_EMOTION_MAPPING };

/**
 * 학습된 가중치를 로드하여 매핑 업데이트
 */
export async function loadLearnedWeights() {
  try {
    const learnedWeights = await loadWeights();
    console.log('[EMOTION_ANALYZER] 학습된 가중치 적용:', learnedWeights);
    
    // 학습된 가중치를 매핑에 적용
    Object.keys(BASE_INTERVIEW_EMOTION_MAPPING).forEach(key => {
      if (learnedWeights[key] !== undefined) {
        INTERVIEW_EMOTION_MAPPING[key] = {
          ...BASE_INTERVIEW_EMOTION_MAPPING[key],
          weight: learnedWeights[key]
        };
      }
    });
    
    console.log('[EMOTION_ANALYZER] 가중치 적용 완료!');
    return true;
  } catch (error) {
    console.error('[EMOTION_ANALYZER] 가중치 로드 실패, 기본값 사용:', error);
    INTERVIEW_EMOTION_MAPPING = { ...BASE_INTERVIEW_EMOTION_MAPPING };
    return false;
  }
}

// 서버 시작 시 학습된 가중치 자동 로드
loadLearnedWeights();

/**
 * 감정 통계 계산 함수
 * @param {Array} emotionHistory - Hume AI에서 받은 감정 데이터 배열
 * @returns {Array} 각 감정의 평균, 최대값, 출현 빈도를 포함한 통계 배열
 */
export function calculateEmotionStats(emotionHistory) {
  const allEmotions = {};
  let totalSamples = 0;

  emotionHistory.forEach(data => {
    let emotions = [];
    
    // face 또는 prosody 데이터에서 감정 추출
    if (data.face?.predictions?.[0]?.emotions) {
      emotions = data.face.predictions[0].emotions;
    } else if (data.prosody?.predictions?.[0]?.emotions) {
      emotions = data.prosody.predictions[0].emotions;
    }

    emotions.forEach(emotion => {
      if (!allEmotions[emotion.name]) {
        allEmotions[emotion.name] = {
          total: 0,
          count: 0,
          max: 0,
        };
      }
      allEmotions[emotion.name].total += emotion.score;
      allEmotions[emotion.name].count += 1;
      allEmotions[emotion.name].max = Math.max(allEmotions[emotion.name].max, emotion.score);
    });
    
    totalSamples += 1;
  });

  // 평균 계산
  const stats = Object.entries(allEmotions).map(([name, data]) => ({
    name,
    average: data.total / data.count,
    max: data.max,
    frequency: (data.count / totalSamples) * 100,
  }));

  // 평균 점수 기준으로 정렬
  stats.sort((a, b) => b.average - a.average);

  // 디버깅: 상위 5개 감정의 average 출력
  console.log('[EMOTION_ANALYZER] Top 5 emotions:', 
    stats.slice(0, 5).map(s => `${s.name}:${s.average.toFixed(3)}`).join(', ')
  );

  return stats;
}

/**
 * 면접 맥락으로 감정 재분류
 * Hume AI의 기본 감정들을 면접 평가 지표로 변환하고 가중치 적용
 * @param {Array} emotionStats - calculateEmotionStats()의 결과
 * @returns {Object} 면접 지표별 점수 및 메타데이터
 */
export function categorizeEmotionsForInterview(emotionStats) {
  const interviewMetrics = {};
  
  // 각 면접 지표별로 점수 계산
  Object.entries(INTERVIEW_EMOTION_MAPPING).forEach(([key, category]) => {
    let totalScore = 0;
    let emotionCount = 0;
    
    category.emotions.forEach(emotionName => {
      const emotionStat = emotionStats.find(e => e.name === emotionName);
      if (emotionStat) {
        // 가중치 적용 + 스케일링
        // average (보통 0.05~0.25) × weight (0.7~1.0) × 배율 2.5
        // 목표: 0.50~0.80 범위 (server.js에서 *100하여 50~80%)
        const contribution = emotionStat.average * category.weight * 2.5;
        totalScore += contribution;
        emotionCount += 1;
      }
    });
    
    if (emotionCount > 0) {
      // 평균 계산 (최대 1.0으로 제한, server.js에서 *100하여 퍼센트로 변환)
      const rawScore = totalScore / emotionCount;
      const finalScore = Math.min(rawScore, 1.0);
      
      // 디버깅 로그
      if (rawScore > 0.95) {
        console.log(`[EMOTION_ANALYZER] ${key}: rawScore=${rawScore.toFixed(3)}, clipped to 1.0`);
      }
      
      interviewMetrics[key] = {
        label: category.label,
        score: finalScore,
        isPositive: category.isPositive,
        emotionCount
      };
    }
  });
  
  return interviewMetrics;
}

/**
 * 감정 요약 생성 함수
 * @param {Array} stats - 감정 통계 배열
 * @returns {string} 상위 10개 감정의 요약 텍스트
 */
export function generateEmotionSummary(stats) {
  const top10 = stats.slice(0, 10);
  let summary = '';

  top10.forEach((emotion, idx) => {
    summary += `${idx + 1}. ${emotion.name}: 평균 ${(emotion.average * 100).toFixed(1)}%, 최대 ${(emotion.max * 100).toFixed(1)}%, 출현율 ${emotion.frequency.toFixed(1)}%\n`;
  });

  return summary;
}


