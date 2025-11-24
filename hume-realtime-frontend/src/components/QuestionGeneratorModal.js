import React, { useState } from 'react';

/**
 * 면접 질문 생성 모달 (팝업)
 */
const QuestionGeneratorModal = ({ isOpen, onClose, onGenerated }) => {
  const [companyName, setCompanyName] = useState('');
  const [position, setPosition] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  const generateQuestions = async () => {
    if (!companyName.trim() || !position.trim()) {
      alert('⚠️ 회사명과 직무를 입력해주세요!');
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      console.log('[질문 생성] 요청 시작:', { companyName, position, additionalInfo });

      const response = await fetch('http://localhost:8000/api/generate-questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          companyName: companyName.trim(),
          position: position.trim(),
          additionalInfo: additionalInfo.trim(),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '질문 생성 실패');
      }

      const data = await response.json();
      console.log('[질문 생성] 성공:', data);
      
      // 부모 컴포넌트에 결과 전달
      onGenerated(data);
      
      // 모달 닫기
      onClose();
      
      // 폼 초기화
      setCompanyName('');
      setPosition('');
      setAdditionalInfo('');

    } catch (err) {
      console.error('[질문 생성] 오류:', err);
      setError(err.message);
      alert(`질문 생성 실패: ${err.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleClose = () => {
    if (!isGenerating) {
      onClose();
    }
  };

  return (
    <div 
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '20px',
        animation: 'fadeIn 0.3s ease-out'
      }}
      onClick={handleClose}
    >
      <div 
        style={{
          backgroundColor: 'white',
          borderRadius: '16px',
          maxWidth: '600px',
          width: '100%',
          maxHeight: '90vh',
          overflow: 'auto',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
          animation: 'slideUp 0.3s ease-out'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div style={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
          padding: '24px',
          borderRadius: '16px 16px 0 0',
          position: 'relative'
        }}>
          <h2 style={{ margin: 0, fontSize: '24px', fontWeight: '700' }}>
            💡 AI 면접 질문 생성
          </h2>
          <p style={{ margin: '8px 0 0 0', fontSize: '14px', opacity: 0.9 }}>
            회사와 직무 정보로 맞춤형 면접 질문을 만듭니다
          </p>
          
          {!isGenerating && (
            <button
              onClick={handleClose}
              style={{
                position: 'absolute',
                top: '20px',
                right: '20px',
                background: 'rgba(255, 255, 255, 0.2)',
                border: 'none',
                color: 'white',
                fontSize: '24px',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => e.target.style.background = 'rgba(255, 255, 255, 0.3)'}
              onMouseLeave={(e) => e.target.style.background = 'rgba(255, 255, 255, 0.2)'}
            >
              ×
            </button>
          )}
        </div>

        {/* 폼 */}
        <div style={{ padding: '32px' }}>
          <div style={{ marginBottom: '24px' }}>
            <label style={{
              display: 'block',
              fontSize: '14px',
              fontWeight: '600',
              color: '#374151',
              marginBottom: '8px'
            }}>
              🏢 회사명 <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="예: 삼성전자, 카카오, 네이버"
              disabled={isGenerating}
              style={{
                width: '100%',
                padding: '12px 16px',
                fontSize: '15px',
                border: '2px solid #d1d5db',
                borderRadius: '8px',
                transition: 'all 0.2s',
                outline: 'none'
              }}
              onFocus={(e) => e.target.style.borderColor = '#667eea'}
              onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
            />
          </div>

          <div style={{ marginBottom: '24px' }}>
            <label style={{
              display: 'block',
              fontSize: '14px',
              fontWeight: '600',
              color: '#374151',
              marginBottom: '8px'
            }}>
              💼 직무/포지션 <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <input
              type="text"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              placeholder="예: 소프트웨어 엔지니어, 백엔드 개발자"
              disabled={isGenerating}
              style={{
                width: '100%',
                padding: '12px 16px',
                fontSize: '15px',
                border: '2px solid #d1d5db',
                borderRadius: '8px',
                transition: 'all 0.2s',
                outline: 'none'
              }}
              onFocus={(e) => e.target.style.borderColor = '#667eea'}
              onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
            />
          </div>

          <div style={{ marginBottom: '32px' }}>
            <label style={{
              display: 'block',
              fontSize: '14px',
              fontWeight: '600',
              color: '#374151',
              marginBottom: '8px'
            }}>
              📝 추가 정보 (선택사항)
            </label>
            <textarea
              value={additionalInfo}
              onChange={(e) => setAdditionalInfo(e.target.value)}
              placeholder="예: 추천 시스템 팀, AI 칩 개발, 신입/경력 등"
              disabled={isGenerating}
              rows="3"
              style={{
                width: '100%',
                padding: '12px 16px',
                fontSize: '15px',
                border: '2px solid #d1d5db',
                borderRadius: '8px',
                resize: 'vertical',
                fontFamily: 'Inter, sans-serif',
                transition: 'all 0.2s',
                outline: 'none'
              }}
              onFocus={(e) => e.target.style.borderColor = '#667eea'}
              onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
            />
          </div>

          <button
            onClick={generateQuestions}
            disabled={isGenerating || !companyName.trim() || !position.trim()}
            style={{
              width: '100%',
              padding: '16px',
              fontSize: '16px',
              fontWeight: '600',
              background: isGenerating ? '#9ca3af' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              cursor: isGenerating ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              transition: 'all 0.2s'
            }}
          >
            {isGenerating ? (
              <>
                <span className="spinner" style={{ width: "20px", height: "20px", borderWidth: "2px" }}></span>
                생성 중... (30-60초)
              </>
            ) : (
              <>✨ 질문 생성하기</>
            )}
          </button>

          {isGenerating && (
            <div style={{
              marginTop: '16px',
              padding: '12px',
              backgroundColor: '#eff6ff',
              border: '2px solid #3b82f6',
              borderRadius: '8px',
              fontSize: '13px',
              color: '#1e40af',
              textAlign: 'center'
            }}>
              🤖 AI가 3단계로 분석 중...<br/>
              회사 분석 → 직무 분석 → 질문 생성
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(30px);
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

export default QuestionGeneratorModal;





