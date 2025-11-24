import React from "react";
import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

const EmotionGauge = ({ emotionData }) => {
  if (!emotionData) {
    return (
      <div className="card" style={{ 
        margin: "30px auto", 
        maxWidth: "1600px",
        animation: "fadeInUp 0.6s ease-out"
      }}>
        <div className="card-header">
          <h3 className="card-title">📈 감정 분석 차트</h3>
        </div>
        <div className="card-body" style={{ textAlign: "center", padding: "60px 20px" }}>
          <div style={{ fontSize: "48px", marginBottom: "16px" }}>📊</div>
          <p style={{ 
            color: "var(--gray-500)", 
            fontSize: "16px",
            margin: 0 
          }}>
            면접이 시작되면 실시간 감정 분석 차트가 표시됩니다
          </p>
        </div>
      </div>
    );
  }

  // 🔥 재가공된 면접 지표 우선 사용
  let displayData = [];
  
  if (emotionData.interviewMetrics && emotionData.interviewMetrics.length > 0) {
    // 재가공된 면접 지표를 사용
    displayData = emotionData.interviewMetrics.map(metric => {
      const percentage = parseFloat(metric.percentage);
      return {
        name: metric.label,
        score: Math.round(percentage),
        fill: metric.isPositive 
          ? (percentage > 60 ? "#22c55e" : percentage > 40 ? "#f59e0b" : "#ef4444")
          : (percentage > 50 ? "#ef4444" : percentage > 30 ? "#f59e0b" : "#22c55e"),
        isPositive: metric.isPositive
      };
    });
  } else {
    // 폴백: 원본 Hume 감정 사용
    let emotions = [];
    
    if (emotionData.face?.predictions?.[0]?.emotions) {
      emotions = emotionData.face.predictions[0].emotions;
    } else if (emotionData.prosody?.predictions?.[0]?.emotions) {
      emotions = emotionData.prosody.predictions[0].emotions;
    }

    displayData = emotions
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map(emotion => ({
        name: emotion.name,
        score: Math.round(emotion.score * 100),
        fill: emotion.score > 0.5 
          ? "#ef4444" 
          : emotion.score > 0.3 
          ? "#f59e0b" 
          : "#22c55e"
      }));
  }

  const topEmotions = displayData;

  // 커스텀 툴팁
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div style={{
          backgroundColor: "white",
          padding: "12px 16px",
          border: `2px solid ${data.fill}`,
          borderRadius: "var(--radius-md)",
          boxShadow: "var(--shadow-lg)"
        }}>
          <p style={{ 
            margin: 0, 
            fontWeight: "700", 
            color: "var(--gray-900)",
            marginBottom: "4px"
          }}>
            {data.name}
          </p>
          <p style={{ 
            margin: 0, 
            fontWeight: "600", 
            color: data.fill,
            fontSize: "18px"
          }}>
            {data.score}%
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="card" style={{ 
      margin: "30px auto", 
      maxWidth: "1600px",
      animation: "fadeInUp 0.6s ease-out"
    }}>
      <div className="card-header">
        <div style={{ 
          display: "flex", 
          justifyContent: "space-between", 
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px"
        }}>
          <h3 className="card-title">
            {emotionData.interviewMetrics && emotionData.interviewMetrics.length > 0 
              ? "📊 면접 평가 지표 차트 (AI 재가공)" 
              : "📈 감정 분석 차트 (실시간)"}
          </h3>
          
          {/* 분석 소스 배지 */}
          <div style={{ display: "flex", gap: "8px" }}>
            {emotionData.interviewMetrics && emotionData.interviewMetrics.length > 0 && (
              <div className="badge badge-warning">
                🤖 AI 재가공됨
              </div>
            )}
            {emotionData.face?.predictions && (
              <div className="badge badge-success">
                📹 얼굴
              </div>
            )}
            {emotionData.prosody?.predictions && (
              <div className="badge badge-primary">
                🎤 음성
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card-body">
        {topEmotions.length > 0 ? (
          <>
            {/* 차트 */}
            <ResponsiveContainer width="100%" height={450}>
              <BarChart
                data={topEmotions}
                margin={{ top: 20, right: 30, left: 20, bottom: 100 }}
              >
                <defs>
                  <linearGradient id="colorGreen" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22c55e" stopOpacity={1}/>
                    <stop offset="100%" stopColor="#16a34a" stopOpacity={1}/>
                  </linearGradient>
                  <linearGradient id="colorYellow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity={1}/>
                    <stop offset="100%" stopColor="#d97706" stopOpacity={1}/>
                  </linearGradient>
                  <linearGradient id="colorRed" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ef4444" stopOpacity={1}/>
                    <stop offset="100%" stopColor="#dc2626" stopOpacity={1}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis 
                  dataKey="name" 
                  angle={-45} 
                  textAnchor="end" 
                  height={100}
                  style={{ 
                    fontSize: "13px",
                    fontWeight: "600",
                    fill: "var(--gray-700)"
                  }}
                  tick={{ fill: "var(--gray-700)" }}
                />
                <YAxis 
                  label={{ 
                    value: emotionData.interviewMetrics && emotionData.interviewMetrics.length > 0 
                      ? '면접 지표 점수 (%)' 
                      : '감정 점수 (%)', 
                    angle: -90, 
                    position: 'insideLeft',
                    style: { 
                      fontSize: "14px",
                      fontWeight: "600",
                      fill: "var(--gray-700)"
                    }
                  }}
                  domain={[0, 100]}
                  style={{ 
                    fontSize: "13px",
                    fontWeight: "600",
                    fill: "var(--gray-700)"
                  }}
                  tick={{ fill: "var(--gray-700)" }}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(59, 130, 246, 0.1)" }} />
                <Legend 
                  wrapperStyle={{
                    paddingTop: "20px",
                    fontSize: "14px",
                    fontWeight: "600"
                  }}
                />
                <Bar 
                  dataKey="score" 
                  name={emotionData.interviewMetrics && emotionData.interviewMetrics.length > 0 ? "면접 지표 점수" : "감정 점수"}
                  radius={[8, 8, 0, 0]}
                >
                  {topEmotions.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={
                        entry.score > 50 
                          ? "url(#colorRed)" 
                          : entry.score > 30 
                          ? "url(#colorYellow)" 
                          : "url(#colorGreen)"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>

            {/* 상위 3개 감정 하이라이트 */}
            <div style={{ 
              marginTop: "var(--spacing-xl)", 
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
              gap: "var(--spacing-md)"
            }}>
              {topEmotions.slice(0, 3).map((emotion, idx) => (
                <div 
                  key={emotion.name}
                  className="card"
                  style={{
                    backgroundColor: idx === 0 
                      ? "var(--warning-50)" 
                      : "var(--gray-50)",
                    border: idx === 0 
                      ? "3px solid var(--warning-500)" 
                      : "2px solid var(--gray-300)",
                    boxShadow: idx === 0 ? "var(--shadow-lg)" : "var(--shadow-sm)",
                    transition: "all var(--transition-base)",
                    cursor: "default"
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-4px)";
                    e.currentTarget.style.boxShadow = "var(--shadow-xl)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow = idx === 0 ? "var(--shadow-lg)" : "var(--shadow-sm)";
                  }}
                >
                  <div className="card-body" style={{ textAlign: "center" }}>
                    <div style={{ 
                      fontSize: "32px", 
                      marginBottom: "var(--spacing-sm)"
                    }}>
                      {idx === 0 ? "🥇" : idx === 1 ? "🥈" : "🥉"}
                    </div>
                    <div style={{ 
                      fontSize: "12px", 
                      color: "var(--gray-500)",
                      fontWeight: "600",
                      marginBottom: "var(--spacing-xs)",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px"
                    }}>
                      Top {idx + 1}
                    </div>
                    <div style={{ 
                      fontSize: "18px",
                      fontWeight: "700",
                      color: "var(--gray-900)",
                      marginBottom: "var(--spacing-sm)"
                    }}>
                      {emotion.name}
                    </div>
                    <div style={{ 
                      fontSize: "32px", 
                      fontWeight: "800",
                      color: emotion.fill,
                      marginBottom: "var(--spacing-xs)"
                    }}>
                      {emotion.score}%
                    </div>
                    <div style={{
                      width: "100%",
                      height: "8px",
                      backgroundColor: "var(--gray-200)",
                      borderRadius: "999px",
                      overflow: "hidden",
                      marginTop: "var(--spacing-sm)"
                    }}>
                      <div style={{
                        width: `${emotion.score}%`,
                        height: "100%",
                        backgroundColor: emotion.fill,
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
                          background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)",
                          animation: "shimmer 2s infinite"
                        }} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* 해석 가이드 */}
            <div style={{
              marginTop: "var(--spacing-xl)",
              padding: "var(--spacing-lg)",
              backgroundColor: "var(--primary-50)",
              border: "2px solid var(--primary-200)",
              borderRadius: "var(--radius-lg)"
            }}>
              <h4 style={{
                margin: "0 0 var(--spacing-md) 0",
                fontSize: "16px",
                fontWeight: "700",
                color: "var(--primary-900)"
              }}>
                {emotionData.interviewMetrics && emotionData.interviewMetrics.length > 0 
                  ? "💡 면접 지표 해석 가이드" 
                  : "💡 감정 점수 해석 가이드"}
              </h4>
              {emotionData.interviewMetrics && emotionData.interviewMetrics.length > 0 ? (
                <div style={{ fontSize: "14px", color: "var(--gray-700)", lineHeight: "1.8" }}>
                  <div style={{ marginBottom: "12px" }}>
                    <strong>✅ 긍정 지표</strong> (자신감, 집중도, 열정, 안정감): 높을수록 좋음
                  </div>
                  <div>
                    <strong>⚠️ 주의 지표</strong> (긴장도, 부정적 태도): 낮을수록 좋음
                  </div>
                  <div style={{ marginTop: "16px", padding: "12px", backgroundColor: "white", borderRadius: "8px", border: "1px solid var(--primary-300)" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div style={{ width: "16px", height: "16px", backgroundColor: "#22c55e", borderRadius: "4px" }}></div>
                        <span>60% 이상: <strong>우수</strong></span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div style={{ width: "16px", height: "16px", backgroundColor: "#f59e0b", borderRadius: "4px" }}></div>
                        <span>40-60%: <strong>보통</strong></span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div style={{ width: "16px", height: "16px", backgroundColor: "#ef4444", borderRadius: "4px" }}></div>
                        <span>40% 미만: <strong>개선 필요</strong></span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: "var(--spacing-md)"
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <div style={{
                      width: "16px",
                      height: "16px",
                      backgroundColor: "#22c55e",
                      borderRadius: "4px"
                    }}></div>
                    <span style={{ fontSize: "14px", color: "var(--gray-700)" }}>
                      0-30%: <strong>긍정적</strong>
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <div style={{
                      width: "16px",
                      height: "16px",
                      backgroundColor: "#f59e0b",
                      borderRadius: "4px"
                    }}></div>
                    <span style={{ fontSize: "14px", color: "var(--gray-700)" }}>
                      31-50%: <strong>주의 필요</strong>
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <div style={{
                      width: "16px",
                      height: "16px",
                      backgroundColor: "#ef4444",
                      borderRadius: "4px"
                    }}></div>
                    <span style={{ fontSize: "14px", color: "var(--gray-700)" }}>
                      51-100%: <strong>개선 권장</strong>
                    </span>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <div style={{ 
            textAlign: "center", 
            padding: "60px 20px",
            color: "var(--gray-500)"
          }}>
            <div style={{ fontSize: "48px", marginBottom: "16px" }}>🔍</div>
            <p style={{ fontSize: "16px", margin: 0 }}>
              감정 데이터를 분석할 수 없습니다.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default EmotionGauge;
