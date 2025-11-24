"""
Model 4: Neural Network (Deep Learning)
Multi-layer Perceptron 기반
- 장점: 복잡한 비선형 관계 학습, 확장성 우수
- 단점: 데이터 많이 필요, 학습 시간 길음
"""

import numpy as np
import pickle
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers, optimizers, callbacks
from sklearn.preprocessing import StandardScaler
from typing import Dict, Any

from models.base_model import BaseWeightOptimizer


class NeuralNetworkOptimizer(BaseWeightOptimizer):
    """
    Deep Neural Network 기반 가중치 최적화
    """
    
    def __init__(self, 
                 hidden_layers: list = [64, 32, 16],
                 learning_rate: float = 0.001,
                 dropout_rate: float = 0.2,
                 batch_size: int = 32,
                 epochs: int = 100,
                 patience: int = 15):
        super().__init__("Neural Network (DNN)")
        
        self.hidden_layers = hidden_layers
        self.learning_rate = learning_rate
        self.dropout_rate = dropout_rate
        self.batch_size = batch_size
        self.epochs = epochs
        self.patience = patience
        
        self.model = None
        self.scaler = StandardScaler()
        self.history = None
        
        # TensorFlow 로깅 레벨 설정
        tf.get_logger().setLevel('ERROR')
        
    def _build_model(self, input_dim: int, output_dim: int):
        """
        신경망 아키텍처 구성
        """
        model = keras.Sequential()
        
        # Input layer
        model.add(layers.Input(shape=(input_dim,)))
        
        # Hidden layers with batch normalization and dropout
        for i, units in enumerate(self.hidden_layers):
            model.add(layers.Dense(
                units,
                activation='relu',
                kernel_initializer='he_normal',
                name=f'hidden_{i+1}'
            ))
            model.add(layers.BatchNormalization())
            model.add(layers.Dropout(self.dropout_rate))
        
        # Output layer (6개 가중치)
        model.add(layers.Dense(
            output_dim,
            activation='linear',
            name='output'
        ))
        
        # 컴파일
        model.compile(
            optimizer=optimizers.Adam(learning_rate=self.learning_rate),
            loss='mse',
            metrics=['mae', 'mse']
        )
        
        return model
    
    def train(self, X: np.ndarray, y: np.ndarray) -> Dict[str, Any]:
        """
        Neural Network 학습
        """
        # 데이터 정규화
        X_scaled = self.scaler.fit_transform(X)
        
        # 모델 생성
        if self.model is None:
            self.model = self._build_model(X.shape[1], y.shape[1] if len(y.shape) > 1 else 6)
        
        # 검증 세트 분할 (20%)
        split_idx = int(0.8 * len(X_scaled))
        X_train, X_val = X_scaled[:split_idx], X_scaled[split_idx:]
        y_train, y_val = y[:split_idx], y[split_idx:]
        
        # 콜백 설정 (검증셋이 있을 때만 유효)
        early_stop = callbacks.EarlyStopping(
            monitor='val_loss',
            patience=self.patience,
            restore_best_weights=True,
            verbose=0
        )
        
        reduce_lr = callbacks.ReduceLROnPlateau(
            monitor='val_loss',
            factor=0.5,
            patience=7,
            min_lr=1e-7,
            verbose=0
        )
        
        # 학습 시간 측정
        def train_model():
            # 소규모 데이터 대비: 학습셋이 비면 검증 없이 전체로 학습
            if len(X_train) == 0:
                return self.model.fit(
                    X_scaled, y,
                    batch_size=self.batch_size,
                    epochs=max(5, min(self.epochs, 20)),
                    verbose=0
                )
            else:
                return self.model.fit(
                    X_train, y_train,
                    validation_data=(X_val, y_val),
                    batch_size=self.batch_size,
                    epochs=self.epochs,
                    callbacks=[early_stop, reduce_lr],
                    verbose=0
                )
        
        history, train_time, mem_used = self._measure_performance(train_model)
        
        self.is_trained = True
        self.training_time = train_time
        self.memory_usage = mem_used
        self.history = history
        
        # 최종 성능 평가 (검증셋이 있을 때만)
        if len(X_val) > 0:
            val_loss, val_mae, val_mse = self.model.evaluate(X_val, y_val, verbose=0)
        else:
            val_loss, val_mae, val_mse = (float('nan'), float('nan'), float('nan'))
        
        # 학습 결과
        val_loss_hist = self.history.history.get('val_loss') if hasattr(self.history, 'history') else None
        val_mae_hist = self.history.history.get('val_mae') if hasattr(self.history, 'history') else None
        return {
            'model': self.name,
            'training_time': train_time,
            'memory_usage_mb': mem_used,
            'n_samples': X.shape[0],
            'n_features': X.shape[1],
            'architecture': {
                'hidden_layers': self.hidden_layers,
                'total_params': self.model.count_params(),
                'dropout_rate': self.dropout_rate
            },
            'training': {
                'epochs_trained': len(history.history['loss']),
                'batch_size': self.batch_size,
                'learning_rate': self.learning_rate,
                'final_train_loss': float(history.history['loss'][-1]),
                'final_val_loss': float(val_loss_hist[-1]) if val_loss_hist else None
            },
            'validation_metrics': {
                'loss': float(val_loss) if not np.isnan(val_loss) else None,
                'mae': float(val_mae) if not np.isnan(val_mae) else None,
                'mse': float(val_mse) if not np.isnan(val_mse) else None
            }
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
            self.model.predict, X_scaled, verbose=0
        )
        
        self.prediction_time = pred_time
        
        # 가중치 범위 제한
        return self.clip_weights(predictions)
    
    def get_training_history(self) -> Dict[str, list]:
        """
        학습 히스토리 반환 (손실, 정확도 등)
        """
        if self.history is None:
            return {}
        
        result = {
            'loss': self.history.history.get('loss', []),
            'mae': self.history.history.get('mae', [])
        }
        if 'val_loss' in self.history.history:
            result['val_loss'] = self.history.history['val_loss']
        if 'val_mae' in self.history.history:
            result['val_mae'] = self.history.history['val_mae']
        return result
    
    def save_model(self, path: str):
        """모델 저장"""
        # Keras 모델 저장
        model_path = path.replace('.pkl', '_keras.h5')
        self.model.save(model_path)
        
        # 스케일러 및 메타데이터 저장
        metadata = {
            'scaler': self.scaler,
            'is_trained': self.is_trained,
            'model_path': model_path,
            'params': {
                'hidden_layers': self.hidden_layers,
                'learning_rate': self.learning_rate,
                'dropout_rate': self.dropout_rate,
                'batch_size': self.batch_size,
                'epochs': self.epochs,
                'patience': self.patience
            }
        }
        
        with open(path, 'wb') as f:
            pickle.dump(metadata, f)
    
    def load_model(self, path: str):
        """모델 로드"""
        with open(path, 'rb') as f:
            metadata = pickle.load(f)
        
        self.scaler = metadata['scaler']
        self.is_trained = metadata['is_trained']
        
        # Keras 모델 로드
        model_path = metadata['model_path']
        self.model = keras.models.load_model(model_path)
        
        # 파라미터 복원
        params = metadata['params']
        self.hidden_layers = params['hidden_layers']
        self.learning_rate = params['learning_rate']
        self.dropout_rate = params['dropout_rate']
        self.batch_size = params['batch_size']
        self.epochs = params['epochs']
        self.patience = params['patience']







