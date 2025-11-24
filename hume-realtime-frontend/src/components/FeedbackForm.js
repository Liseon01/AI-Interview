import React, { useState } from 'react';

const FeedbackForm = ({ interviewMetrics, onSubmit, onSkip }) => {
  const [ratings, setRatings] = useState({});
  const [overallRating, setOverallRating] = useState(3);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // 기본값 설정 (3점)
  React.useEffect(() => {
    if (interviewMetrics && interviewMetrics.length > 0) {
      const defaultRatings = {};
      interviewMetrics.forEach(metric => {
        defaultRatings[metric.key] = 3;
      });
      setRatings(defaultRatings);
    }
  }, [interviewMetrics]);

  const handleRatingChange = (metricKey, rating) => {
    setRatings({ ...ratings, [metricKey]: rating });
  };

  const handleSubmit = async () => {
    if (!interviewMetrics || interviewMetrics.length === 0) {
      alert('면접 지표 데이터가 없습니다.');
      return;
    }

    const feedback = {
      metrics: interviewMetrics.map(metric => ({
        key: metric.key,
        label: metric.label,
        rating: ratings[metric.key] || 3,
        isPositive: metric.isPositive,
      })),
      overallRating,
      comment,
    };

    setIsSubmitting(true);

    try {
      const response = await fetch('http://localhost:8000/api/submit-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(feedback),
      });

      const result = await response.json();

      if (result.success) {
        setShowSuccess(true);
        
        // 3초 후 자동으로 닫기
        setTimeout(() => {
          if (onSubmit) onSubmit(result);
        }, 3000);
      } else {
        alert('피드백 제출 실패: ' + result.error);
      }
    } catch (error) {
      console.error('피드백 제출 실패:', error);
      alert('피드백 제출 중 오류가 발생했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (showSuccess) {
    return (
      <div style={{
        padding: 'var(--spacing-xl)',
        textAlign: 'center',
        animation: 'scaleIn 0.4s ease-out'
      }}>
        <div style={{ fontSize: '80px', marginBottom: '20px' }}>
          ✅
        </div>
        <h2 style={{ color: 'var(--success-600)', marginBottom: '12px' }}>
          피드백이 제출되었습니다!
        </h2>
        <p style={{ color: 'var(--gray-600)', fontSize: '16px' }}>
          감사합니다. 다음번 분석부터 더 정확해집니다! 🎉
        </p>
      </div>
    );
  }

  if (!interviewMetrics || interviewMetrics.length === 0) {
    return null;
  }

  return (
    <div style={{
      padding: 'var(--spacing-xl)',
      animation: 'fadeInUp 0.5s ease-out'
    }}>
      <div style={{ marginBottom: '30px', textAlign: 'center' }}>
        <h2 style={{ 
          fontSize: '24px', 
          fontWeight: '700', 
          color: 'var(--primary-600)',
          marginBottom: '8px'
        }}>
          🎯 면접 분석 피드백
        </h2>
        <p style={{ color: 'var(--gray-600)', fontSize: '14px' }}>
          분석 결과가 정확했나요? 평가해주시면 다음번 분석이 더 정확해집니다!
        </p>
      </div>

      {/* 면접 지표별 평가 */}
      <div style={{ marginBottom: '24px' }}>
        <h3 style={{ 
          fontSize: '16px', 
          fontWeight: '600', 
          color: 'var(--gray-700)',
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <span>📊</span>
          면접 지표별 평가
        </h3>

        {interviewMetrics.map(metric => (
          <div 
            key={metric.key}
            style={{
              padding: '16px',
              backgroundColor: 'var(--gray-50)',
              borderRadius: 'var(--radius-lg)',
              marginBottom: '12px',
              transition: 'all 0.3s ease',
              border: '2px solid transparent'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--gray-100)';
              e.currentTarget.style.borderColor = 'var(--primary-200)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'var(--gray-50)';
              e.currentTarget.style.borderColor = 'transparent';
            }}
          >
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ 
                  fontWeight: '600', 
                  color: 'var(--gray-800)',
                  fontSize: '15px'
                }}>
                  {metric.label}
                </span>
                <span style={{
                  padding: '4px 12px',
                  borderRadius: '12px',
                  fontSize: '11px',
                  fontWeight: '600',
                  backgroundColor: metric.isPositive ? '#dcfce7' : '#fee2e2',
                  color: metric.isPositive ? '#166534' : '#991b1b'
                }}>
                  {metric.isPositive ? '긍정 지표' : '부정 지표'}
                </span>
              </div>
              <span style={{
                fontSize: '14px',
                color: 'var(--gray-500)',
                fontWeight: '500'
              }}>
                분석값: {metric.percentage}%
              </span>
            </div>

            <div style={{
              display: 'flex',
              gap: '8px',
              justifyContent: 'center',
              marginTop: '12px'
            }}>
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  onClick={() => handleRatingChange(metric.key, star)}
                  style={{
                    fontSize: '32px',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    filter: (ratings[metric.key] || 3) >= star 
                      ? 'brightness(1.2) drop-shadow(0 2px 4px rgba(0,0,0,0.2))' 
                      : 'grayscale(100%) brightness(0.8)',
                    transform: 'scale(1)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'scale(1.2)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                >
                  ⭐
                </button>
              ))}
            </div>
            
            <div style={{
              textAlign: 'center',
              fontSize: '12px',
              color: 'var(--gray-500)',
              marginTop: '8px'
            }}>
              {ratings[metric.key] === 1 && '매우 부정확'}
              {ratings[metric.key] === 2 && '부정확'}
              {ratings[metric.key] === 3 && '보통'}
              {ratings[metric.key] === 4 && '정확'}
              {ratings[metric.key] === 5 && '매우 정확'}
            </div>
          </div>
        ))}
      </div>

      {/* 전반적인 만족도 */}
      <div style={{
        padding: '20px',
        background: 'linear-gradient(135deg, var(--primary-500), var(--primary-600))',
        borderRadius: 'var(--radius-lg)',
        marginBottom: '24px',
        color: 'white'
      }}>
        <h3 style={{ 
          fontSize: '16px', 
          fontWeight: '600',
          marginBottom: '12px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <span>⭐</span>
          전반적인 만족도
        </h3>
        <select
          value={overallRating}
          onChange={(e) => setOverallRating(parseInt(e.target.value))}
          style={{
            width: '100%',
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            border: 'none',
            fontSize: '14px',
            fontWeight: '500',
            cursor: 'pointer'
          }}
        >
          <option value={5}>⭐⭐⭐⭐⭐ 매우 만족 (매우 정확함)</option>
          <option value={4}>⭐⭐⭐⭐ 만족 (정확함)</option>
          <option value={3}>⭐⭐⭐ 보통 (적당함)</option>
          <option value={2}>⭐⭐ 불만족 (부정확함)</option>
          <option value={1}>⭐ 매우 불만족 (매우 부정확함)</option>
        </select>
      </div>

      {/* 추가 코멘트 */}
      <div style={{ marginBottom: '24px' }}>
        <h3 style={{ 
          fontSize: '16px', 
          fontWeight: '600', 
          color: 'var(--gray-700)',
          marginBottom: '12px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <span>💬</span>
          추가 코멘트 (선택사항)
        </h3>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="면접 분석에 대한 의견을 자유롭게 남겨주세요..."
          style={{
            width: '100%',
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            border: '2px solid var(--gray-200)',
            fontSize: '14px',
            fontFamily: 'inherit',
            resize: 'vertical',
            minHeight: '80px',
            transition: 'border-color 0.3s ease'
          }}
          onFocus={(e) => {
            e.target.style.borderColor = 'var(--primary-500)';
          }}
          onBlur={(e) => {
            e.target.style.borderColor = 'var(--gray-200)';
          }}
        />
      </div>

      {/* 버튼 */}
      <div style={{ display: 'flex', gap: '12px' }}>
        <button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="btn btn-success"
          style={{
            flex: 1,
            padding: '16px',
            fontSize: '16px',
            fontWeight: '600',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px'
          }}
        >
          {isSubmitting ? (
            <>
              <span className="spinner" style={{ width: '20px', height: '20px' }}></span>
              제출 중...
            </>
          ) : (
            <>
              ✅ 피드백 제출
            </>
          )}
        </button>
        
        {onSkip && (
          <button
            onClick={onSkip}
            disabled={isSubmitting}
            className="btn"
            style={{
              padding: '16px 24px',
              fontSize: '16px',
              fontWeight: '600',
              backgroundColor: 'var(--gray-200)',
              color: 'var(--gray-700)'
            }}
          >
            건너뛰기
          </button>
        )}
      </div>

      <div style={{
        marginTop: '16px',
        padding: '12px',
        backgroundColor: 'var(--primary-50)',
        borderRadius: 'var(--radius-md)',
        fontSize: '12px',
        color: 'var(--primary-700)',
        textAlign: 'center'
      }}>
        💡 피드백은 AI 모델의 정확도를 향상시키는 데 사용됩니다
      </div>
    </div>
  );
};

export default FeedbackForm;







