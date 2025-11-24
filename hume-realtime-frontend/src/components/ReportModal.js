import React from "react";

const ReportModal = ({ 
  isOpen, 
  onClose, 
  emotionHistory, 
  interviewStartTime,
  isGeneratingReport,
  report,
  onGenerateReport,
  onDownloadReport,
  onShowFeedback
}) => {
  if (!isOpen) return null;

  return (
    <>
      {/* 오버레이 */}
      <div 
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "rgba(0, 0, 0, 0.5)",
          backdropFilter: "blur(4px)",
          zIndex: 9998,
          animation: "fadeIn 0.3s ease-out"
        }}
        onClick={onClose}
      />

      {/* 모달 */}
      <div style={{
        position: "fixed",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        width: "90%",
        maxWidth: "1000px",
        maxHeight: "90vh",
        backgroundColor: "white",
        borderRadius: "var(--radius-xl)",
        boxShadow: "var(--shadow-2xl)",
        zIndex: 9999,
        overflow: "hidden",
        animation: "scaleIn 0.3s ease-out",
        display: "flex",
        flexDirection: "column"
      }}>
        {/* 헤더 */}
        <div style={{
          padding: "var(--spacing-lg) var(--spacing-xl)",
          borderBottom: "2px solid var(--gray-200)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          backgroundColor: "var(--gray-50)"
        }}>
          <h2 style={{
            margin: 0,
            fontSize: "24px",
            fontWeight: "700",
            color: "var(--gray-900)",
            display: "flex",
            alignItems: "center",
            gap: "var(--spacing-sm)"
          }}>
            📊 면접 보고서
          </h2>
          <button
            onClick={onClose}
            style={{
              width: "40px",
              height: "40px",
              border: "none",
              backgroundColor: "transparent",
              fontSize: "24px",
              color: "var(--gray-600)",
              cursor: "pointer",
              borderRadius: "var(--radius-md)",
              transition: "all var(--transition-base)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
            onMouseEnter={(e) => {
              e.target.style.backgroundColor = "var(--gray-200)";
              e.target.style.color = "var(--gray-900)";
            }}
            onMouseLeave={(e) => {
              e.target.style.backgroundColor = "transparent";
              e.target.style.color = "var(--gray-600)";
            }}
          >
            ✕
          </button>
        </div>

        {/* 바디 (스크롤 가능) */}
        <div style={{
          flex: 1,
          overflowY: "auto",
          padding: "var(--spacing-xl)"
        }}>
          {/* 통계 배지 */}
          <div style={{ 
            marginBottom: "var(--spacing-lg)", 
            display: "flex", 
            gap: "var(--spacing-md)",
            flexWrap: "wrap"
          }}>
            <div className="badge badge-primary" style={{ fontSize: "14px", padding: "10px 16px" }}>
              📈 감정 데이터: <strong>{emotionHistory.length}개</strong>
            </div>
            <div className="badge badge-success" style={{ fontSize: "14px", padding: "10px 16px" }}>
              ⏱️ 면접 시간: <strong>{Math.round((Date.now() - interviewStartTime) / 1000)}초</strong>
            </div>
          </div>

          {/* 보고서 생성 버튼 */}
          {!report && (
            <button
              onClick={onGenerateReport}
              disabled={isGeneratingReport || emotionHistory.length === 0}
              className={`btn btn-block ${emotionHistory.length === 0 ? '' : 'btn-success'}`}
              style={{ fontSize: "18px", padding: "18px" }}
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
          )}

          {/* 보고서 내용 */}
          {report && (
            <div style={{ 
              padding: "var(--spacing-xl)",
              backgroundColor: "var(--success-50)",
              borderRadius: "var(--radius-lg)",
              border: "2px solid var(--success-500)",
              animation: "scaleIn 0.4s ease-out"
            }}>
              <div style={{ 
                display: "flex", 
                justifyContent: "space-between", 
                alignItems: "center",
                marginBottom: "var(--spacing-lg)",
                flexWrap: "wrap",
                gap: "var(--spacing-md)"
              }}>
                <h3 style={{ 
                  margin: 0, 
                  fontSize: "20px",
                  fontWeight: "700",
                  color: "var(--success-700)"
                }}>
                  ✅ 보고서 생성 완료
                </h3>
                <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                  <button
                    onClick={onDownloadReport}
                    className="btn btn-primary"
                    style={{ padding: "10px 20px" }}
                  >
                    💾 다운로드
                  </button>
                  {onShowFeedback && (
                    <button
                      onClick={onShowFeedback}
                      className="btn btn-success"
                      style={{ padding: "10px 20px" }}
                    >
                      ⭐ 피드백 작성
                    </button>
                  )}
                </div>
              </div>

              {/* 보고서 텍스트 */}
              <div style={{ 
                whiteSpace: "pre-wrap",
                lineHeight: "1.8",
                fontSize: "15px",
                color: "var(--gray-700)",
                backgroundColor: "white",
                padding: "var(--spacing-lg)",
                borderRadius: "var(--radius-md)",
                boxShadow: "var(--shadow-sm)",
                marginBottom: "var(--spacing-lg)"
              }}>
                {report.report}
              </div>

              {/* 면접 평가 지표 */}
              {report.interviewMetrics && (
                <div style={{ marginBottom: "var(--spacing-lg)" }}>
                  <h4 style={{ 
                    marginBottom: "var(--spacing-md)",
                    color: "var(--gray-900)",
                    fontSize: "18px"
                  }}>
                    📊 면접 평가 지표
                  </h4>
                  <div style={{ 
                    display: "grid", 
                    gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
                    gap: "var(--spacing-md)"
                  }}>
                    {report.interviewMetrics.map((metric) => (
                      <div 
                        key={metric.key}
                        style={{
                          padding: "var(--spacing-md)",
                          backgroundColor: metric.isPositive ? "var(--success-100)" : "var(--danger-100)",
                          border: `2px solid ${metric.isPositive ? "var(--success-500)" : "var(--danger-500)"}`,
                          borderRadius: "var(--radius-md)"
                        }}
                      >
                        <div style={{ 
                          display: "flex", 
                          justifyContent: "space-between", 
                          alignItems: "center",
                          marginBottom: "var(--spacing-sm)"
                        }}>
                          <div style={{ fontWeight: "700", fontSize: "16px", color: "var(--gray-900)" }}>
                            {metric.label}
                          </div>
                          <div style={{ 
                            fontSize: "20px", 
                            fontWeight: "800",
                            color: metric.isPositive ? "var(--success-700)" : "var(--danger-700)"
                          }}>
                            {metric.percentage}%
                          </div>
                        </div>
                        <div className="progress-bar-container" style={{ marginBottom: "var(--spacing-sm)" }}>
                          <div 
                            className="progress-bar"
                            style={{ 
                              width: `${metric.percentage}%`,
                              background: metric.isPositive 
                                ? "linear-gradient(90deg, var(--success-500), var(--success-600))"
                                : "linear-gradient(90deg, var(--danger-500), var(--danger-600))"
                            }} 
                          />
                        </div>
                        <div style={{ 
                          fontSize: "11px", 
                          color: "var(--gray-600)",
                          textAlign: "center",
                          fontWeight: "600"
                        }}>
                          {metric.isPositive ? "✅ 긍정 지표" : "⚠️ 주의 필요"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 상세 감정 데이터 (접을 수 있도록) */}
              <details>
                <summary style={{ 
                  cursor: "pointer", 
                  fontWeight: "700",
                  padding: "var(--spacing-md)",
                  backgroundColor: "white",
                  borderRadius: "var(--radius-md)",
                  border: "2px solid var(--gray-300)",
                  fontSize: "16px",
                  color: "var(--gray-900)",
                  transition: "all var(--transition-base)"
                }}>
                  📈 상세 감정 데이터 보기 (Top 10)
                </summary>
                <div style={{ 
                  display: "grid", 
                  gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
                  gap: "var(--spacing-md)",
                  marginTop: "var(--spacing-md)"
                }}>
                  {report.stats.slice(0, 10).map((stat, idx) => (
                    <div 
                      key={stat.name}
                      style={{
                        padding: "var(--spacing-md)",
                        backgroundColor: "white",
                        border: "2px solid var(--gray-200)",
                        borderRadius: "var(--radius-md)"
                      }}
                    >
                      <div style={{ 
                        fontSize: "12px", 
                        color: "var(--gray-500)",
                        fontWeight: "600",
                        marginBottom: "4px"
                      }}>
                        {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `${idx + 1}.`}
                      </div>
                      <div style={{ 
                        fontWeight: "700", 
                        marginBottom: "4px", 
                        fontSize: "14px",
                        color: "var(--gray-900)"
                      }}>
                        {stat.name}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--gray-600)" }}>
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
    </>
  );
};

export default ReportModal;

