// interviewQuestionGenerator.js
import { ChatOpenAI } from '@langchain/openai';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';

/**
 * LangGraph 스타일 면접 예상 질문 생성 시스템
 * (프롬프트 오류 해결을 위해 직접 메시지 사용)
 * 
 * 워크플로우:
 * 1. 회사 정보 분석
 * 2. 직무 특성 파악
 * 3. 면접 질문 생성
 */

// OpenAI 모델 초기화
const model = new ChatOpenAI({
  modelName: 'gpt-4o-mini',
  temperature: 0.7,
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * 노드 1: 회사 정보 분석
 */
async function analyzeCompany({ companyName, additionalInfo }) {
  console.log('[LangGraph] 📊 Step 1: 회사 정보 분석 중...');
  
  const messages = [
    new SystemMessage('당신은 기업 분석 전문가입니다. 회사의 특징, 문화, 가치관을 분석합니다.'),
    new HumanMessage(`
회사명: ${companyName}
추가 정보: ${additionalInfo || '정보 없음'}

이 회사의 주요 특징, 기업 문화, 핵심 가치를 간단히 분석해주세요. (3-5문장)
만약 회사 정보가 부족하면 일반적인 업계 트렌드로 추론해주세요.
    `)
  ];

  const response = await model.invoke(messages);
  console.log('[LangGraph] ✅ 회사 분석 완료');
  
  return response.content;
}

/**
 * 노드 2: 직무 특성 분석
 */
async function analyzePosition({ companyName, position, companyAnalysis }) {
  console.log('[LangGraph] 💼 Step 2: 직무 특성 분석 중...');
  
  const messages = [
    new SystemMessage('당신은 HR 전문가입니다. 직무의 핵심 역량과 요구사항을 분석합니다.'),
    new HumanMessage(`
회사: ${companyName}
직무: ${position}
회사 분석: ${companyAnalysis}

이 직무에서 요구되는 핵심 역량, 기술, 자질을 분석해주세요. (3-5문장)
    `)
  ];

  const response = await model.invoke(messages);
  console.log('[LangGraph] ✅ 직무 분석 완료');
  
  return response.content;
}

/**
 * 노드 3: 면접 질문 생성
 */
async function generateQuestions({ companyName, position, companyAnalysis, positionAnalysis }) {
  console.log('[LangGraph] 💡 Step 3: 면접 질문 생성 중...');
  
  const messages = [
    new SystemMessage('당신은 면접 전문가입니다. 실제 면접에서 나올 법한 질문을 만듭니다.'),
    new HumanMessage(`
회사: ${companyName}
직무: ${position}
회사 특징: ${companyAnalysis}
직무 요구사항: ${positionAnalysis}

위 정보를 바탕으로 실제 면접에서 나올 만한 예상 질문 10개를 생성해주세요.

질문 카테고리를 다양하게 포함하세요:
- 경험 및 역량 확인 질문 (3개)
- 기술/전문성 질문 (3개)
- 문화 적합성 질문 (2개)
- 상황 대처 질문 (2개)

각 질문은 다음 JSON 형식으로 작성해주세요:
{
  "category": "카테고리명",
  "question": "질문 내용",
  "purpose": "이 질문을 통해 파악하고자 하는 것",
  "tip": "답변 시 고려할 점"
}

반드시 JSON 배열 형태로만 응답해주세요. 다른 설명은 포함하지 마세요.
    `)
  ];

  const response = await model.invoke(messages);
  
  // JSON 파싱 (마크다운 코드 블록 제거)
  let content = response.content.trim();
  content = content.replace(/```json\n?/g, '').replace(/```\n?/g, '');
  
  let questions = [];
  try {
    questions = JSON.parse(content);
  } catch (error) {
    console.error('[LangGraph] ⚠️ JSON 파싱 실패, 재시도...');
    // 간단한 폴백: 텍스트를 질문으로 분리
    const lines = content.split('\n').filter(line => line.trim().length > 10);
    questions = lines.slice(0, 10).map((q, idx) => ({
      category: idx < 3 ? '경험 및 역량' : idx < 6 ? '기술/전문성' : idx < 8 ? '문화 적합성' : '상황 대처',
      question: q.replace(/^\d+\.\s*/, '').replace(/^[-*]\s*/, ''),
      purpose: '면접자 평가',
      tip: '구체적이고 진솔하게 답변하세요.'
    }));
  }

  console.log('[LangGraph] ✅ 질문 생성 완료:', questions.length, '개');
  return questions;
}

/**
 * 면접 질문 생성 (순차 실행 - LangGraph 스타일)
 */
export async function generateInterviewQuestions({ companyName, position, additionalInfo = '' }) {
  console.log('[LangGraph] 🚀 면접 질문 생성 시작 (3단계 워크플로우)');
  console.log(`[LangGraph] 회사: ${companyName}, 직무: ${position}`);
  
  try {
    // Step 1: 회사 분석
    const companyAnalysis = await analyzeCompany({
      companyName,
      additionalInfo
    });
    
    // Step 2: 직무 분석
    const positionAnalysis = await analyzePosition({
      companyName,
      position,
      companyAnalysis
    });
    
    // Step 3: 질문 생성
    const questions = await generateQuestions({
      companyName,
      position,
      companyAnalysis,
      positionAnalysis
    });
    
    console.log('[LangGraph] ✅ 워크플로우 완료!');
    
    return {
      companyName,
      position,
      companyAnalysis,
      positionAnalysis,
      questions,
      generatedAt: new Date().toISOString()
    };
    
  } catch (error) {
    console.error('[LangGraph] ❌ 워크플로우 실패:', error);
    throw error;
  }
}
