"""One configuration: config/default.json (every tunable parameter), overridden by the ACTIVE calibration profile
(config/calibration.json, written by calibrate.py) or a NAMED profile (config/profiles/NAME.json), overridden by an
optional user file. Every load is validated; invalid values raise ConfigError before anything runs.

  python -m config                  # validate the active configuration and print it
"""
import copy
import json
import shutil
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
CALIBRATION_FILE = HERE / 'calibration.json'
PROFILES = HERE / 'profiles'


class ConfigError(ValueError):
    pass


def _merge(base, over):
    for k, v in over.items():
        if isinstance(v, dict) and isinstance(base.get(k), dict):
            _merge(base[k], v)
        else:
            base[k] = v
    return base


def profile_path(name):
    if not name or any(c in name for c in '/\\') or name.startswith('.'):
        raise ConfigError(f'bad profile name {name!r}')
    return PROFILES / f'{name}.json'


def load(user_file=None, use_calibration=True, profile=None, validate_=True):
    cfg = json.loads((HERE / 'default.json').read_text())
    if profile:
        p = profile_path(profile)
        if not p.exists():
            raise ConfigError(f'calibration profile {profile!r} not found ({p})')
        _merge(cfg, json.loads(p.read_text()))
    elif use_calibration and CALIBRATION_FILE.exists():
        _merge(cfg, json.loads(CALIBRATION_FILE.read_text()))
    if user_file:
        _merge(cfg, json.loads(Path(user_file).read_text()))
    if validate_:
        validate(cfg)
    return cfg


def with_overrides(cfg, overrides):
    return _merge(copy.deepcopy(cfg), overrides)


# ------------------------------------------------------------------ calibration profiles
def save_profile(name, data):
    PROFILES.mkdir(exist_ok=True)
    p = profile_path(name)
    p.write_text(json.dumps(data, indent=1))
    return p


def activate_profile(name):
    """Make a named profile the active calibration (the previous active one is backed up)."""
    p = profile_path(name)
    if not p.exists():
        raise ConfigError(f'profile {name!r} not found')
    backup = reset_calibration()
    shutil.copyfile(p, CALIBRATION_FILE)
    validate(load())
    return backup


def reset_calibration():
    """Back to defaults: the active calibration.json is moved to profiles/_backup-<time>.json (never deleted)."""
    if not CALIBRATION_FILE.exists():
        return None
    PROFILES.mkdir(exist_ok=True)
    stamp, n = time.strftime("%Y%m%d-%H%M%S"), 0
    b = PROFILES / f'_backup-{stamp}.json'
    while b.exists():                                  # never overwrite an earlier backup
        n += 1
        b = PROFILES / f'_backup-{stamp}-{n}.json'
    shutil.move(CALIBRATION_FILE, b)
    return b


def list_profiles():
    return sorted(p.stem for p in PROFILES.glob('*.json')) if PROFILES.exists() else []


# ------------------------------------------------------------------ validation
def _num(cfg, path, lo=None, hi=None, integer=False, allow_none=False):
    cur = cfg
    for k in path.split('.'):
        if not isinstance(cur, dict) or k not in cur:
            raise ConfigError(f'missing config value: {path}')
        cur = cur[k]
    if cur is None and allow_none:
        return
    if isinstance(cur, bool) or not isinstance(cur, (int, float)) or (integer and not isinstance(cur, int)):
        raise ConfigError(f'{path} must be a {"whole number" if integer else "number"}, got {cur!r}')
    if (lo is not None and cur < lo) or (hi is not None and cur > hi):
        raise ConfigError(f'{path} = {cur} outside [{lo}, {hi}]')


def validate(cfg):
    """Structural and range checks for every parameter the software reads. Raises ConfigError."""
    for sec in ('camera', 'detector', 'calibration', 'servo', 'tracker', 'control', 'serial', 'logging', 'simulation'):
        if not isinstance(cfg.get(sec), dict):
            raise ConfigError(f'missing config section: {sec}')
    _num(cfg, 'camera.width', 16, 8192, True); _num(cfg, 'camera.height', 16, 8192, True)
    _num(cfg, 'camera.fps', 1, 240); _num(cfg, 'camera.arrival_to_exposure_s', 0, 1)
    _num(cfg, 'camera.max_read_failures', 1, 10000, True)
    d = cfg['detector']
    if d.get('colour') not in ('green', 'red', 'blue'):
        raise ConfigError('detector.colour must be green, red or blue')
    for k, lo, hi in (('saturation_level', 1, 255), ('core_min_target', 1, 255), ('core_min_other', 0, 255),
                      ('min_core_area_px', 1, 1e6), ('max_core_area_fraction', 1e-6, 1), ('max_candidates', 1, 10000),
                      ('halo_min_dominance', 0, 255), ('min_halo_support', 0, 1), ('min_contrast', 0, 255), ('max_aspect', 1, 1000),
                      ('min_fill', 0, 1), ('faint_min_target', 0, 255), ('faint_min_dominance', 0, 255),
                      ('faint_min_peak_excess', 0, 255), ('min_confidence', 0, 1), ('roi_radius_px', 8, 10000), ('prior_sigma_px', 1, 10000)):
        _num(cfg, f'detector.{k}', lo, hi)
    for k in ('image_width', 'image_height'):
        _num(cfg, f'calibration.{k}', 16, 8192, True)
    _num(cfg, 'calibration.cx', -1, cfg['calibration']['image_width']); _num(cfg, 'calibration.cy', -1, cfg['calibration']['image_height'])
    _num(cfg, 'calibration.px_per_deg_pan', 0.1, 1000); _num(cfg, 'calibration.px_per_deg_tilt', 0.1, 1000)
    for k in ('pan_image_sign', 'tilt_image_sign'):
        if cfg['calibration'].get(k, 1) not in (1, -1):
            raise ConfigError(f'calibration.{k} must be 1 or -1')
    for k in ('aim_x', 'aim_y'):
        _num(cfg, f'calibration.{k}', -1, 8192, allow_none=True) if k in cfg['calibration'] else None
    for k in ('pan_zero_deg', 'tilt_zero_deg'):
        _num(cfg, f'calibration.{k}', -20, 20) if k in cfg['calibration'] else None
    for ax in ('pan', 'tilt'):
        s = cfg['servo'].get(ax)
        if not isinstance(s, dict):
            raise ConfigError(f'missing servo.{ax}')
        _num(cfg, f'servo.{ax}.neutral_us', 500, 2500); _num(cfg, f'servo.{ax}.us_per_deg', 0.1, 100)
        if s.get('sign') not in (1, -1):
            raise ConfigError(f'servo.{ax}.sign must be 1 or -1')
        _num(cfg, f'servo.{ax}.min_deg', -180, 0); _num(cfg, f'servo.{ax}.max_deg', 0, 180)
        if not s['min_deg'] < s['max_deg']:
            raise ConfigError(f'servo.{ax}: min_deg must be < max_deg')
    _num(cfg, 'servo.model_speed_deg_s', 0.1, 5000); _num(cfg, 'servo.model_lag_s', 0, 2); _num(cfg, 'servo.actuation_latency_s', 0, 2)
    t = cfg['tracker']
    for k, lo, hi in (('confidence_threshold', 0, 1), ('confirm_frames', 1, 100), ('confirm_radius_deg', 0, 90),
                      ('confirm_window_s', 0, 10), ('predict_timeout_s', 0, 10), ('max_predict_sigma_deg', 0, 90),
                      ('reacquire_timeout_s', 0, 600), ('reacquire_gate_deg', 0, 180), ('max_target_rate_deg_s', 0, 10000),
                      ('gate_margin_deg', 0, 90), ('mahalanobis_gate', 0, 1e6), ('tau_a_s', 1e-3, 100), ('sigma_a_deg_s2', 0, 1e6),
                      ('meas_sigma_deg', 1e-6, 90), ('lead_fraction', 0, 2), ('lead_min_speed_deg_s', 0, 1e4),
                      ('search_sweep_rate_deg_s', 0, 1000)):
        _num(cfg, f'tracker.{k}', lo, hi)
    _num(cfg, 'tracker.prediction_horizon_s', 0, 2, allow_none=True)
    if t.get('search_mode') not in ('hold', 'sweep'):
        raise ConfigError('tracker.search_mode must be hold or sweep')
    if t.get('mode', 'baseline') not in ('baseline', 'darkhorse'):
        raise ConfigError('tracker.mode must be baseline or darkhorse')
    if t.get('mode') == 'darkhorse' or 'darkhorse' in cfg:
        dh = cfg.get('darkhorse')
        if not isinstance(dh, dict):
            raise ConfigError('missing config section: darkhorse')
        if dh.get('search_mode') not in ('hold', 'spiral', 'hybrid', 'lawnmower', 'auto'):
            raise ConfigError('darkhorse.search_mode must be hold, spiral, hybrid, lawnmower or auto')
        _num(cfg, 'darkhorse.search_rate_deg_s', 1, 200); _num(cfg, 'darkhorse.search_max_passes', 1, 20, True)
        if not isinstance(dh.get('coast_motion', False), bool):
            raise ConfigError('darkhorse.coast_motion must be true or false')
        _num(cfg, 'darkhorse.spot_px', 1, 200); _num(cfg, 'darkhorse.reply_timeout_s', 0.01, 5); _num(cfg, 'darkhorse.start_timeout_s', 0.5, 60)
    for k, lo, hi in (('loop_rate_hz', 1, 1000), ('command_rate_hz', 0.5, 200), ('kp', 0, 5), ('kv', 0, 5), ('deadband_deg', 0, 20),
                      ('max_step_deg', 0.01, 90), ('max_rate_deg_s', 0.1, 5000)):
        _num(cfg, f'control.{k}', lo, hi)
    sr = cfg['serial']
    if sr.get('protocol') not in ('codex', 'legacy', 'cardboard'):
        raise ConfigError('serial.protocol must be codex, legacy or cardboard')
    _num(cfg, 'serial.baud', 1200, 5_000_000, True); _num(cfg, 'serial.reply_timeout_s', 0.001, 10)
    _num(cfg, 'serial.codex_reply_timeout_s', 0.001, 10); _num(cfg, 'serial.max_consecutive_failures', 1, 100, True)
    sim = cfg['simulation']
    for k, lo, hi in (('width', 16, 8192), ('height', 16, 8192), ('hfov_deg', 1, 179), ('fps', 1, 1000), ('latency_s', 0, 5),
                      ('latency_jitter_s', 0, 1), ('exposure_s', 0, 1), ('noise_sigma', 0, 255), ('seed', 0, 2**31)):
        _num(cfg, f'simulation.{k}', lo, hi)
    for k, lo, hi in (('speed_deg_s', 0.1, 5000), ('lag_s', 1e-4, 5), ('dead_time_s', 0, 5), ('backlash_deg', 0, 30), ('deadband_deg', 0, 30)):
        _num(cfg, f'simulation.servo.{k}', lo, hi)
    for ax in ('PAN', 'TILT'):
        v = sim.get('firmware_profile', {}).get(ax)
        if not (isinstance(v, list) and len(v) == 6 and all(isinstance(x, int) for x in v)):
            raise ConfigError(f'simulation.firmware_profile.{ax} must be 6 integers (neutral_us, slope_x100, min_cd, max_cd, rate_cd_s, direction)')
    return cfg


def main():
    c = load()
    print(json.dumps({k: v for k, v in c.items() if not k.startswith('_')}, indent=1))
    print('\nconfiguration valid; active calibration:', CALIBRATION_FILE if CALIBRATION_FILE.exists() else 'none (defaults)',
          '| profiles:', list_profiles())
