"""
Base Model Interface
모든 ML 모델이 상속받을 추상 클래스
"""

from abc import ABC, abstractmethod
import numpy as np
import time
import psutil
import os
from typing import Dict, Tuple, Any


class BaseWeightOptimizer(ABC):
    """
    가중치 최적화 모델의 기본 인터페이스
    """
    
    def __init__(self, name: str):
        self.name = name
        self.is_trained = False
        self.training_time = 0
        self.memory_usage = 0
        self.prediction_time = 0
        
    @abstractmethod
    def train(self, X: np.ndarray, y: np.ndarray) -> Dict[str, Any]:
        """
        모델 학습
        
        Args:
            X: 입력 특징 (피드백 데이터)
            y: 목표 가중치
            
        Returns:
            학습 결과 메트릭
        """
        pass
    
    @abstractmethod
    def predict(self, X: np.ndarray) -> np.ndarray:
        """
        가중치 예측
        
        Args:
            X: 입력 특징
            
        Returns:
            예측된 가중치
        """
        pass
    
    @abstractmethod
    def save_model(self, path: str):
        """모델 저장"""
        pass
    
    @abstractmethod
    def load_model(self, path: str):
        """모델 로드"""
        pass
    
    def _measure_performance(self, func, *args, **kwargs):
        """
        함수 실행 시간 및 메모리 사용량 측정
        """
        process = psutil.Process(os.getpid())
        
        # 초기 메모리
        mem_before = process.memory_info().rss / 1024 / 1024  # MB
        
        # 시간 측정
        start_time = time.time()
        result = func(*args, **kwargs)
        elapsed_time = time.time() - start_time
        
        # 최종 메모리
        mem_after = process.memory_info().rss / 1024 / 1024  # MB
        mem_used = mem_after - mem_before
        
        return result, elapsed_time, mem_used
    
    def get_metrics(self) -> Dict[str, Any]:
        """
        모델 성능 메트릭 반환
        """
        return {
            'name': self.name,
            'is_trained': self.is_trained,
            'training_time': self.training_time,
            'memory_usage_mb': self.memory_usage,
            'prediction_time': self.prediction_time
        }
    
    def clip_weights(self, weights: np.ndarray, min_val: float = 0.5, max_val: float = 1.3) -> np.ndarray:
        """
        가중치를 지정된 범위로 제한
        범위: 0.5 ~ 1.3
        """
        return np.clip(weights, min_val, max_val)



