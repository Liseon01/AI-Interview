import React, { useState, useRef } from "react";
import WebcamRecorder from "./components/WebcamRecorder";
import EmotionGauge from "./components/EmotionGauge";
import LiveFeedback from "./components/LiveFeedback";
import FeedbackModal from "./components/FeedbackModal";
import QuestionGeneratorModal from "./components/QuestionGeneratorModal";
import QuestionNavigator from "./components/QuestionNavigator";
import InterviewMode from "./components/InterviewMode";
import "./App.css";

function App() {
  const [emotionData, setEmotionData] = useState(null);
  const [emotionHistory, setEmotionHistory] = useState([]);
  const [interviewStartTime, setInterviewStartTime] = useState(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [report, setReport] = useState(null);
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [interviewQuestions, setInterviewQuestions] = useState(null);
  const [isInterviewMode, setIsInterviewMode] = useState(false);
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [generatedQuestionData, setGeneratedQuestionData] = useState(null);
  const isCollectingRef = useRef(false); // 데이터 수집 중인지 추적

  // 면접 시작
  const handleInterviewStart = () => {
    setEmotionHistory([]);
    setInterviewStartTime(Date.now());
    setReport(null);
    setShowFeedbackForm(false);
    isCollectingRef.current = true; // 수집 시작
    console.log("📝 면접 데이터 수집 시작");
  };

  // 면접 종료
  const handleInterviewEnd = () => {
    isCollectingRef.current = false; // 수집 종료
    console.log(`📊 면접 종료. 총 ${emotionHistory.length}개의 감정 데이터 수집`);
  };

  // 감정 데이터 수신
  const handleAnalysis = (data) => {
    setEmotionData(data);
    
    // 감정 데이터를 히스토리에 추가
    if (isCollectingRef.current) {
      setEmotionHistory(prev => {
        const newHistory = [...prev, {
          ...data,
          timestamp: Date.now()
        }];
        console.log(`📊 감정 데이터 수집: ${newHistory.length}개`);
        return newHistory;
      });
    }
  };

  // 보고서 생성 요청
  const generateReport = async () => {
    if (emotionHistory.length === 0) {
      alert("⚠️ 면접 데이터가 없습니다. 먼저 면접을 진행해주세요.");
      return;
    }

    setIsGeneratingReport(true);
    
    try {
      const interviewDuration = Date.now() - interviewStartTime;
      
      console.log("📤 보고서 생성 요청:", {
        데이터수: emotionHistory.length,
        면접시간: Math.round(interviewDuration / 1000) + "초"
      });

      const response = await fetch("http://localhost:8000/api/generate-report", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          emotionHistory,
          interviewDuration,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "보고서 생성 실패");
      }

      const result = await response.json();
      setReport(result);
      console.log("✅ 보고서 생성 완료");

    } catch (error) {
      console.error("❌ 보고서 생성 실패:", error);
      alert(`보고서 생성 중 오류가 발생했습니다: ${error.message}`);
    } finally {
      setIsGeneratingReport(false);
    }
  };

  // 질문 생성 완료 핸들러
  const handleQuestionGenerated = (data) => {
    setGeneratedQuestionData(data);
    console.log('✅ 질문 생성 완료:', data);
  };

  // 실전 면접 시작
  const handleStartInterview = (questions) => {
    setInterviewQuestions(questions);
    setIsInterviewMode(true);
    console.log('🎤 실전 면접 모드 시작:', questions.length, '개 질문');
  };

  // 실전 면접 완료
  const handleInterviewComplete = (answers) => {
    setIsInterviewMode(false);
    console.log('✅ 실전 면접 완료:', answers);
    alert(`✅ 면접이 완료되었습니다!\n총 ${answers.length}개의 질문에 답변하셨습니다.`);
  };

  // 실전 면접 취소
  const handleInterviewCancel = () => {
    if (window.confirm('정말 면접을 종료하시겠습니까?')) {
      setIsInterviewMode(false);
      console.log('❌ 실전 면접 취소');
    }
  };

  // 보고서 다운로드
  const downloadReport = () => {
    if (!report) return;

    const reportText = `
====================================
AI 면접 감정 분석 보고서
====================================

생성일시: ${new Date(report.generatedAt).toLocaleString('ko-KR')}
면접 시간: ${Math.round(report.interviewDuration / 1000)}초
분석 데이터: ${emotionHistory.length}개

====================================
📊 면접 평가 지표
====================================

${report.interviewMetrics ? report.interviewMetrics.map((metric) => 
  `${metric.label}: ${metric.percentage}% ${metric.isPositive ? '(긍정 지표)' : '(주의 필요)'}`
).join('\n') : '데이터 없음'}

====================================
피드백
====================================

${report.report}

====================================
상세 감정 통계 (Top 10)
====================================

${report.stats.slice(0, 10).map((stat, idx) => 
  `${idx + 1}. ${stat.name}
   - 평균: ${(stat.average * 100).toFixed(1)}%
   - 최대: ${(stat.max * 100).toFixed(1)}%
   - 출현율: ${stat.frequency.toFixed(1)}%`
).join('\n\n')}

====================================
`;

    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `면접_보고서_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    console.log("💾 보고서 다운로드 완료");
  };

  return (
    <div className="App">
      {/* 질문 생성 모달 */}
      <QuestionGeneratorModal
        isOpen={showQuestionModal}
        onClose={() => setShowQuestionModal(false)}
        onGenerated={handleQuestionGenerated}
      />

      {/* 실전 면접 모드 (전체 화면 오버레이) */}
      {isInterviewMode && interviewQuestions && (
        <InterviewMode
          questions={interviewQuestions}
          onComplete={handleInterviewComplete}
          onCancel={handleInterviewCancel}
        />
      )}

      {/* 헤더 */}
      <header className="app-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <h1 className="app-title" style={{ margin: 0 }}>🎭 AI 면접 감정 분석 시스템</h1>
            <p className="app-subtitle" style={{ margin: '8px 0 0 0' }}>
              Hume AI 기반 실시간 감정 분석으로 면접 퍼포먼스를 향상시키세요
            </p>
          </div>
          <button
            onClick={() => setShowQuestionModal(true)}
            style={{
              padding: '12px 24px',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: '600',
              fontSize: '15px',
              boxShadow: '0 4px 12px rgba(102, 126, 234, 0.3)',
              transition: 'all 0.2s',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
            onMouseEnter={(e) => {
              e.target.style.transform = 'translateY(-2px)';
              e.target.style.boxShadow = '0 6px 16px rgba(102, 126, 234, 0.4)';
            }}
            onMouseLeave={(e) => {
              e.target.style.transform = 'translateY(0)';
              e.target.style.boxShadow = '0 4px 12px rgba(102, 126, 234, 0.3)';
            }}
          >
            💡 면접 질문 생성
          </button>
        </div>
      </header>
      
      {/* 메인 컨텐츠: 캠 화면과 실시간 피드백 */}
      <div className="main-grid">
        {/* 왼쪽: 웹캠 */}
        <div className="main-grid-item">
          <WebcamRecorder 
            onAnalysis={handleAnalysis} 
            onInterviewStart={handleInterviewStart}
            onInterviewEnd={handleInterviewEnd}
          />
        </div>
        
        {/* 오른쪽: 실시간 피드백 */}
        <div className="main-grid-item">
          <LiveFeedback emotionData={emotionData} />
        </div>
      </div>
      
      {/* 생성된 질문 네비게이터 (차트 위) */}
      {generatedQuestionData && (
        <QuestionNavigator
          questions={generatedQuestionData.questions}
          onStartInterview={handleStartInterview}
          onClose={() => setGeneratedQuestionData(null)}
        />
      )}

      {/* 하단: 감정 차트 */}
      <EmotionGauge emotionData={emotionData} />
      
      {/* 보고서 생성 섹션 */}
      {interviewStartTime && (
        <div className="card" style={{ 
          margin: "30px auto", 
          maxWidth: "1000px",
          animation: "fadeInUp 0.6s ease-out"
        }}>
          <div className="card-header">
            <h2 className="card-title">
              📊 면접 보고서
            </h2>
          </div>
          
          <div className="card-body">
            <div style={{ 
              marginBottom: "24px", 
              display: "flex", 
              gap: "16px",
              flexWrap: "wrap"
            }}>
              <div className="badge badge-primary">
                📈 감정 데이터: <strong>{emotionHistory.length}개</strong>
              </div>
              <div className="badge badge-success">
                ⏱️ 면접 시간: <strong>{Math.round((Date.now() - interviewStartTime) / 1000)}초</strong>
              </div>
            </div>

            <button
              onClick={generateReport}
              disabled={isGeneratingReport || emotionHistory.length === 0}
              className={`btn btn-block ${emotionHistory.length === 0 ? '' : 'btn-success'}`}
            >
              {isGeneratingReport ? (
                <>
                  <span className="spinner" style={{ width: "20px", height: "20px", borderWidth: "2px" }}></span>
                  보고서 생성 중...
                </>
              ) : (
                <>📝 AI 보고서 생성</>
              )}
            </button>

          {report && (
            <div style={{ 
              marginTop: "24px",
              padding: "24px",
              backgroundColor: "var(--success-50)",
              borderRadius: "var(--radius-lg)",
              border: "2px solid var(--success-500)",
              textAlign: "left",
              animation: "scaleIn 0.4s ease-out"
            }}>
              <div style={{ 
                display: "flex", 
                justifyContent: "space-between", 
                alignItems: "center",
                marginBottom: "20px",
                flexWrap: "wrap",
                gap: "12px"
              }}>
                <h3 style={{ 
                  margin: 0, 
                  fontSize: "20px",
                  fontWeight: "700",
                  color: "var(--success-700)"
                }}>
                  ✅ 보고서 생성 완료
                </h3>
                <div style={{ display: "flex", gap: "12px" }}>
                  <button
                    onClick={downloadReport}
                    className="btn btn-primary"
                    style={{ padding: "10px 20px" }}
                  >
                    💾 다운로드
                  </button>
                  {!showFeedbackForm && (
                    <button
                      onClick={() => setShowFeedbackForm(true)}
                      className="btn btn-success"
                      style={{ padding: "10px 20px" }}
                    >
                      ⭐ 피드백 작성
                    </button>
                  )}
                </div>
              </div>

              <div style={{ 
                whiteSpace: "pre-wrap",
                lineHeight: "1.8",
                fontSize: "15px",
                color: "var(--gray-700)",
                backgroundColor: "white",
                padding: "20px",
                borderRadius: "var(--radius-md)",
                boxShadow: "var(--shadow-sm)"
              }}>
                {report.report}
              </div>

              {/* 면접 평가 지표 */}
              {report.interviewMetrics && (
                <div style={{ marginTop: "24px" }}>
                  <h4>📊 면접 평가 지표</h4>
                  <div style={{ 
                    display: "grid", 
                    gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                    gap: "16px",
                    marginTop: "12px"
                  }}>
                    {report.interviewMetrics.map((metric) => (
                      <div 
                        key={metric.key}
                        style={{
                          padding: "16px",
                          backgroundColor: metric.isPositive ? "#dcfce7" : "#fee2e2",
                          border: `2px solid ${metric.isPositive ? "#22c55e" : "#ef4444"}`,
                          borderRadius: "8px"
                        }}
                      >
                        <div style={{ 
                          display: "flex", 
                          justifyContent: "space-between", 
                          alignItems: "center",
                          marginBottom: "8px"
                        }}>
                          <div style={{ fontWeight: "bold", fontSize: "16px" }}>
                            {metric.label}
                          </div>
                          <div style={{ 
                            fontSize: "20px", 
                            fontWeight: "bold",
                            color: metric.isPositive ? "#166534" : "#991b1b"
                          }}>
                            {metric.percentage}%
                          </div>
                        </div>
                        <div style={{ 
                          width: "100%", 
                          height: "8px", 
                          backgroundColor: "#e5e7eb", 
                          borderRadius: "4px",
                          overflow: "hidden",
                          marginBottom: "8px"
                        }}>
                          <div style={{ 
                            width: `${metric.percentage}%`, 
                            height: "100%", 
                            backgroundColor: metric.isPositive ? "#22c55e" : "#ef4444",
                            transition: "width 0.3s ease"
                          }} />
                        </div>
                        <div style={{ 
                          fontSize: "11px", 
                          color: "#6b7280",
                          textAlign: "center"
                        }}>
                          {metric.isPositive ? "긍정 지표" : "주의 필요"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 원본 감정 통계 (접을 수 있도록) */}
              <details style={{ marginTop: "24px" }}>
                <summary style={{ 
                  cursor: "pointer", 
                  fontWeight: "bold",
                  padding: "12px",
                  backgroundColor: "#f3f4f6",
                  borderRadius: "8px",
                  marginBottom: "12px"
                }}>
                  📈 상세 감정 데이터 보기 (Top 10)
                </summary>
                <div style={{ 
                  display: "grid", 
                  gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
                  gap: "12px",
                  marginTop: "12px"
                }}>
                  {report.stats.slice(0, 10).map((stat, idx) => (
                    <div 
                      key={stat.name}
                      style={{
                        padding: "12px",
                        backgroundColor: "#f9fafb",
                        border: "1px solid #d1d5db",
                        borderRadius: "8px"
                      }}
                    >
                      <div style={{ fontSize: "12px", color: "#6b7280" }}>
                        {idx + 1}.
                      </div>
                      <div style={{ fontWeight: "bold", marginTop: "4px", fontSize: "14px" }}>
                        {stat.name}
                      </div>
                      <div style={{ fontSize: "12px", marginTop: "4px", color: "#6b7280" }}>
                        평균: {(stat.average * 100).toFixed(1)}%
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            </div>
          )}
          </div>
        </div>
      )}

      {/* 피드백 모달 */}
      <FeedbackModal
        isOpen={report && showFeedbackForm && report.interviewMetrics}
        onClose={() => setShowFeedbackForm(false)}
        interviewMetrics={report?.interviewMetrics}
        onSubmit={(result) => {
          console.log('✅ 피드백 제출 완료:', result);
          setShowFeedbackForm(false);
        }}
      />
    </div>
  );
}

export default App;
