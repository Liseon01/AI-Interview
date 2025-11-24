import React from "react";
import FeedbackForm from "./FeedbackForm";

const FeedbackModal = ({ 
  isOpen, 
  onClose, 
  interviewMetrics,
  onSubmit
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
        maxWidth: "800px",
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
            ⭐ 피드백 작성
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
          padding: 0
        }}>
          <FeedbackForm 
            interviewMetrics={interviewMetrics}
            onSubmit={(result) => {
              console.log('✅ 피드백 제출 완료:', result);
              if (onSubmit) onSubmit(result);
            }}
            onSkip={onClose}
          />
        </div>
      </div>
    </>
  );
};

export default FeedbackModal;











