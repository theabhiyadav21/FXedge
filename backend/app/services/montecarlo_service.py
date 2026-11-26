import numpy as np

PERCENTILES = (5, 25, 50, 75, 95)


def simulate(
    r_values: list[float],
    starting_balance: float,
    risk_percent: float,
    simulations: int,
    trades_per_simulation: int,
    seed: int | None = None,
) -> dict:
    rng = np.random.default_rng(seed)
    sample = rng.choice(np.asarray(r_values, dtype=float), size=(simulations, trades_per_simulation), replace=True)
    risk_fraction = risk_percent / 100.0
    growth = 1.0 + sample * risk_fraction
    growth = np.clip(growth, 0.0, None)
    paths = starting_balance * np.cumprod(growth, axis=1)
    paths = np.hstack([np.full((simulations, 1), starting_balance), paths])

    finals = paths[:, -1]
    peaks = np.maximum.accumulate(paths, axis=1)
    drawdowns = (paths - peaks) / peaks
    max_dd = drawdowns.min(axis=1)

    percentiles_over_time = {
        f"p{p}": np.percentile(paths, p, axis=0).round(2).tolist() for p in PERCENTILES
    }
    sample_indices = rng.choice(simulations, size=min(40, simulations), replace=False)
    sample_paths = [paths[i].round(2).tolist() for i in sample_indices]

    median_final = float(np.median(finals))
    return {
        "starting_balance": round(starting_balance, 2),
        "risk_percent": risk_percent,
        "simulations": simulations,
        "trades_per_simulation": trades_per_simulation,
        "paths_sampled": len(sample_paths),
        "expected_final": round(float(finals.mean()), 2),
        "median_final": round(median_final, 2),
        "p5_final": round(float(np.percentile(finals, 5)), 2),
        "p95_final": round(float(np.percentile(finals, 95)), 2),
        "best_final": round(float(finals.max()), 2),
        "worst_final": round(float(finals.min()), 2),
        "prob_profit": round(float((finals > starting_balance).mean()), 4),
        "prob_double": round(float((finals >= starting_balance * 2).mean()), 4),
        "ruin_probability": round(float((paths.min(axis=1) <= starting_balance * 0.5).mean()), 4),
        "median_max_drawdown": round(float(np.median(max_dd)) * 100, 2),
        "worst_max_drawdown": round(float(max_dd.min()) * 100, 2),
        "median_return_percent": round((median_final / starting_balance - 1) * 100, 2),
        "percentiles": [{"p": p, "values": percentiles_over_time[f"p{p}"]} for p in PERCENTILES],
        "sample_paths": sample_paths,
    }
