import React, { useState } from 'react';

/**
 * 간단한 질문 네비게이터 - 면접 차트 위에 표시
 */
const QuestionNavigator = ({ questions, onStartInterview, onClose }) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  if (!questions || questions.length === 0) return null;

  const currentQuestion = questions[currentIndex];
  const totalQuestions = questions.length;

  const goNext = () => {
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const goPrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  return (
    <div style={{
      margin: '20px auto',
      maxWidth: '1000px',
      backgroundColor: 'white',
      border: '2px solid #667eea',
      borderRadius: '12px',
      padding: '16px 20px',
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
      animation: 'slideDown 0.3s ease-out'
    }}>
      {/* 헤더 */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '12px',
        paddingBottom: '12px',
        borderBottom: '1px solid #e5e7eb'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{
            fontSize: '13px',
            fontWeight: '600',
            color: '#667eea',
            backgroundColor: '#eff6ff',
            padding: '4px 12px',
            borderRadius: '6px'
          }}>
            질문 {currentIndex + 1}/{totalQuestions}
          </span>
          <span style={{
            fontSize: '12px',
            padding: '3px 8px',
            backgroundColor: '#f3f4f6',
            color: '#6b7280',
            borderRadius: '4px'
          }}>
            {currentQuestion.category}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={() => onStartInterview && onStartInterview(questions)}
            style={{
              padding: '6px 14px',
              fontSize: '13px',
              fontWeight: '600',
              backgroundColor: '#10b981',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => e.target.style.backgroundColor = '#059669'}
            onMouseLeave={(e) => e.target.style.backgroundColor = '#10b981'}
          >
            🎤 실전 면접
          </button>
          <button
            onClick={onClose}
            style={{
              padding: '6px 10px',
              fontSize: '14px',
              backgroundColor: '#f3f4f6',
              color: '#6b7280',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => {
              e.target.style.backgroundColor = '#e5e7eb';
              e.target.style.color = '#374151';
            }}
            onMouseLeave={(e) => {
              e.target.style.backgroundColor = '#f3f4f6';
              e.target.style.color = '#6b7280';
            }}
          >
            ✕
          </button>
        </div>
      </div>

      {/* 질문 */}
      <div style={{
        fontSize: '16px',
        fontWeight: '600',
        color: '#1f2937',
        lineHeight: '1.6',
        marginBottom: '12px',
        minHeight: '48px',
        display: 'flex',
        alignItems: 'center'
      }}>
        {currentQuestion.question}
      </div>

      {/* 힌트 (축약) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '8px',
        marginBottom: '12px'
      }}>
        <div style={{
          padding: '8px 10px',
          backgroundColor: '#f9fafb',
          borderRadius: '6px',
          fontSize: '12px'
        }}>
          <span style={{ fontWeight: '600', color: '#6b7280' }}>💡 </span>
          <span style={{ color: '#374151' }}>{currentQuestion.purpose}</span>
        </div>
        <div style={{
          padding: '8px 10px',
          backgroundColor: '#ecfdf5',
          borderRadius: '6px',
          fontSize: '12px'
        }}>
          <span style={{ fontWeight: '600', color: '#065f46' }}>✅ </span>
          <span style={{ color: '#065f46' }}>{currentQuestion.tip}</span>
        </div>
      </div>

      {/* 네비게이션 */}
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '12px'
      }}>
        <button
          onClick={goPrev}
          disabled={currentIndex === 0}
          style={{
            padding: '8px 16px',
            fontSize: '13px',
            fontWeight: '600',
            backgroundColor: currentIndex === 0 ? '#f3f4f6' : '#667eea',
            color: currentIndex === 0 ? '#9ca3af' : 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: currentIndex === 0 ? 'not-allowed' : 'pointer',
            transition: 'all 0.2s'
          }}
          onMouseEnter={(e) => {
            if (currentIndex !== 0) e.target.style.backgroundColor = '#5568d3';
          }}
          onMouseLeave={(e) => {
            if (currentIndex !== 0) e.target.style.backgroundColor = '#667eea';
          }}
        >
          ← 이전
        </button>

        <div style={{
          display: 'flex',
          gap: '6px',
          alignItems: 'center'
        }}>
          {questions.map((_, idx) => (
            <div
              key={idx}
              onClick={() => setCurrentIndex(idx)}
              style={{
                width: idx === currentIndex ? '24px' : '8px',
                height: '8px',
                borderRadius: '4px',
                backgroundColor: idx === currentIndex ? '#667eea' : '#e5e7eb',
                cursor: 'pointer',
                transition: 'all 0.3s'
              }}
            />
          ))}
        </div>

        <button
          onClick={goNext}
          disabled={currentIndex === totalQuestions - 1}
          style={{
            padding: '8px 16px',
            fontSize: '13px',
            fontWeight: '600',
            backgroundColor: currentIndex === totalQuestions - 1 ? '#f3f4f6' : '#667eea',
            color: currentIndex === totalQuestions - 1 ? '#9ca3af' : 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: currentIndex === totalQuestions - 1 ? 'not-allowed' : 'pointer',
            transition: 'all 0.2s'
          }}
          onMouseEnter={(e) => {
            if (currentIndex !== totalQuestions - 1) e.target.style.backgroundColor = '#5568d3';
          }}
          onMouseLeave={(e) => {
            if (currentIndex !== totalQuestions - 1) e.target.style.backgroundColor = '#667eea';
          }}
        >
          다음 →
        </button>
      </div>

      <style>{`
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
};

export default QuestionNavigator;





