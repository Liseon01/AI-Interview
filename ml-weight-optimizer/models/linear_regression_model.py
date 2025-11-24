"""
Model 1: Linear Regression
가장 기본적인 선형 회귀 모델
- 장점: 빠르고 해석 가능
- 단점: 비선형 관계 포착 불가
"""

import numpy as np
import pickle
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler
from typing import Dict, Any

from models.base_model import BaseWeightOptimizer


class LinearRegressionOptimizer(BaseWeightOptimizer):
    """
    Ridge Regression 기반 가중치 최적화
    L2 정규화로 과적합 방지
    """
    
    def __init__(self, alpha: float = 1.0):
        super().__init__("Linear Regression (Ridge)")
        self.alpha = alpha  # 정규화 강도
        self.model = Ridge(alpha=alpha)
        self.scaler = StandardScaler()
        
    def train(self, X: np.ndarray, y: np.ndarray) -> Dict[str, Any]:
        """
        선형 회귀 학습
        """
        # 데이터 정규화
        X_scaled = self.scaler.fit_transform(X)
        
        # 학습 시간 측정
        _, train_time, mem_used = self._measure_performance(
            self.model.fit, X_scaled, y
        )
        
        self.is_trained = True
        self.training_time = train_time
        self.memory_usage = mem_used
        
        # 학습 결과
        return {
            'model': self.name,
            'training_time': train_time,
            'memory_usage_mb': mem_used,
            'n_samples': X.shape[0],
            'n_features': X.shape[1],
            'alpha': self.alpha,
            'coefficients': self.model.coef_.tolist() if hasattr(self.model, 'coef_') else None
        }
    
    def predict(self, X: np.ndarray) -> np.ndarray:
        """
        가중치 예측
        """
        if not self.is_trained:
            raise ValueError("Model not trained yet!")
        
        # 데이터 정규화
        X_scaled = self.scaler.transform(X)
        
        # 예측 시간 측정
        predictions, pred_time, _ = self._measure_performance(
            self.model.predict, X_scaled
        )
        
        self.prediction_time = pred_time
        
        # 가중치 범위 제한
        return self.clip_weights(predictions)
    
    def save_model(self, path: str):
        """모델 저장"""
        model_data = {
            'model': self.model,
            'scaler': self.scaler,
            'is_trained': self.is_trained,
            'alpha': self.alpha
        }
        with open(path, 'wb') as f:
            pickle.dump(model_data, f)
    
    def load_model(self, path: str):
        """모델 로드"""
        with open(path, 'rb') as f:
            model_data = pickle.load(f)
        
        self.model = model_data['model']
        self.scaler = model_data['scaler']
        self.is_trained = model_data['is_trained']
        self.alpha = model_data['alpha']







