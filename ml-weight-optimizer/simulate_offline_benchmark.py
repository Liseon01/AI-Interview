"""
Offline model comparison (no server calls).

Compares learning curves (RMSE/MAE) and improvement for:
  - linear, random_forest, xgboost, neural_network

Outputs to offline_benchmark_results/:
  - learning_curves.png
  - offline_learning_comparison.csv
  - learning_history.json

Usage:
  python simulate_offline_benchmark.py --samples 200 --batch-size 10 --eval-interval 10 --noise 0.1
"""

import argparse
from pathlib import Path
import json

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

from models import (
    LinearRegressionOptimizer,
    RandomForestOptimizer,
    XGBoostOptimizer,
    NeuralNetworkOptimizer
)


def generate_synthetic_data(n_samples: int = 200, noise_level: float = 0.1, seed: int = 42):
    rng = np.random.default_rng(seed)

    # Features: 6 feedback metrics + overallRating = 7 dims
    X = rng.normal(0, 1, size=(n_samples, 7))

    # True mapping to 6 weights with some nonlinearity and noise
    W_true = rng.normal(0.3, 0.2, size=(7, 6))
    y = X @ W_true
    y = 1.0 + 0.15 * y  # around 1.0 baseline
    y += rng.normal(0, noise_level, size=y.shape)

    # clamp to [0.5, 2.0]
    y = np.clip(y, 0.5, 2.0)
    return X, y


def main():
    parser = argparse.ArgumentParser(description='Offline learning benchmark (no server)')
    parser.add_argument('--samples', type=int, default=200)
    parser.add_argument('--batch-size', type=int, default=10)
    parser.add_argument('--eval-interval', type=int, default=10)
    parser.add_argument('--noise', type=float, default=0.1)
    parser.add_argument('--output', type=str, default='offline_benchmark_results')
    parser.add_argument('--seed', type=int, default=42)

    args = parser.parse_args()

    out_dir = Path(args.output)
    out_dir.mkdir(exist_ok=True)

    # Data
    X, y = generate_synthetic_data(n_samples=args.samples, noise_level=args.noise, seed=args.seed)

    # Split test set (last 20%)
    test_start = int(0.8 * len(X))
    X_test, y_test = X[test_start:], y[test_start:]

    # Models
    models = {
        'linear': LinearRegressionOptimizer(alpha=1.0),
        'random_forest': RandomForestOptimizer(n_estimators=50, max_depth=8),
        'xgboost': XGBoostOptimizer(n_estimators=50, max_depth=5, learning_rate=0.1),
        'neural_network': NeuralNetworkOptimizer(hidden_layers=[32, 16], epochs=20)
    }

    learning_curves = {name: [] for name in models.keys()}
    per_batch_stats = {name: [] for name in models.keys()}  # capture train time/mem each batch

    n_batches = len(X) // args.batch_size
    feedback_count = 0

    for batch_idx in range(n_batches):
        start_idx = batch_idx * args.batch_size
        end_idx = min(start_idx + args.batch_size, test_start)

        # stop if we reached test start
        if start_idx >= test_start:
            break

        X_batch = X[start_idx:end_idx]
        y_batch = y[start_idx:end_idx]
        feedback_count += len(X_batch)

        # train with cumulative data up to end_idx
        X_train = X[:end_idx]
        y_train = y[:end_idx]

        for name, model in models.items():
            train_result = model.train(X_train, y_train)
            per_batch_stats[name].append({
                'batch_idx': batch_idx,
                'end_idx': int(end_idx),
                'training_time': float(train_result.get('training_time', 0.0)),
                'memory_usage_mb': float(train_result.get('memory_usage_mb', 0.0))
            })

        # evaluate
        if (feedback_count % args.eval_interval == 0) or (batch_idx == n_batches - 1):
            for name, model in models.items():
                y_pred = model.predict(X_test)
                rmse = float(np.sqrt(np.mean((y_pred - y_test) ** 2)))
                mae = float(np.mean(np.abs(y_pred - y_test)))
                # summarize recent train stats (this eval step)
                last_stat = per_batch_stats[name][-1] if per_batch_stats[name] else {'training_time': None, 'memory_usage_mb': None}
                learning_curves[name].append({
                    'feedback_count': feedback_count,
                    'rmse': rmse,
                    'mae': mae,
                    'training_time': last_stat['training_time'],
                    'memory_usage_mb': last_stat['memory_usage_mb']
                })

    # Build comparison table
    results = {}
    for name, history in learning_curves.items():
        if len(history) < 2:
            continue
        initial_rmse = history[0]['rmse']
        final_rmse = history[-1]['rmse']
        improvement_rate = (initial_rmse - final_rmse) / initial_rmse * 100 if initial_rmse else 0.0

        # convergence: first time <= 105% of final
        conv_thresh = final_rmse * 1.05
        conv_point = None
        for pt in history:
            if pt['rmse'] <= conv_thresh:
                conv_point = pt['feedback_count']
                break

        # AUC of RMSE curve (lower is better)
        xs = np.array([h['feedback_count'] for h in history], dtype=float)
        ys = np.array([h['rmse'] for h in history], dtype=float)
        auc_rmse = float(np.trapz(ys, xs)) if len(xs) > 1 else float(ys[0])

        # mean training time/memory across eval steps
        mean_train_time = float(np.nanmean([h.get('training_time') for h in history]))
        mean_mem_mb = float(np.nanmean([h.get('memory_usage_mb') for h in history]))

        results[name] = {
            'initial_rmse': float(initial_rmse),
            'final_rmse': float(final_rmse),
            'improvement_rate': float(improvement_rate),
            'convergence_point': conv_point,
            'total_feedbacks': history[-1]['feedback_count'],
            'auc_rmse': auc_rmse,
            'mean_training_time_s': mean_train_time,
            'mean_memory_mb': mean_mem_mb
        }

    rows = []
    for name, metrics in results.items():
        rows.append({
            'model': name,
            'initial_rmse': metrics['initial_rmse'],
            'final_rmse': metrics['final_rmse'],
            'improvement_rate_%': metrics['improvement_rate'],
            'convergence_point': metrics['convergence_point'],
            'total_feedbacks': metrics['total_feedbacks']
        })
    df = pd.DataFrame(rows).sort_values(by='final_rmse') if rows else pd.DataFrame()

    # Save CSV
    csv_path = out_dir / 'offline_learning_comparison.csv'
    df.to_csv(csv_path, index=False, encoding='utf-8-sig')

    # Save learning curves plot (expanded)
    plt.figure(figsize=(14, 12))
    # 1) RMSE
    plt.subplot(2, 2, 1)
    for name, history in learning_curves.items():
        if history:
            plt.plot([h['feedback_count'] for h in history], [h['rmse'] for h in history], label=name, linewidth=2)
    plt.title('Offline Learning Curve: RMSE over Feedbacks')
    plt.xlabel('Feedbacks')
    plt.ylabel('RMSE')
    plt.grid(True, alpha=0.3)
    plt.legend()
    # 2) MAE
    plt.subplot(2, 2, 2)
    for name, history in learning_curves.items():
        if history:
            plt.plot([h['feedback_count'] for h in history], [h['mae'] for h in history], label=name, linewidth=2)
    plt.title('Offline Learning Curve: MAE over Feedbacks')
    plt.xlabel('Feedbacks')
    plt.ylabel('MAE')
    plt.grid(True, alpha=0.3)
    plt.legend()
    # 3) Relative RMSE (normalized to first point)
    plt.subplot(2, 2, 3)
    for name, history in learning_curves.items():
        if history:
            rmses = np.array([h['rmse'] for h in history], dtype=float)
            base = rmses[0]
            rel = rmses / base if base else rmses
            plt.plot([h['feedback_count'] for h in history], rel, label=name, linewidth=2)
    plt.title('Relative RMSE (lower is better)')
    plt.xlabel('Feedbacks')
    plt.ylabel('RMSE / initial')
    plt.grid(True, alpha=0.3)
    plt.legend()
    # 4) Improvement rate bar chart
    plt.subplot(2, 2, 4)
    if not df.empty:
        plt.bar(df['model'], df['improvement_rate_%'], color=['gray','green','orange','purple'])
        plt.title('Improvement Rate (%)')
        plt.ylabel('%')
        for i, v in enumerate(df['improvement_rate_%']):
            plt.text(i, v, f"{v:.1f}%", ha='center', va='bottom', fontsize=9)
        plt.grid(axis='y', alpha=0.3)
    plt.tight_layout()
    png_path = out_dir / 'learning_curves.png'
    plt.savefig(png_path, dpi=300, bbox_inches='tight')
    plt.close()

    # Save history JSON
    with open(out_dir / 'learning_history.json', 'w', encoding='utf-8') as f:
        json.dump({'learning_curves': learning_curves, 'results': results, 'per_batch_stats': per_batch_stats}, f, indent=2, ensure_ascii=False)

    # Extra figures: convergence and AUC
    if not df.empty:
        # Convergence points
        plt.figure(figsize=(8, 5))
        subset = df.dropna(subset=['convergence_point'])
        if not subset.empty:
            plt.bar(subset['model'], subset['convergence_point'], color=['gray','green','orange','purple'])
            for i, v in enumerate(subset['convergence_point']):
                plt.text(i, v, f"{int(v)}", ha='center', va='bottom', fontsize=9)
            plt.title('Convergence Point (feedbacks)')
            plt.ylabel('Feedbacks to convergence')
            plt.grid(axis='y', alpha=0.3)
            conv_png = out_dir / 'convergence_points.png'
            plt.savefig(conv_png, dpi=300, bbox_inches='tight')
            plt.close()
        # AUC of RMSE
        plt.figure(figsize=(8, 5))
        if 'auc_rmse' in df.columns:
            order = df.sort_values('auc_rmse')
            plt.bar(order['model'], order['auc_rmse'], color=['gray','green','orange','purple'])
            for i, v in enumerate(order['auc_rmse']):
                plt.text(i, v, f"{v:.3f}", ha='center', va='bottom', fontsize=9)
            plt.title('AUC of RMSE (lower is better)')
            plt.ylabel('AUC(RMSE)')
            plt.grid(axis='y', alpha=0.3)
            auc_png = out_dir / 'auc_rmse.png'
            plt.savefig(auc_png, dpi=300, bbox_inches='tight')
            plt.close()

    print(f'Saved: {csv_path}')
    print(f'Saved: {png_path}')
    print(f'Saved: {out_dir / "learning_history.json"}')


if __name__ == '__main__':
    main()


