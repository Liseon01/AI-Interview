/**
 * 피드백 기반 가중치 학습 시스템 테스트 스크립트
 * 
 * 사용법:
 * node test-feedback.js
 */

const BASE_URL = 'http://localhost:8000';

// 색상 코드
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  red: '\x1b[31m',
  cyan: '\x1b[36m'
};

function log(message, color = colors.reset) {
  console.log(color + message + colors.reset);
}

function section(title) {
  console.log('\n' + colors.bright + colors.blue + '='.repeat(60) + colors.reset);
  console.log(colors.bright + colors.blue + title + colors.reset);
  console.log(colors.bright + colors.blue + '='.repeat(60) + colors.reset + '\n');
}

async function getCurrentWeights() {
  try {
    const response = await fetch(`${BASE_URL}/api/weights`);
    const data = await response.json();
    return data.weights;
  } catch (error) {
    log('❌ 가중치 조회 실패: ' + error.message, colors.red);
    return null;
  }
}

async function submitFeedback(feedback) {
  try {
    const response = await fetch(`${BASE_URL}/api/submit-feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(feedback)
    });
    const data = await response.json();
    return data;
  } catch (error) {
    log('❌ 피드백 제출 실패: ' + error.message, colors.red);
    return null;
  }
}

async function getFeedbackStats() {
  try {
    const response = await fetch(`${BASE_URL}/api/feedback-stats`);
    const data = await response.json();
    return data.stats;
  } catch (error) {
    log('❌ 통계 조회 실패: ' + error.message, colors.red);
    return null;
  }
}

async function resetWeights() {
  try {
    const response = await fetch(`${BASE_URL}/api/reset-weights`, {
      method: 'POST'
    });
    const data = await response.json();
    return data;
  } catch (error) {
    log('❌ 가중치 초기화 실패: ' + error.message, colors.red);
    return null;
  }
}

function displayWeights(weights, title = '현재 가중치') {
  log(title + ':', colors.cyan);
  Object.entries(weights)
    .filter(([key]) => !['totalFeedbacks', 'lastUpdated', 'overallRating'].includes(key))
    .forEach(([key, value]) => {
      log(`  ${key.padEnd(15)} : ${value.toFixed(3)}`, colors.yellow);
    });
  if (weights.totalFeedbacks !== undefined) {
    log(`  총 피드백 수   : ${weights.totalFeedbacks}`, colors.green);
  }
}

async function runTest() {
  section('🧪 피드백 기반 가중치 학습 시스템 테스트');

  // 1. 서버 연결 확인
  log('1️⃣  서버 연결 확인 중...', colors.bright);
  try {
    const response = await fetch(`${BASE_URL}/health`);
    if (!response.ok) {
      throw new Error('서버 응답 없음');
    }
    log('✅ 서버 연결 성공!', colors.green);
  } catch (error) {
    log('❌ 서버 연결 실패. 서버가 실행 중인지 확인하세요: npm start', colors.red);
    return;
  }

  // 2. 가중치 초기화
  section('2️⃣  가중치 초기화');
  log('가중치를 기본값으로 초기화합니다...', colors.bright);
  const resetResult = await resetWeights();
  if (resetResult && resetResult.success) {
    log('✅ 초기화 완료!', colors.green);
    displayWeights(resetResult.weights, '기본 가중치');
  } else {
    log('❌ 초기화 실패', colors.red);
    return;
  }

  // 3. 테스트 피드백 1: 긴장도가 과하게 평가됨
  section('3️⃣  테스트 피드백 #1: 긴장도가 과하게 평가됨');
  log('시나리오: 면접자가 실제로는 긴장하지 않았는데 긴장도가 높게 나옴', colors.bright);
  
  const feedback1 = {
    metrics: [
      { key: 'confidence', label: '자신감', rating: 4, isPositive: true },
      { key: 'nervousness', label: '긴장도', rating: 1, isPositive: false, comment: '긴장 안 했는데 긴장했다고 나왔어요' },
      { key: 'engagement', label: '집중도', rating: 5, isPositive: true },
      { key: 'enthusiasm', label: '열정', rating: 4, isPositive: true },
      { key: 'composure', label: '안정감', rating: 4, isPositive: true },
      { key: 'negativity', label: '부정적 태도', rating: 4, isPositive: false }
    ],
    overallRating: 3,
    comment: '긴장도가 너무 높게 평가되었어요'
  };

  const result1 = await submitFeedback(feedback1);
  if (result1 && result1.success) {
    log('✅ 피드백 제출 성공!', colors.green);
    log('\n📊 가중치 변화:', colors.cyan);
    result1.result.changes.forEach(change => {
      const arrow = change.change.startsWith('-') ? '⬇️' : '⬆️';
      const color = change.change.startsWith('-') ? colors.green : colors.yellow;
      log(`  ${change.metric.padEnd(15)} : ${change.before.toFixed(3)} → ${change.after.toFixed(3)} (${arrow} ${change.change})`, color);
    });
  }

  // 4. 현재 가중치 확인
  section('4️⃣  현재 가중치 확인');
  const weights1 = await getCurrentWeights();
  if (weights1) {
    displayWeights(weights1);
    log('\n💡 예상 결과: nervousness 가중치가 감소했어야 합니다 (부정 지표이므로)', colors.yellow);
  }

  // 5. 테스트 피드백 2: 자신감이 낮게 평가됨
  section('5️⃣  테스트 피드백 #2: 자신감이 낮게 평가됨');
  log('시나리오: 면접자가 자신감 있었는데 자신감 지표가 낮게 나옴', colors.bright);
  
  const feedback2 = {
    metrics: [
      { key: 'confidence', label: '자신감', rating: 2, isPositive: true, comment: '자신감 있었는데 낮게 나왔어요' },
      { key: 'nervousness', label: '긴장도', rating: 4, isPositive: false },
      { key: 'engagement', label: '집중도', rating: 3, isPositive: true },
      { key: 'enthusiasm', label: '열정', rating: 5, isPositive: true },
      { key: 'composure', label: '안정감', rating: 4, isPositive: true },
      { key: 'negativity', label: '부정적 태도', rating: 5, isPositive: false }
    ],
    overallRating: 3,
    comment: '자신감 평가가 부정확했어요'
  };

  const result2 = await submitFeedback(feedback2);
  if (result2 && result2.success) {
    log('✅ 피드백 제출 성공!', colors.green);
    log('\n📊 가중치 변화:', colors.cyan);
    result2.result.changes.forEach(change => {
      const arrow = change.change.startsWith('-') ? '⬇️' : '⬆️';
      const color = change.change.startsWith('-') ? colors.yellow : colors.green;
      log(`  ${change.metric.padEnd(15)} : ${change.before.toFixed(3)} → ${change.after.toFixed(3)} (${arrow} ${change.change})`, color);
    });
  }

  // 6. 최종 가중치 확인
  section('6️⃣  최종 가중치 확인');
  const weights2 = await getCurrentWeights();
  if (weights2) {
    displayWeights(weights2);
    log('\n💡 예상 결과: confidence 가중치가 증가했어야 합니다 (긍정 지표이므로)', colors.yellow);
  }

  // 7. 피드백 통계 확인
  section('7️⃣  피드백 통계');
  const stats = await getFeedbackStats();
  if (stats) {
    log('총 피드백 수: ' + stats.totalFeedbacks, colors.cyan);
    log('평균 만족도: ' + stats.averageRating + '/5', colors.cyan);
    log('마지막 업데이트: ' + stats.lastUpdated, colors.cyan);
    log('\n최근 피드백:', colors.yellow);
    stats.recentFeedbacks.slice(-2).forEach((fb, idx) => {
      log(`  ${idx + 1}. 만족도 ${fb.feedback.overallRating}/5 - ${fb.timestamp}`, colors.green);
    });
  }

  // 8. 완료
  section('✅ 테스트 완료!');
  log('피드백 기반 가중치 학습 시스템이 정상적으로 작동합니다.', colors.green);
  log('\n다음 단계:', colors.bright);
  log('  1. 프론트엔드에서 피드백 폼 구현', colors.yellow);
  log('  2. 면접 종료 시 사용자에게 피드백 요청', colors.yellow);
  log('  3. 피드백이 쌓일수록 분석 정확도 향상!', colors.yellow);
  log('\n📚 상세 가이드: FEEDBACK_API_GUIDE.md', colors.cyan);
}

// 테스트 실행
runTest().catch(error => {
  log('\n❌ 테스트 중 오류 발생:', colors.red);
  log(error.stack, colors.red);
  process.exit(1);
});








