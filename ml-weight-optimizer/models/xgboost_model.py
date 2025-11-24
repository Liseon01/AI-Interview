"""
Model 3: XGBoost
Extreme Gradient Boosting
- 장점: 최고 수준의 성능, 빠른 학습 속도
- 단점: 하이퍼파라미터 튜닝 복잡
"""

import numpy as np
import pickle
import xgboost as xgb
from sklearn.preprocessing import StandardScaler
from typing import Dict, Any

from models.base_model import BaseWeightOptimizer


class XGBoostOptimizer(BaseWeightOptimizer):
    """
    XGBoost 기반 가중치 최적화
    Gradient Boosting의 최적화된 구현
    """
    
    def __init__(self, 
                 n_estimators: int = 100,
                 max_depth: int = 6,
                 learning_rate: float = 0.1,
                 subsample: float = 0.8,
                 colsample_bytree: float = 0.8,
                 random_state: int = 42):
        super().__init__("XGBoost")
        
        self.n_estimators = n_estimators
        self.max_depth = max_depth
        self.learning_rate = learning_rate
        self.subsample = subsample
        self.colsample_bytree = colsample_bytree
        self.random_state = random_state
        
        self.model = xgb.XGBRegressor(
            n_estimators=n_estimators,
            max_depth=max_depth,
            learning_rate=learning_rate,
            subsample=subsample,
            colsample_bytree=colsample_bytree,
            random_state=random_state,
            tree_method='hist',  # 빠른 학습
            n_jobs=-1
        )
        self.scaler = StandardScaler()
        self.training_history = []
        
    def train(self, X: np.ndarray, y: np.ndarray) -> Dict[str, Any]:
        """
        XGBoost 학습
        """
        # 데이터 정규화
        X_scaled = self.scaler.fit_transform(X)
        
        # 검증 세트 생성 (마지막 20%)
        split_idx = int(0.8 * len(X_scaled))
        X_train, X_val = X_scaled[:split_idx], X_scaled[split_idx:]
        y_train, y_val = y[:split_idx], y[split_idx:]

        # 소규모 데이터 대비: 학습셋이 비면 전체 데이터로 학습 (검증 생략)
        def train_model():
            if len(X_train) == 0:
                return self.model.fit(X_scaled, y)
            else:
                return self.model.fit(
                    X_train, y_train,
                    eval_set=[(X_val, y_val)],
                    verbose=False
                )

        _, train_time, mem_used = self._measure_performance(train_model)
        
        self.is_trained = True
        self.training_time = train_time
        self.memory_usage = mem_used
        
        # 특징 중요도 추출
        feature_importance = self.model.feature_importances_.tolist()
        
        # 검증 성능 (검증셋이 있는 경우에만)
        if len(X_val) > 0:
            val_predictions = self.model.predict(X_val)
            val_mse = np.mean((val_predictions - y_val) ** 2)
        else:
            val_mse = None
        
        # 학습 결과
        return {
            'model': self.name,
            'training_time': train_time,
            'memory_usage_mb': mem_used,
            'n_samples': X.shape[0],
            'n_features': X.shape[1],
            'n_estimators': self.n_estimators,
            'max_depth': self.max_depth,
            'learning_rate': self.learning_rate,
            'feature_importance': feature_importance,
            'validation_mse': float(val_mse) if val_mse is not None else None,
            'best_iteration': self.model.best_iteration if hasattr(self.model, 'best_iteration') else None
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
    
    def get_feature_importance(self, importance_type: str = 'weight') -> Dict[str, float]:
        """
        특징 중요도 반환 (여러 타입 지원)
        """
        if not self.is_trained:
            raise ValueError("Model not trained yet!")
        
        importance_dict = self.model.get_booster().get_score(importance_type=importance_type)
        return importance_dict
    
    def save_model(self, path: str):
        """모델 저장"""
        model_data = {
            'model': self.model,
            'scaler': self.scaler,
            'is_trained': self.is_trained,
            'params': {
                'n_estimators': self.n_estimators,
                'max_depth': self.max_depth,
                'learning_rate': self.learning_rate,
                'subsample': self.subsample,
                'colsample_bytree': self.colsample_bytree
            }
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
        params = model_data['params']
        self.n_estimators = params['n_estimators']
        self.max_depth = params['max_depth']
        self.learning_rate = params['learning_rate']
        self.subsample = params['subsample']
        self.colsample_bytree = params['colsample_bytree']







