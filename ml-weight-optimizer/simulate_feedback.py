"""
Simulate feedback stream to the ensemble endpoint and record learning curves.

Usage (after starting the Flask server):
  python simulate_feedback.py --steps 100 --pattern random --reset

Outputs under sim_results/<timestamp>/:
  - learning_curve.csv
  - learning_curve.png
  - run_summary.json
"""

import argparse
import os
import time
import json
from pathlib import Path
from typing import Dict, List

import requests
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt


DEFAULT_KEYS = [
    { 'key': 'confidence',  'isPositive': True  },
    { 'key': 'nervousness', 'isPositive': False },
    { 'key': 'engagement',  'isPositive': True  },
    { 'key': 'enthusiasm',  'isPositive': True  },
    { 'key': 'composure',   'isPositive': True  },
    { 'key': 'negativity',  'isPositive': False },
]


def generate_feedback(step: int, pattern: str = 'random', seed: int = 42) -> Dict:
    rng = np.random.default_rng(seed + step)

    if pattern == 'random':
        ratings = [int(rng.integers(1, 6)) for _ in range(6)]
        overall = int(rng.integers(2, 5))
    elif pattern == 'improving':
        # start mediocre, slowly increase positives and decrease negatives
        base = min(5, 2 + step // 10)
        ratings = []
        for k in DEFAULT_KEYS:
            if k['isPositive']:
                ratings.append(int(np.clip(base + rng.integers(-1, 2), 1, 5)))
            else:
                ratings.append(int(np.clip(6 - base + rng.integers(-1, 2), 1, 5)))
        overall = int(np.clip(base + rng.integers(-1, 2), 1, 5))
    elif pattern == 'degrading':
        base = max(1, 5 - step // 10)
        ratings = []
        for k in DEFAULT_KEYS:
            if k['isPositive']:
                ratings.append(int(np.clip(base + rng.integers(-1, 2), 1, 5)))
            else:
                ratings.append(int(np.clip(6 - base + rng.integers(-1, 2), 1, 5)))
        overall = int(np.clip(base + rng.integers(-1, 2), 1, 5))
    else:
        raise ValueError('Unknown pattern')

    metrics = []
    for i, k in enumerate(DEFAULT_KEYS):
        metrics.append({
            'key': k['key'],
            'rating': int(ratings[i]),
            'isPositive': bool(k['isPositive'])
        })

    return {
        'metrics': metrics,
        'overallRating': int(overall)
    }


def main():
    parser = argparse.ArgumentParser(description='Simulate feedback to ensemble endpoint')
    parser.add_argument('--server', default=os.environ.get('ML_SERVER_URL', 'http://localhost:5000'))
    parser.add_argument('--steps', type=int, default=100)
    parser.add_argument('--pattern', type=str, default='random', choices=['random', 'improving', 'degrading'])
    parser.add_argument('--sleep', type=float, default=0.0, help='Seconds between requests')
    parser.add_argument('--reset', action='store_true', help='Reset server history before run')
    parser.add_argument('--out', type=str, default='sim_results')

    args = parser.parse_args()

    base_url = args.server.rstrip('/')

    # optional reset
    if args.reset:
        try:
            r = requests.post(f'{base_url}/ml/reset-history', timeout=10)
            r.raise_for_status()
            print('[SIM] Reset history:', r.json())
        except Exception as e:
            print('[SIM] Reset failed (continuing):', e)

    # current weights initialize
    current_weights = {
        'confidence': 1.3,
        'nervousness': 1.3,
        'engagement': 1.3,
        'enthusiasm': 1.3,
        'composure': 1.3,
        'negativity': 1.3,
        'totalFeedbacks': 0
    }

    run_ts = int(time.time())
    out_dir = Path(args.out) / f'run_{run_ts}'
    out_dir.mkdir(parents=True, exist_ok=True)

    rows: List[Dict] = []

    for step in range(1, args.steps + 1):
        fb = generate_feedback(step, args.pattern)

        payload = {
            'feedback': fb,
            'currentWeights': current_weights
        }

        t0 = time.time()
        resp = requests.post(f'{base_url}/ml/update-weights-ensemble', json=payload, timeout=60)
        elapsed = time.time() - t0
        resp.raise_for_status()
        data = resp.json()
        assert data.get('success'), data

        selected = data['model']
        per_model = data.get('metrics', {})
        new_weights = data['newWeights']

        row = {
            'step': step,
            'elapsed_s': elapsed,
            'selected_model': selected,
        }
        # record per-model rmse if available
        for name in ['linear', 'random_forest', 'xgboost', 'neural_network']:
            v = per_model.get(name, {})
            row[f'{name}_rmse'] = v.get('rmse', None)
            row[f'{name}_train_s'] = v.get('training_time', None)
            row[f'{name}_mem_mb'] = v.get('memory_usage_mb', None)

        rows.append(row)

        # advance state
        current_weights = { **new_weights }

        if args.sleep > 0:
            time.sleep(args.sleep)

    df = pd.DataFrame(rows)
    csv_path = out_dir / 'learning_curve.csv'
    df.to_csv(csv_path, index=False, encoding='utf-8-sig')
    print(f'[SIM] Saved: {csv_path}')

    # Plot RMSE over steps per model (if rmse present)
    plt.figure(figsize=(10, 6))
    for name, color, marker in [
        ('linear', 'gray', 'o'),
        ('random_forest', 'green', 's'),
        ('xgboost', 'orange', '^'),
        ('neural_network', 'purple', 'd'),
    ]:
        if df[f'{name}_rmse'].notna().any():
            plt.plot(df['step'], df[f'{name}_rmse'], label=name, linewidth=2)
    plt.xlabel('Step')
    plt.ylabel('RMSE (current sample)')
    plt.title(f'Learning Curve ({args.pattern}, steps={args.steps})')
    plt.grid(True, alpha=0.3)
    plt.legend()
    png_path = out_dir / 'learning_curve.png'
    plt.savefig(png_path, dpi=200, bbox_inches='tight')
    plt.close()
    print(f'[SIM] Saved: {png_path}')

    # Summary
    summary = {
        'server': base_url,
        'steps': args.steps,
        'pattern': args.pattern,
        'selected_counts': dict(df['selected_model'].value_counts()),
        'avg_rmse': {
            name: float(pd.to_numeric(df[f'{name}_rmse'], errors='coerce').mean())
            for name in ['linear', 'random_forest', 'xgboost', 'neural_network']
        }
    }
    with open(out_dir / 'run_summary.json', 'w', encoding='utf-8') as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
    print(f'[SIM] Saved: {out_dir / "run_summary.json"}')


if __name__ == '__main__':
    main()






