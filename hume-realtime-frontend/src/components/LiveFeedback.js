import React, { useState, useEffect } from "react";

const LiveFeedback = ({ emotionData }) => {
  const [feedback, setFeedback] = useState({
    status: "waiting",
    message: "면접을 시작하면 실시간 피드백이 표시됩니다",
    icon: "⏳",
    color: "var(--gray-500)",
    bgColor: "var(--gray-50)"
  });
  const [topEmotions, setTopEmotions] = useState([]);
  const [interviewMetrics, setInterviewMetrics] = useState([]);

  useEffect(() => {
    if (!emotionData) {
      setFeedback({
        status: "waiting",
        message: "면접을 시작하면 실시간 피드백이 표시됩니다",
        icon: "⏳",
        color: "var(--gray-500)",
        bgColor: "var(--gray-50)"
      });
      return;
    }

    // 🔥 백엔드에서 재가공된 면접 지표 사용
    if (emotionData.interviewMetrics && emotionData.interviewMetrics.length > 0) {
      setInterviewMetrics(emotionData.interviewMetrics);
      
      // 면접 지표 기반 피드백 생성
      const metrics = {};
      emotionData.interviewMetrics.forEach(m => {
        metrics[m.key] = parseFloat(m.percentage) / 100;
      });

      const confidence = metrics.confidence || 0;
      const nervousness = metrics.nervousness || 0;
      const engagement = metrics.engagement || 0;
      const composure = metrics.composure || 0;
      const negativity = metrics.negativity || 0;
      const enthusiasm = metrics.enthusiasm || 0;

      // 피드백 결정 로직 (재가공된 면접 지표 기반)
      if (nervousness > 0.6) {
        setFeedback({
          status: "alert",
          message: "긴장도가 매우 높습니다. 심호흡을 하고 천천히 말해보세요. 어깨에 힘을 빼세요.",
          icon: "⚠️",
          color: "var(--danger-600)",
          bgColor: "var(--danger-50)",
          detail: `긴장도: ${Math.round(nervousness * 100)}%`
        });
      } else if (nervousness > 0.45) {
        setFeedback({
          status: "warning",
          message: "긴장이 조금 높습니다. 편안하게 호흡하며 자신감을 가져보세요.",
          icon: "😰",
          color: "var(--warning-600)",
          bgColor: "var(--warning-50)",
          detail: `긴장도: ${Math.round(nervousness * 100)}%`
        });
      } else if (negativity > 0.5) {
        setFeedback({
          status: "warning",
          message: "당황하지 마세요. 질문을 다시 정리하고 차근차근 답변해보세요.",
          icon: "🤔",
          color: "var(--warning-600)",
          bgColor: "var(--warning-50)",
          detail: `부정적 태도: ${Math.round(negativity * 100)}%`
        });
      } else if (engagement < 0.25) {
        setFeedback({
          status: "warning",
          message: "집중력이 떨어지고 있습니다. 자세를 바로잡고 면접관과 눈을 맞춰보세요.",
          icon: "😑",
          color: "var(--warning-600)",
          bgColor: "var(--warning-50)",
          detail: `집중도: ${Math.round(engagement * 100)}%`
        });
      } else if (confidence > 0.5 && engagement > 0.45 && nervousness < 0.35) {
        setFeedback({
          status: "excellent",
          message: "훌륭합니다! 자신감 있고 안정적인 태도를 유지하고 있습니다. 이대로 계속하세요!",
          icon: "✅",
          color: "var(--success-600)",
          bgColor: "var(--success-50)",
          detail: `자신감: ${Math.round(confidence * 100)}% | 집중도: ${Math.round(engagement * 100)}%`
        });
      } else if (nervousness < 0.3 && composure > 0.4) {
        setFeedback({
          status: "good",
          message: "좋습니다! 편안한 상태를 유지하고 있습니다. 계속 이 상태를 유지하세요.",
          icon: "👍",
          color: "var(--success-600)",
          bgColor: "var(--success-50)",
          detail: `안정감: ${Math.round(composure * 100)}%`
        });
      } else if (engagement > 0.4 || enthusiasm > 0.4) {
        setFeedback({
          status: "good",
          message: "집중력과 열정이 좋습니다. 현재처럼 진지하게 임하세요.",
          icon: "🎯",
          color: "var(--success-600)",
          bgColor: "var(--success-50)",
          detail: `집중도: ${Math.round(engagement * 100)}% | 열정: ${Math.round(enthusiasm * 100)}%`
        });
      } else {
        setFeedback({
          status: "neutral",
          message: "안정적인 상태입니다. 자신감을 가지고 답변하세요.",
          icon: "😊",
          color: "var(--primary-600)",
          bgColor: "var(--primary-50)",
          detail: "현재 상태 양호"
        });
      }
    } else {
      // 재가공 데이터가 없으면 원본 감정으로 폴백
      let emotions = [];
      
      if (emotionData.face?.predictions?.[0]?.emotions) {
        emotions = emotionData.face.predictions[0].emotions;
      } else if (emotionData.prosody?.predictions?.[0]?.emotions) {
        emotions = emotionData.prosody.predictions[0].emotions;
      }

      if (emotions.length === 0) {
        setFeedback({
          status: "analyzing",
          message: "감정을 분석하는 중입니다...",
          icon: "🔍",
          color: "var(--primary-500)",
          bgColor: "var(--primary-50)"
        });
        return;
      }
    }

    // Top 5 원본 감정도 표시 (참고용)
    let emotions = [];
    if (emotionData.face?.predictions?.[0]?.emotions) {
      emotions = emotionData.face.predictions[0].emotions;
    } else if (emotionData.prosody?.predictions?.[0]?.emotions) {
      emotions = emotionData.prosody.predictions[0].emotions;
    }

    if (emotions.length > 0) {
      const top5 = emotions
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map(e => ({
          name: e.name,
          score: e.score
        }));
      setTopEmotions(top5);
    }

  }, [emotionData]);

  return (
    <div className="card" style={{ height: "100%" }}>
      <div className="card-header">
        <h3 className="card-title">💬 실시간 피드백</h3>
      </div>
      
      <div className="card-body" style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--spacing-md)",
        height: "calc(100% - 80px)"
      }}>
        {/* 메인 피드백 카드 */}
        <div style={{
          flex: 1,
          padding: "var(--spacing-xl)",
          backgroundColor: feedback.bgColor,
          borderRadius: "var(--radius-lg)",
          border: `3px solid ${feedback.color}`,
          boxShadow: feedback.status === "alert" ? `0 0 30px ${feedback.color}40` : "var(--shadow-md)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          textAlign: "center",
          transition: "all 0.4s ease",
          animation: feedback.status === "alert" 
            ? "pulse 1.5s ease-in-out infinite" 
            : feedback.status === "excellent" 
            ? "bounce 2s ease-in-out infinite" 
            : "fadeIn 0.3s ease-in"
        }}>
          <div style={{
            fontSize: "80px",
            marginBottom: "var(--spacing-lg)",
            animation: feedback.status === "alert" ? "bounce 1s infinite" : "none",
            filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.1))"
          }}>
            {feedback.icon}
          </div>
          
          <div style={{
            fontSize: "20px",
            fontWeight: "700",
            color: feedback.color,
            lineHeight: "1.6",
            marginBottom: "var(--spacing-md)",
            maxWidth: "500px"
          }}>
            {feedback.message}
          </div>

          {feedback.detail && (
            <div className="badge" style={{
              backgroundColor: "white",
              color: feedback.color,
              border: `2px solid ${feedback.color}`,
              padding: "10px 20px",
              fontSize: "14px",
              fontWeight: "600",
              boxShadow: "var(--shadow-sm)"
            }}>
              {feedback.detail}
            </div>
          )}
        </div>

        {/* 🔥 재가공된 면접 지표 */}
        {interviewMetrics.length > 0 && (
          <div style={{
            padding: "var(--spacing-lg)",
            backgroundColor: "var(--gray-50)",
            borderRadius: "var(--radius-lg)",
            border: "2px solid var(--primary-200)",
            boxShadow: "var(--shadow-sm)"
          }}>
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "var(--spacing-md)"
            }}>
              <h4 style={{
                margin: 0,
                fontSize: "15px",
                color: "var(--gray-700)",
                fontWeight: "700"
              }}>
                📊 면접 평가 지표 (AI 재가공)
              </h4>
              {/* 분석 소스 표시 */}
              <div style={{ display: "flex", gap: "6px" }}>
                {emotionData?.face?.predictions && (
                  <span className="badge badge-success" style={{ fontSize: "10px", padding: "4px 8px" }}>
                    📹 얼굴
                  </span>
                )}
                {emotionData?.prosody?.predictions && (
                  <span className="badge badge-primary" style={{ fontSize: "10px", padding: "4px 8px" }}>
                    🎤 음성
                  </span>
                )}
              </div>
            </div>
            
            <div style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px"
            }}>
              {interviewMetrics.map((metric) => {
                const percentage = parseFloat(metric.percentage);
                const barColor = metric.isPositive 
                  ? (percentage > 60 ? "var(--success-500)" : percentage > 40 ? "var(--warning-500)" : "var(--danger-500)")
                  : (percentage > 50 ? "var(--danger-500)" : percentage > 30 ? "var(--warning-500)" : "var(--success-500)");
                
                return (
                  <div key={metric.key} style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px"
                  }}>
                    <div style={{
                      fontSize: "13px",
                      minWidth: "70px",
                      fontWeight: "700",
                      color: "var(--gray-700)",
                      textAlign: "left"
                    }}>
                      {metric.label}
                    </div>
                    
                    <div style={{ flex: 1 }}>
                      <div style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: "4px"
                      }}>
                        <span style={{
                          fontSize: "11px",
                          color: metric.isPositive ? "var(--success-700)" : "var(--danger-700)"
                        }}>
                          {metric.isPositive ? "긍정 지표" : "주의 필요"}
                        </span>
                        <span style={{
                          fontSize: "13px",
                          fontWeight: "700",
                          color: barColor
                        }}>
                          {metric.percentage}%
                        </span>
                      </div>
                      
                      <div style={{
                        height: "8px",
                        backgroundColor: "var(--gray-200)",
                        borderRadius: "999px",
                        overflow: "hidden"
                      }}>
                        <div style={{
                          width: `${percentage}%`,
                          height: "100%",
                          background: `linear-gradient(90deg, ${barColor}, ${barColor}dd)`,
                          borderRadius: "999px",
                          transition: "width 0.5s ease",
                          position: "relative",
                          overflow: "hidden"
                        }}>
                          <div style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)",
                            animation: "shimmer 2s infinite"
                          }} />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 현재 감정 Top 5 (접을 수 있도록 변경) */}
        {topEmotions.length > 0 && (
          <details style={{
            padding: "var(--spacing-lg)",
            backgroundColor: "var(--gray-50)",
            borderRadius: "var(--radius-lg)",
            border: "2px solid var(--gray-200)",
            boxShadow: "var(--shadow-sm)"
          }}>
            <summary style={{
              cursor: "pointer",
              fontWeight: "700",
              fontSize: "14px",
              color: "var(--gray-700)",
              marginBottom: "12px",
              listStyle: "none"
            }}>
              📈 원본 감정 데이터 보기 (Top 5)
            </summary>
            
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "var(--spacing-md)",
              marginTop: "12px"
            }}>
              <h4 style={{
                margin: 0,
                fontSize: "13px",
                color: "var(--gray-600)",
                fontWeight: "600"
              }}>
                Hume AI 원본 감정
              </h4>
            </div>
            
            <div style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px"
            }}>
              {topEmotions.map((emotion, idx) => {
                const percentage = Math.round(emotion.score * 100);
                const barColor = percentage > 50 
                  ? "var(--danger-500)" 
                  : percentage > 30 
                  ? "var(--warning-500)" 
                  : "var(--success-500)";
                
                return (
                  <div key={emotion.name} style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px"
                  }}>
                    <div style={{
                      fontSize: "13px",
                      minWidth: "24px",
                      fontWeight: "700",
                      color: idx === 0 ? "var(--warning-600)" : "var(--gray-600)",
                      textAlign: "center"
                    }}>
                      {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}`}
                    </div>
                    
                    <div style={{ flex: 1 }}>
                      <div style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: "4px"
                      }}>
                        <span style={{
                          fontSize: "13px",
                          fontWeight: "600",
                          color: "var(--gray-700)"
                        }}>
                          {emotion.name}
                        </span>
                        <span style={{
                          fontSize: "13px",
                          fontWeight: "700",
                          color: barColor
                        }}>
                          {percentage}%
                        </span>
                      </div>
                      
                      <div style={{
                        height: "6px",
                        backgroundColor: "var(--gray-200)",
                        borderRadius: "999px",
                        overflow: "hidden"
                      }}>
                        <div style={{
                          width: `${percentage}%`,
                          height: "100%",
                          background: `linear-gradient(90deg, ${barColor}, ${barColor}dd)`,
                          borderRadius: "999px",
                          transition: "width 0.5s ease",
                          position: "relative",
                          overflow: "hidden"
                        }}>
                          <div style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)",
                            animation: "shimmer 2s infinite"
                          }} />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </details>
        )}
      </div>
    </div>
  );
};

export default LiveFeedback;
