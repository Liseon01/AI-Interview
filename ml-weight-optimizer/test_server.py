"""
ML 서버 테스트 스크립트
서버가 정상적으로 작동하는지 확인
"""

import requests
import json
import time

ML_SERVER_URL = 'http://localhost:5000'

def test_health_check():
    """헬스 체크 테스트"""
    print("1️⃣  헬스 체크...")
    
    try:
        response = requests.get(f'{ML_SERVER_URL}/health')
        data = response.json()
        
        if data['status'] == 'healthy':
            print("   ✅ 서버 정상 작동")
            print(f"   - 현재 모델: {data['current_model']}")
            print(f"   - 학습 상태: {data['model_trained']}")
            return True
        else:
            print("   ❌ 서버 상태 이상")
            return False
    except Exception as e:
        print(f"   ❌ 연결 실패: {e}")
        print("   💡 서버를 먼저 실행하세요: python app.py")
        return False


def test_weight_update():
    """가중치 업데이트 테스트"""
    print("\n2️⃣  가중치 업데이트 테스트...")
    
    # 테스트 피드백 데이터
    feedback = {
        "feedback": {
            "metrics": [
                {"key": "confidence", "rating": 4, "isPositive": True},
                {"key": "nervousness", "rating": 2, "isPositive": False},
                {"key": "engagement", "rating": 5, "isPositive": True},
                {"key": "enthusiasm", "rating": 3, "isPositive": True},
                {"key": "composure", "rating": 4, "isPositive": True},
                {"key": "negativity", "rating": 4, "isPositive": False}
            ],
            "overallRating": 4
        },
        "currentWeights": {
            "confidence": 1.5,
            "nervousness": 1.3,
            "engagement": 1.4,
            "enthusiasm": 1.2,
            "composure": 1.3,
            "negativity": 1.2
        }
    }
    
    try:
        start_time = time.time()
        response = requests.post(
            f'{ML_SERVER_URL}/ml/update-weights',
            json=feedback,
            headers={'Content-Type': 'application/json'}
        )
        elapsed = time.time() - start_time
        
        if response.status_code == 200:
            data = response.json()
            
            if data['success']:
                print("   ✅ 가중치 업데이트 성공")
                print(f"   - 사용 모델: {data['model']}")
                print(f"   - 학습 시간: {data['trainingTime']:.4f}초")
                print(f"   - 응답 시간: {elapsed:.4f}초")
                print(f"   - 메모리: {data['metrics']['memory_mb']:.2f} MB")
                
                print("\n   📊 업데이트된 가중치:")
                for key, value in data['newWeights'].items():
                    if key not in ['totalFeedbacks', 'lastUpdated', 'model']:
                        old_val = feedback['currentWeights'][key]
                        print(f"      {key}: {old_val:.3f} → {value:.3f}")
                
                return True
            else:
                print(f"   ❌ 업데이트 실패: {data.get('error')}")
                return False
        else:
            print(f"   ❌ HTTP 에러: {response.status_code}")
            return False
            
    except Exception as e:
        print(f"   ❌ 요청 실패: {e}")
        return False


def test_model_switch():
    """모델 변경 테스트"""
    print("\n3️⃣  모델 변경 테스트...")
    
    models = ['linear', 'random_forest', 'xgboost', 'neural_network']
    
    for model_name in models:
        try:
            response = requests.post(
                f'{ML_SERVER_URL}/ml/set-model',
                json={'model': model_name},
                headers={'Content-Type': 'application/json'}
            )
            
            if response.status_code == 200:
                data = response.json()
                if data['success']:
                    print(f"   ✅ {model_name} 전환 성공")
                else:
                    print(f"   ❌ {model_name} 전환 실패")
            else:
                print(f"   ❌ {model_name} HTTP 에러: {response.status_code}")
                
        except Exception as e:
            print(f"   ❌ {model_name} 요청 실패: {e}")
    
    # 기본 모델로 복원
    requests.post(
        f'{ML_SERVER_URL}/ml/set-model',
        json={'model': 'xgboost'},
        headers={'Content-Type': 'application/json'}
    )
    
    return True


def test_model_info():
    """모델 정보 조회 테스트"""
    print("\n4️⃣  모델 정보 조회...")
    
    try:
        response = requests.get(f'{ML_SERVER_URL}/ml/model-info')
        data = response.json()
        
        print("   ✅ 모델 정보:")
        print(f"      - 모델: {data['model']}")
        print(f"      - 학습 여부: {data['trained']}")
        
        if data['trained']:
            metrics = data['metrics']
            print(f"      - 이름: {metrics['name']}")
            print(f"      - 학습 시간: {metrics.get('training_time', 0):.4f}초")
            print(f"      - 메모리: {metrics.get('memory_usage_mb', 0):.2f} MB")
        
        return True
        
    except Exception as e:
        print(f"   ❌ 조회 실패: {e}")
        return False


def main():
    """전체 테스트 실행"""
    print("\n" + "=" * 70)
    print("🧪 ML 서버 테스트 시작")
    print("=" * 70)
    
    results = []
    
    # 1. 헬스 체크
    results.append(("헬스 체크", test_health_check()))
    
    if not results[0][1]:
        print("\n❌ 서버에 연결할 수 없습니다. 테스트 중단.")
        return
    
    # 2. 가중치 업데이트
    results.append(("가중치 업데이트", test_weight_update()))
    
    # 3. 모델 변경
    results.append(("모델 변경", test_model_switch()))
    
    # 4. 모델 정보
    results.append(("모델 정보", test_model_info()))
    
    # 결과 요약
    print("\n" + "=" * 70)
    print("📊 테스트 결과 요약")
    print("=" * 70)
    
    for test_name, result in results:
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{status} - {test_name}")
    
    total_pass = sum(1 for _, result in results if result)
    print(f"\n총 {len(results)}개 중 {total_pass}개 성공")
    
    if total_pass == len(results):
        print("\n🎉 모든 테스트 통과!")
    else:
        print("\n⚠️  일부 테스트 실패")


if __name__ == '__main__':
    main()







