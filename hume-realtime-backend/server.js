// server.js
import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import morgan from 'morgan';
import { WebSocketServer, WebSocket } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { Buffer } from 'buffer';
import OpenAI from 'openai';
import {
  calculateEmotionStats,
  categorizeEmotionsForInterview,
  generateEmotionSummary,
  loadLearnedWeights
} from './emotionAnalyzer.js';
import {
  updateWeightsFromFeedback,
  loadWeights,
  getFeedbackStats,
  resetWeights,
  getCurrentMode,
  reconnectMLServer
} from './feedbackLearning_auto.js'; // 🆕 자동 모드: ML 서버 있으면 ML, 없으면 규칙 기반
import { generateInterviewQuestions } from './interviewQuestionGenerator.js';

/**
 * Hume AI Expression Measurement (멀티모달) 실시간 프록시 서버
 * - 프론트: ws://<host>:8000/ws 로 연결해 0.5~1.0초 단위 WebM/Opus 청크 전송
 * - 서버: 바이너리를 base64로 인코딩해 Hume WebSocket으로 JSON 페이로드로 전달
 * - 인증: 헤더 'X-Hume-Api-Key: <키>' 사용 (문서 기준)
 */

const PORT = process.env.PORT || 8000;
const HUME_API_KEY = process.env.HUME_API_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const HUME_WS_ENDPOINT =
  process.env.HUME_WS_ENDPOINT || 'wss://api.hume.ai/v0/stream/models';

if (!HUME_API_KEY) {
  console.error('[FATAL] Missing HUME_API_KEY in .env');
  process.exit(1);
}

if (!OPENAI_API_KEY) {
  console.error('[FATAL] Missing OPENAI_API_KEY in .env');
  process.exit(1);
}

// OpenAI 클라이언트 초기화
const openai = new OpenAI({
  apiKey: OPENAI_API_KEY,
});

console.log('[BOOT] Hume API Key 확인:', HUME_API_KEY.substring(0, 10) + '...' + HUME_API_KEY.substring(HUME_API_KEY.length - 4));
console.log('[BOOT] Hume WS Endpoint:', HUME_WS_ENDPOINT);

const app = express();
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' })); // JSON body 파싱

app.get('/health', (_req, res) => res.json({ ok: true, ts: Date.now() }));
app.get('/', (_req, res) =>
  res.send('Hume AI realtime proxy running. Connect to WebSocket at /ws')
);

// 면접 보고서 생성 엔드포인트
app.post('/api/generate-report', async (req, res) => {
  try {
    console.log('[REPORT] 보고서 생성 요청 받음');
    console.log('[REPORT] Request body:', JSON.stringify(req.body).substring(0, 200));
    
    const { emotionHistory, interviewDuration } = req.body;
    
    if (!emotionHistory || emotionHistory.length === 0) {
      console.log('[REPORT] 에러: 감정 데이터 없음');
      return res.status(400).json({ 
        error: '감정 데이터가 없습니다. 면접을 먼저 진행해주세요.' 
      });
    }

    console.log(`[REPORT] 보고서 생성 요청: ${emotionHistory.length}개의 감정 데이터`);

    // 감정 데이터 통계 계산
    console.log('[REPORT] 감정 통계 계산 중...');
    const emotionStats = calculateEmotionStats(emotionHistory);
    const interviewMetrics = categorizeEmotionsForInterview(emotionStats);
    
    // 면접 지표 요약 생성
    const metricsArray = Object.entries(interviewMetrics)
      .map(([key, data]) => ({
        key,
        ...data,
        percentage: (data.score * 100).toFixed(1)
      }))
      .sort((a, b) => b.score - a.score);
    
    const metricsSummary = metricsArray
      .map((m, idx) => `${idx + 1}. ${m.label}: ${m.percentage}% ${m.isPositive ? '(긍정)' : '(주의 필요)'}`)
      .join('\n');
    
    console.log('[REPORT] 면접 지표 분석 완료:', metricsArray);

    // OpenAI를 사용해 면접 피드백 보고서 생성
    const prompt = `
당신은 면접 전문가입니다. 다음은 면접자의 실시간 감정 분석 결과를 면접 평가 지표로 재분류한 데이터입니다.

면접 시간: ${Math.round(interviewDuration / 1000)}초

📊 면접 평가 지표 (감정 데이터 기반):
${metricsSummary}

각 지표 설명:
- 자신감: 면접자의 자기 확신과 안정감
- 긴장도: 불안감과 긴장 정도 (낮을수록 좋음)
- 집중도: 질문과 대화에 대한 몰입도
- 열정: 직무와 회사에 대한 열의
- 안정감: 감정 조절과 침착함
- 부정적 태도: 지루함, 혼란, 피로 등 (낮을수록 좋음)

위 면접 평가 데이터를 바탕으로 면접자에게 유용한 피드백 보고서를 작성해주세요.

보고서는 다음 항목을 포함해야 합니다:
1. **전반적인 면접 태도 평가**: 면접 지표를 통해 본 면접자의 전반적인 태도와 상태
2. **강점**: 면접자가 보여준 긍정적인 측면들 (높은 긍정 지표 중심)
3. **개선이 필요한 점**: 면접자가 개선할 수 있는 부분들 (높은 부정 지표나 낮은 긍정 지표 중심)
4. **구체적인 조언**: 다음 면접을 위한 실질적인 조언 3-5가지

보고서는 전문적이면서도 격려적인 톤으로 작성하고, 수치는 위의 지표들을 직접 인용하며, 한국어로 작성해주세요.
`;

    console.log('[REPORT] OpenAI API 호출 중...');
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "당신은 면접 전문가이자 감정 분석 전문가입니다. 면접자의 감정 데이터를 분석하여 건설적이고 도움이 되는 피드백을 제공합니다."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.7,
      max_tokens: 2000,
    });

    const report = completion.choices[0].message.content;
    console.log('[REPORT] OpenAI 보고서 생성 완료');

    res.json({
      success: true,
      report,
      stats: emotionStats,
      interviewMetrics: metricsArray, // 면접 지표 추가
      interviewDuration,
      generatedAt: new Date().toISOString(),
    });

  } catch (error) {
    console.error('[REPORT] 보고서 생성 실패 - 상세 에러:');
    console.error('[REPORT] Error name:', error.name);
    console.error('[REPORT] Error message:', error.message);
    console.error('[REPORT] Error stack:', error.stack);
    if (error.response) {
      console.error('[REPORT] OpenAI Response error:', error.response.data);
    }
    
    res.status(500).json({ 
      error: '보고서 생성 중 오류가 발생했습니다.',
      details: error.message,
      errorType: error.name
    });
  }
});

// 피드백 제출 및 가중치 학습 엔드포인트
app.post('/api/submit-feedback', async (req, res) => {
  try {
    console.log('[FEEDBACK] 피드백 제출 받음');
    
    const { metrics, overallRating, comment } = req.body;
    
    if (!metrics || !Array.isArray(metrics) || metrics.length === 0) {
      return res.status(400).json({ 
        error: '피드백 데이터가 유효하지 않습니다.' 
      });
    }
    
    if (!overallRating || overallRating < 1 || overallRating > 5) {
      return res.status(400).json({ 
        error: '전반적 만족도는 1-5점 사이여야 합니다.' 
      });
    }
    
    console.log(`[FEEDBACK] 피드백 처리 중: 전반적 만족도 ${overallRating}/5`);
    console.log(`[FEEDBACK] 지표별 평가:`, metrics);
    
    // 피드백 기반 가중치 학습
    const result = await updateWeightsFromFeedback({
      metrics,
      overallRating,
      comment
    });
    
    // 새로운 가중치를 emotionAnalyzer에 적용
    await loadLearnedWeights();
    
    console.log('[FEEDBACK] 가중치 학습 완료!');
    
    res.json({
      success: true,
      message: '피드백이 성공적으로 반영되었습니다!',
      result
    });
    
  } catch (error) {
    console.error('[FEEDBACK] 피드백 처리 실패:', error);
    res.status(500).json({ 
      error: '피드백 처리 중 오류가 발생했습니다.',
      details: error.message
    });
  }
});

// 현재 가중치 조회 엔드포인트
app.get('/api/weights', async (req, res) => {
  try {
    const weights = await loadWeights();
    console.log('[WEIGHTS] 현재 가중치 조회');
    
    res.json({
      success: true,
      weights,
      message: '현재 적용중인 가중치입니다.'
    });
  } catch (error) {
    console.error('[WEIGHTS] 가중치 조회 실패:', error);
    res.status(500).json({ 
      error: '가중치 조회 중 오류가 발생했습니다.',
      details: error.message
    });
  }
});

// 피드백 통계 조회 엔드포인트
app.get('/api/feedback-stats', async (req, res) => {
  try {
    const stats = await getFeedbackStats();
    console.log('[STATS] 피드백 통계 조회');
    
    res.json({
      success: true,
      stats,
      message: '피드백 통계를 불러왔습니다.'
    });
  } catch (error) {
    console.error('[STATS] 통계 조회 실패:', error);
    res.status(500).json({ 
      error: '통계 조회 중 오류가 발생했습니다.',
      details: error.message
    });
  }
});

// 가중치 초기화 엔드포인트 (관리자용)
app.post('/api/reset-weights', async (req, res) => {
  try {
    console.log('[WEIGHTS] 가중치 초기화 요청');
    
    const defaultWeights = await resetWeights();
    await loadLearnedWeights();
    
    console.log('[WEIGHTS] 가중치 초기화 완료');
    
    res.json({
      success: true,
      weights: defaultWeights,
      message: '가중치가 기본값으로 초기화되었습니다.'
    });
  } catch (error) {
    console.error('[WEIGHTS] 초기화 실패:', error);
    res.status(500).json({ 
      error: '가중치 초기화 중 오류가 발생했습니다.',
      details: error.message
    });
  }
});

// 🆕 현재 학습 모드 확인 엔드포인트
app.get('/api/learning-mode', async (req, res) => {
  try {
    const mode = getCurrentMode();
    
    res.json({
      success: true,
      ...mode,
      description: mode.usingMLServer 
        ? '4가지 ML 모델로 가중치 최적화 중 (Linear, RF, XGBoost, NN)'
        : '규칙 기반 알고리즘으로 가중치 조정 중'
    });
  } catch (error) {
    console.error('[MODE] 모드 확인 실패:', error);
    res.status(500).json({ 
      error: '모드 확인 중 오류가 발생했습니다.',
      details: error.message
    });
  }
});

// 🆕 ML 서버 재연결 시도 엔드포인트
app.post('/api/reconnect-ml', async (req, res) => {
  try {
    console.log('[ML] ML 서버 재연결 시도');
    
    const mode = await reconnectMLServer();
    
    res.json({
      success: true,
      ...mode,
      message: mode.mlServerAvailable 
        ? 'ML 서버 연결 성공!' 
        : 'ML 서버 연결 실패. 규칙 기반 모드로 작동합니다.'
    });
  } catch (error) {
    console.error('[ML] 재연결 실패:', error);
    res.status(500).json({ 
      error: 'ML 서버 재연결 중 오류가 발생했습니다.',
      details: error.message
    });
  }
});

// 🆕 LangGraph 면접 예상 질문 생성 엔드포인트
app.post('/api/generate-questions', async (req, res) => {
  try {
    console.log('[QUESTIONS] 면접 질문 생성 요청 받음');
    
    const { companyName, position, additionalInfo } = req.body;
    
    // 입력 검증
    if (!companyName || !position) {
      return res.status(400).json({ 
        error: '회사명과 직무 정보는 필수입니다.',
        required: ['companyName', 'position']
      });
    }
    
    console.log(`[QUESTIONS] 생성 중: ${companyName} - ${position}`);
    
    // LangGraph 워크플로우 실행
    const result = await generateInterviewQuestions({
      companyName,
      position,
      additionalInfo: additionalInfo || ''
    });
    
    console.log(`[QUESTIONS] ✅ 질문 생성 완료: ${result.questions.length}개`);
    
    res.json({
      success: true,
      ...result
    });
    
  } catch (error) {
    console.error('[QUESTIONS] 질문 생성 실패:', error);
    res.status(500).json({ 
      error: '면접 질문 생성 중 오류가 발생했습니다.',
      details: error.message
    });
  }
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

/** 간단 백프레셔 한계(바이트) */
const MAX_BUFFERED = 8 * 1024 * 1024; // 8MB

/** Hume WebSocket 생성 (헤더: X-Hume-Api-Key) */
function createHumeSocket() {
  const humeWs = new WebSocket(HUME_WS_ENDPOINT, {
    headers: { 'X-Hume-Api-Key': HUME_API_KEY },
  });
  return humeWs;
}

wss.on('connection', (client, req) => {
  const sessionId = uuidv4();
  console.log(`[CLIENT ${sessionId}] connected from ${req.socket.remoteAddress}`);

  let humeWs = null;
  let humeReady = false;
  let reconnectAttempts = 0;
  const MAX_RECONNECT_ATTEMPTS = 5;
  let reconnectTimer = null;

  // Hume 웹소켓 초기화 및 이벤트 핸들러 설정
  function setupHumeConnection() {
    humeWs = createHumeSocket();
    humeReady = false;

    // Hume 소켓 열리면 준비 완료
    humeWs.on('open', () => {
      humeReady = true;
      reconnectAttempts = 0;
      console.log(`[CLIENT ${sessionId}] ✅ Hume WS open - 연결 성공!`);
      console.log(`[CLIENT ${sessionId}] ⚠️  주의: MediaRecorder의 첫 청크만 분석 가능 (완전한 WebM 파일)`);
    });

    // Hume → Client (분석 결과 + 실시간 재가공 데이터 전달)
    humeWs.on('message', (data, isBinary) => {
      try {
        // 로그: Hume에서 받은 메시지 확인
        if (!isBinary) {
          const message = data.toString();
          
          // JSON 파싱하여 구조 확인
          try {
            const parsed = JSON.parse(message);
            
            if (parsed.prosody || parsed.face) {
              // 성공: 감정 데이터
              console.log(`[CLIENT ${sessionId}] 📊 감정 데이터 받음:`, {
                hasProsody: !!parsed.prosody,
                hasFace: !!parsed.face,
                prosodyCount: parsed.prosody?.predictions?.length || 0,
                faceCount: parsed.face?.predictions?.length || 0
              });

              // 🔥 실시간 재가공: 면접 지표로 변환
              try {
                const emotionStats = calculateEmotionStats([parsed]);
                const interviewMetrics = categorizeEmotionsForInterview(emotionStats);
                
                // 면접 지표를 배열로 변환
                const metricsArray = Object.entries(interviewMetrics)
                  .map(([key, data]) => ({
                    key,
                    ...data,
                    percentage: (data.score * 100).toFixed(1)
                  }))
                  .sort((a, b) => b.score - a.score);

                // 원본 + 재가공 데이터를 함께 전송
                const enrichedData = {
                  ...parsed,
                  interviewMetrics: metricsArray, // 재가공된 면접 지표 추가
                  timestamp: Date.now()
                };

                console.log(`[CLIENT ${sessionId}] ✅ 재가공 완료:`, metricsArray.map(m => `${m.label}=${m.percentage}%`).join(', '));

                if (client.readyState === WebSocket.OPEN) {
                  client.send(JSON.stringify(enrichedData));
                }
                return; // 재가공된 데이터를 보냈으므로 원본은 보내지 않음
              } catch (processError) {
                console.error(`[CLIENT ${sessionId}] ❌ 재가공 실패:`, processError.message);
                // 재가공 실패 시 원본 그대로 전달
              }
            } else if (parsed.error) {
              // 에러 (파싱 실패는 예상됨 - 첫 청크만 유효)
              console.log(`[CLIENT ${sessionId}] ⚠️  Hume 에러 (예상됨):`, parsed.error.substring(0, 100));
            } else {
              // 기타 메시지
              console.log(`[CLIENT ${sessionId}] ✅ Hume → Client:`, message.substring(0, 200));
            }
          } catch (e) {
            // JSON 파싱 실패는 무시
            console.log(`[CLIENT ${sessionId}] ✅ Hume → Client (non-JSON):`, message.substring(0, 100));
          }
        } else {
          console.log(`[CLIENT ${sessionId}] ✅ Hume → Client (binary):`, data.length, 'bytes');
        }

        if (client.readyState === WebSocket.OPEN) {
          client.send(data, { binary: isBinary });
        }
      } catch (err) {
        console.error(`[CLIENT ${sessionId}] ❌ Error forwarding message:`, err.message);
      }
    });

    humeWs.on('error', (err) => {
      console.error(`[CLIENT ${sessionId}] ❌ Hume WS error:`, err.message);
      console.error(`[CLIENT ${sessionId}] 에러 상세:`, err);
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ type: 'error', source: 'hume', message: err.message }));
      }
    });

    humeWs.on('close', (code, reason) => {
      console.warn(`[CLIENT ${sessionId}] ⚠️ Hume WS closed: code=${code}, reason="${reason}"`);
      humeReady = false;

      // 클라이언트가 여전히 연결되어 있으면 재연결 시도 (1분 타임아웃 대비)
      if (client.readyState === WebSocket.OPEN && reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        reconnectAttempts++;
        const delay = Math.min(1000 * Math.pow(2, reconnectAttempts - 1), 10000);
        console.log(`[CLIENT ${sessionId}] 🔄 재연결 시도 중... (${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS}), ${delay}ms 후 재시도`);
        
        // 지수 백오프로 재연결 (1초, 2초, 4초, ...)
        reconnectTimer = setTimeout(() => {
          if (client.readyState === WebSocket.OPEN) {
            setupHumeConnection();
          }
        }, delay);
      } else {
        // 재연결 실패 또는 클라이언트 연결 끊김
        console.error(`[CLIENT ${sessionId}] ❌ 재연결 불가능 - 클라이언트 연결 종료`);
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({ type: 'hume_closed', code, reason: reason.toString() }));
          client.close();
        }
      }
    });
  }

  // 초기 연결
  setupHumeConnection();

  // Client → Hume (바이너리 → base64 JSON 변환)
  client.on('message', (data, isBinary) => {
    if (!humeReady || humeWs.readyState !== WebSocket.OPEN) {
      console.warn(`[CLIENT ${sessionId}] ⚠️ 메시지 무시 - Hume 연결 상태: ready=${humeReady}, state=${humeWs?.readyState}`);
      return;
    }

    // 텍스트(JSON 컨트롤 메시지)는 그대로 패스
    if (!isBinary) {
      try {
        const obj = JSON.parse(data.toString());
        console.log(`[CLIENT ${sessionId}] 📤 Client → Hume (JSON control):`, JSON.stringify(obj).substring(0, 200));
        // 필요 시 모델 파라미터 동적 변경 지원
        humeWs.send(JSON.stringify(obj));
        return;
      } catch {
        // 텍스트지만 JSON 아니면 무시
        console.warn(`[CLIENT ${sessionId}] ⚠️ 텍스트 메시지지만 JSON 아님, 무시`);
      }
    }

    // 백프레셔
    if (humeWs.bufferedAmount > MAX_BUFFERED) {
      console.warn(`[CLIENT ${sessionId}] ⚠️ 백프레셔 발생: ${humeWs.bufferedAmount} bytes`);
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({
          type: 'server_backpressure',
          buffered: humeWs.bufferedAmount
        }));
      }
      return;
    }

    // 각 청크를 독립적으로 즉시 전송
    // 주의: MediaRecorder의 첫 청크만 완전한 WebM 파일이므로,
    // 이후 청크들은 Hume에서 파싱 에러가 발생할 수 있음
    const b64 = Buffer.from(data).toString('base64');
    
    console.log(`[CLIENT ${sessionId}] 📤 Hume로 전송: ${data.length} bytes → ${b64.length} base64 chars`);
    
    const payload = {
      models: {
        prosody: {}, // 음성 억양 분석
        face: {},    // 얼굴 표정 분석
      },
      data: b64,
    };

    humeWs.send(JSON.stringify(payload));
  });

  client.on('close', (code, reason) => {
    console.log(`[CLIENT ${sessionId}] client closed: ${code} ${reason}`);
    if (reconnectTimer) clearTimeout(reconnectTimer);
    try { humeWs?.close(); } catch {}
  });

  client.on('error', (err) => {
    console.error(`[CLIENT ${sessionId}] client WS error:`, err.message);
    if (reconnectTimer) clearTimeout(reconnectTimer);
    try { humeWs?.close(); } catch {}
  });

  // keepalive (일부 프록시/방화벽 환경 대비)
  const pingInterval = setInterval(() => {
    if (client.readyState !== WebSocket.OPEN) {
      clearInterval(pingInterval);
      return;
    }
    try { client.ping(); } catch {}
  }, 25000);
});

server.listen(PORT, () => {
  console.log(`[BOOT] Hume proxy listening on http://0.0.0.0:${PORT}`);
  console.log(`[BOOT] WS endpoint: ws://localhost:${PORT}/ws`);
});
