"""Charts for the SIH26169 idea deck. Every number comes from a project evidence file (named next to each chart).
  .venv/bin/python charts.py   (run from SIH-PPT-2026/, writes assets/*.png)"""
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

BLUE, NAVY, GREY, ORANGE, GREEN, RED = '#0070C0', '#0B2545', '#A7B1BC', '#F28C28', '#2E9D44', '#D64545'
plt.rcParams.update({'font.family': 'Arial', 'font.size': 11, 'axes.edgecolor': '#C9D1D9', 'axes.linewidth': 0.8,
                     'axes.spines.top': False, 'axes.spines.right': False, 'xtick.color': '#3B4652', 'ytick.color': '#3B4652',
                     'axes.labelcolor': '#3B4652', 'savefig.dpi': 300, 'savefig.bbox': 'tight', 'savefig.pad_inches': 0.04})
OUT = 'assets/'


def jitter():
    """docs/darkhorse-tier1/DARKHORSE_IMPLEMENTATION_REPORT.md, DIST table: accepted true detections vs camera jitter."""
    lv = ['0', '±5', '±10']
    base, adapt = [100, 61, 33], [100, 100, 100]
    x = np.arange(3); w = 0.36
    fig, ax = plt.subplots(figsize=(5.6, 2.35))
    b1 = ax.bar(x - w / 2, base, w, color=GREY, label='Baseline tracker')
    b2 = ax.bar(x + w / 2, adapt, w, color=BLUE, label='Adaptive Tracker')
    for bars in (b1, b2):
        for r in bars:
            ax.text(r.get_x() + r.get_width() / 2, r.get_height() + 2, f'{r.get_height():.0f}%', ha='center', va='bottom', fontsize=10,
                    color=NAVY if bars is b2 else '#5B6670', fontweight='bold' if bars is b2 else 'normal')
    ax.set_xticks(x, [f'{v} px/frame' for v in lv]); ax.set_ylim(0, 118); ax.set_yticks([0, 50, 100], ['0', '50%', '100%'])
    ax.set_xlabel('camera jitter (PS disturbance)', fontsize=10)
    ax.legend(frameon=False, fontsize=9.5, loc='lower left', ncol=2, bbox_to_anchor=(0, 1.0))
    fig.savefig(OUT + 'chart_jitter.png', transparent=True); plt.close(fig)


def recovery():
    """Same report, occlusion table: 1 s occlusion reacquired within 1 s (pass %), recovery after reappearance (2 s outage)."""
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(4.6, 2.2), gridspec_kw={'wspace': 0.65})
    for ax, vals, title, fmt, lim in ((a1, (0, 100), 'Reacquired ≤ 1 s\n(1 s occlusion)', '{:.0f}%', 118),
                                      (a2, (0.57, 0.03), 'Relock after beacon\nreturns (2 s outage)', '{:.2f} s', 0.72)):
        bars = ax.bar([0, 1], vals, 0.6, color=[GREY, BLUE])
        for r, v in zip(bars, vals):
            ax.text(r.get_x() + r.get_width() / 2, v + lim * 0.03, fmt.format(v), ha='center', va='bottom', fontsize=10.5,
                    fontweight='bold', color=NAVY if r is bars[1] else '#5B6670')
        ax.set_xticks([0, 1], ['Baseline', 'Adaptive']); ax.set_ylim(0, lim); ax.set_yticks([])
        ax.spines['left'].set_visible(False); ax.set_title(title, fontsize=10, color=NAVY, pad=4)
    fig.savefig(OUT + 'chart_recovery.png', transparent=True); plt.close(fig)


def hardware():
    """MEASURED on the final 3D gimbal: runs/phone-20261004-201629 (hand-held red laser, closed loop, 242-248 s)."""
    t = pd.read_csv('../OPTITRACK-FINAL-GIMBAL/software/runs/phone-20261004-201629/telemetry.csv')
    t['s'] = t.timestamp - t.timestamp.iloc[0]
    w = t[(t.s >= 242) & (t.s <= 248)].copy(); w['s'] -= 242
    det = w.detected == 1
    laser = (w.tilt_command + w.err_tilt_deg).where(det)
    fig, ax = plt.subplots(figsize=(4.6, 2.4))
    ax.plot(w.s, laser, color=ORANGE, lw=1.6, label='laser direction (from camera)')
    ax.plot(w.s, w.tilt_command, color=BLUE, lw=1.8, label='gimbal tilt (commanded)')
    e = np.hypot(w.err_pan_deg, w.err_tilt_deg)[det]
    ax.set_xlabel('time (s) — real 3D-printed gimbal, hand-held laser', fontsize=9.5); ax.set_ylabel('tilt (deg)', fontsize=9.5)
    ax.legend(frameon=False, fontsize=9, loc='lower left', ncol=2, bbox_to_anchor=(0, 1.0))
    ax.text(0.99, 0.04, f'median pointing error {e.median():.1f}°', transform=ax.transAxes, ha='right', fontsize=9.5, color=NAVY, fontweight='bold')
    fig.savefig(OUT + 'chart_hardware.png', transparent=True); plt.close(fig)
    return float(e.median())


def latency():
    """MEASURED on the final gimbal (runs/phone-20261004-181351 summary + serial log): where the loop time goes."""
    parts = [('Phone camera → Mac (scrcpy)', 120, ORANGE), ('Detection + Adaptive Tracker', 1.5, GREEN), ('Serial command (background thread)', 27, BLUE)]
    fig, ax = plt.subplots(figsize=(4.6, 1.15)); left = 0
    for name, v, c in parts:
        ax.barh(0, v, left=left, color=c, height=0.5)
        ax.text(left + v / 2, 0.42, f'{v:g} ms', ha='center', va='bottom', fontsize=9, color=NAVY)
        left += v
    ax.set_yticks([]); ax.set_xlim(0, left * 1.02); ax.spines['left'].set_visible(False); ax.set_xlabel('ms per loop', fontsize=9)
    ax.legend([plt.Rectangle((0, 0), 1, 1, color=c) for _, _, c in parts], [n for n, _, _ in parts], frameon=False, fontsize=8,
              ncol=3, loc='upper left', bbox_to_anchor=(0, -0.55))
    fig.savefig(OUT + 'chart_latency.png', transparent=True); plt.close(fig)


if __name__ == '__main__':
    jitter(); recovery(); latency()
    print('hardware median error', round(hardware(), 2))
