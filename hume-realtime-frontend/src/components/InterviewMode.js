import React, { useState, useEffect } from 'react';

/**
 * 실제 면접 모드 - 질문을 순차적으로 표시
 */
const InterviewMode = ({ questions, onComplete, onCancel }) => {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [isAnswering, setIsAnswering] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);

  const currentQuestion = questions[currentQuestionIndex];
  const totalQuestions = questions.length;
  const progress = ((currentQuestionIndex + 1) / totalQuestions) * 100;

  // 타이머
  useEffect(() => {
    if (isAnswering) {
      const timer = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [isAnswering]);

  // 질문 시작
  const startAnswering = () => {
    setIsAnswering(true);
    setElapsedTime(0);
  };

  // 다음 질문
  const nextQuestion = () => {
    const answer = {
      questionIndex: currentQuestionIndex,
      question: currentQuestion.question,
      category: currentQuestion.category,
      timeSpent: elapsedTime
    };
    
    setAnswers([...answers, answer]);
    setIsAnswering(false);
    
    if (currentQuestionIndex < totalQuestions - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      // 모든 질문 완료
      onComplete && onComplete([...answers, answer]);
    }
  };

  // 질문 건너뛰기
  const skipQuestion = () => {
    const answer = {
      questionIndex: currentQuestionIndex,
      question: currentQuestion.question,
      category: currentQuestion.category,
      timeSpent: elapsedTime,
      skipped: true
    };
    
    setAnswers([...answers, answer]);
    setIsAnswering(false);
    
    if (currentQuestionIndex < totalQuestions - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      onComplete && onComplete([...answers, answer]);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.95)',
      zIndex: 1000,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      color: 'white'
    }}>
      {/* 헤더 */}
      <div style={{
        position: 'absolute',
        top: '20px',
        left: '20px',
        right: '20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div>
          <div style={{ fontSize: '14px', opacity: 0.8 }}>
            질문 {currentQuestionIndex + 1} / {totalQuestions}
          </div>
          <div style={{ fontSize: '12px', opacity: 0.6, marginTop: '4px' }}>
            [{currentQuestion.category}]
          </div>
        </div>
        <button
          onClick={onCancel}
          style={{
            padding: '8px 16px',
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
            border: '1px solid rgba(255, 255, 255, 0.3)',
            borderRadius: '8px',
            color: 'white',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          ❌ 면접 종료
        </button>
      </div>

      {/* 진행 바 */}
      <div style={{
        position: 'absolute',
        top: '80px',
        left: '20px',
        right: '20px',
        height: '4px',
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        borderRadius: '2px',
        overflow: 'hidden'
      }}>
        <div style={{
          width: `${progress}%`,
          height: '100%',
          backgroundColor: '#667eea',
          transition: 'width 0.3s ease'
        }} />
      </div>

      {/* 질문 카드 */}
      <div style={{
        maxWidth: '900px',
        width: '100%',
        marginTop: '40px'
      }}>
        {/* 메인 질문 */}
        <div style={{
          backgroundColor: 'white',
          color: '#1a1a1a',
          padding: '48px',
          borderRadius: '16px',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
          textAlign: 'center',
          marginBottom: '32px',
          animation: 'fadeInScale 0.5s ease-out'
        }}>
          <div style={{
            fontSize: '28px',
            fontWeight: '700',
            lineHeight: '1.5',
            marginBottom: '24px'
          }}>
            {currentQuestion.question}
          </div>
          
          {isAnswering && (
            <div style={{
              fontSize: '48px',
              fontWeight: '700',
              color: '#667eea',
              marginTop: '20px'
            }}>
              {formatTime(elapsedTime)}
            </div>
          )}
        </div>

        {/* 힌트 카드 */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '16px',
          marginBottom: '32px'
        }}>
          <div style={{
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
            padding: '20px',
            borderRadius: '12px',
            border: '1px solid rgba(255, 255, 255, 0.2)'
          }}>
            <div style={{ fontSize: '12px', opacity: 0.7, marginBottom: '8px' }}>
              💡 이 질문의 목적
            </div>
            <div style={{ fontSize: '14px', lineHeight: '1.6' }}>
              {currentQuestion.purpose}
            </div>
          </div>
          
          <div style={{
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
            padding: '20px',
            borderRadius: '12px',
            border: '1px solid rgba(255, 255, 255, 0.2)'
          }}>
            <div style={{ fontSize: '12px', opacity: 0.7, marginBottom: '8px' }}>
              ✅ 답변 팁
            </div>
            <div style={{ fontSize: '14px', lineHeight: '1.6' }}>
              {currentQuestion.tip}
            </div>
          </div>
        </div>

        {/* 컨트롤 버튼 */}
        <div style={{
          display: 'flex',
          gap: '16px',
          justifyContent: 'center'
        }}>
          {!isAnswering ? (
            <button
              onClick={startAnswering}
              style={{
                padding: '16px 48px',
                fontSize: '18px',
                fontWeight: '600',
                backgroundColor: '#667eea',
                color: 'white',
                border: 'none',
                borderRadius: '12px',
                cursor: 'pointer',
                boxShadow: '0 8px 20px rgba(102, 126, 234, 0.4)',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                e.target.style.transform = 'translateY(-2px)';
                e.target.style.boxShadow = '0 12px 28px rgba(102, 126, 234, 0.5)';
              }}
              onMouseLeave={(e) => {
                e.target.style.transform = 'translateY(0)';
                e.target.style.boxShadow = '0 8px 20px rgba(102, 126, 234, 0.4)';
              }}
            >
              🎤 답변 시작
            </button>
          ) : (
            <>
              <button
                onClick={nextQuestion}
                style={{
                  padding: '16px 48px',
                  fontSize: '18px',
                  fontWeight: '600',
                  backgroundColor: '#10b981',
                  color: 'white',
                  border: 'none',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  boxShadow: '0 8px 20px rgba(16, 185, 129, 0.4)',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  e.target.style.transform = 'translateY(-2px)';
                  e.target.style.boxShadow = '0 12px 28px rgba(16, 185, 129, 0.5)';
                }}
                onMouseLeave={(e) => {
                  e.target.style.transform = 'translateY(0)';
                  e.target.style.boxShadow = '0 8px 20px rgba(16, 185, 129, 0.4)';
                }}
              >
                {currentQuestionIndex === totalQuestions - 1 ? '✅ 면접 완료' : '➡️ 다음 질문'}
              </button>
              
              <button
                onClick={skipQuestion}
                style={{
                  padding: '16px 32px',
                  fontSize: '16px',
                  fontWeight: '600',
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  color: 'white',
                  border: '1px solid rgba(255, 255, 255, 0.3)',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                ⏭️ 건너뛰기
              </button>
            </>
          )}
        </div>
      </div>

      {/* CSS 애니메이션 */}
      <style>{`
        @keyframes fadeInScale {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  );
};

export default InterviewMode;





