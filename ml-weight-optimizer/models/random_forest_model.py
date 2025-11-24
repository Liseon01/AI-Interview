"""
Model 2: Random Forest
앙상블 기반 의사결정 트리 모델
- 장점: 비선형 관계 포착, 과적합 저항성
- 단점: 해석력 낮음, 메모리 사용량 많음
"""

import numpy as np
import pickle
from sklearn.ensemble import RandomForestRegressor
from sklearn.preprocessing import StandardScaler
from typing import Dict, Any

from models.base_model import BaseWeightOptimizer


class RandomForestOptimizer(BaseWeightOptimizer):
    """
    Random Forest 기반 가중치 최적화
    여러 의사결정 트리의 앙상블
    """
    
    def __init__(self, n_estimators: int = 100, max_depth: int = 10, random_state: int = 42):
        super().__init__("Random Forest")
        self.n_estimators = n_estimators  # 트리 개수
        self.max_depth = max_depth  # 트리 최대 깊이
        self.random_state = random_state
        
        self.model = RandomForestRegressor(
            n_estimators=n_estimators,
            max_depth=max_depth,
            random_state=random_state,
            n_jobs=-1  # 모든 CPU 코어 사용
        )
        self.scaler = StandardScaler()
        
    def train(self, X: np.ndarray, y: np.ndarray) -> Dict[str, Any]:
        """
        Random Forest 학습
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
        
        # 특징 중요도 추출
        feature_importance = self.model.feature_importances_.tolist()
        
        # 학습 결과
        return {
            'model': self.name,
            'training_time': train_time,
            'memory_usage_mb': mem_used,
            'n_samples': X.shape[0],
            'n_features': X.shape[1],
            'n_estimators': self.n_estimators,
            'max_depth': self.max_depth,
            'feature_importance': feature_importance,
            'oob_score': self.model.oob_score_ if hasattr(self.model, 'oob_score_') else None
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
    
    def get_feature_importance(self) -> np.ndarray:
        """
        특징 중요도 반환
        """
        if not self.is_trained:
            raise ValueError("Model not trained yet!")
        return self.model.feature_importances_
    
    def save_model(self, path: str):
        """모델 저장"""
        model_data = {
            'model': self.model,
            'scaler': self.scaler,
            'is_trained': self.is_trained,
            'n_estimators': self.n_estimators,
            'max_depth': self.max_depth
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
        self.n_estimators = model_data['n_estimators']
        self.max_depth = model_data['max_depth']







