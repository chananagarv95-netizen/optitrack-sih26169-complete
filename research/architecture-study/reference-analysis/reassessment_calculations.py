"""Sensitivity calculations only. Does not regenerate reports, concepts or CAD."""
from pathlib import Path
import json
import math

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
assert ROOT == Path('/Users/garvchanana/SIH-Optical-Tracking-Phase1')
old = json.loads((ROOT / 'calculations.json').read_text())
current = json.loads((ROOT / 'Phase2-Architecture/calculations/estimates.json').read_text())
a = current['concepts'][0]
m, g, horn_span = 0.275, 9.81, 0.046
result = {
    'status': 'Analytical sensitivity examples; no selected hardware or measured performance',
    'regenerates_existing_study': False,
    'gravity_torque_max_Nm_by_perpendicular_offset_mm': {
        str(e): m * g * e / 1000 for e in [3, 10, 30]
    },
    'tilt_support': {
        'tilt_mass_kg': m,
        'horn_plane_to_CoM_along_axis_m': horn_span,
        'static_transverse_force_N': m*g,
        'cases': [{
            'hypothetical_bearing_setback_mm': s,
            'bearing_plane_to_CoM_mm': 46+s,
            'static_bending_Nm': m*g*(horn_span+s/1000),
            'chosen_3g_bending_Nm': 3*m*g*(horn_span+s/1000),
            'upper_reaction_N_if_two_simple_supports_12mm_apart': m*g*(1+(horn_span+s/1000)/0.012),
            'lower_reaction_N_if_two_simple_supports_12mm_apart': -m*g*(horn_span+s/1000)/0.012,
        } for s in [0, 5, 10]],
        'ideal_symmetric_two_support_reaction_N_each': m*g/2,
        'limits': 'Setback and 12 mm spacing are illustrative. Real two internal supports plus external idler are statically indeterminate; stiffness/alignment affect sharing. 3g is an imposed screening case, not derived from 3000 deg/s2.'
    },
    'existing_estimate_comparison': [{
        'concept': n['key'],
        'phase1A_pan_mass_g': o['pan_mass']*1000,
        'existing_phase2_pan_mass_g': n['pan_mass']*1000,
        'mass_reduction_percent': 100*(1-n['pan_mass']/o['pan_mass']),
        'phase1A_pan_I_kg_m2': o['pan_I'],
        'existing_phase2_pan_I_kg_m2': n['pan_I'],
        'neutral_pan_I_reduction_percent': 100*(1-n['pan_I']/o['pan_I']),
        'phase1A_bearings': o['bearings'],
        'existing_phase2_bearings': n['bearings_total'],
        'same_topology': n['key'] in ['A', 'B'],
    } for o, n in zip(old['concepts'], current['concepts'])],
    'pan_motor_relocation_sensitivity': {
        'mass_kg': .075, 'r_before_m': .067, 'r_after_m': .050,
        'delta_I_kg_m2': .075*(.067**2-.050**2),
        'fraction_of_current_A_neutral_pan_I': .075*(.067**2-.050**2)/a['pan_I'],
        'ideal_acceleration_ratio_same_net_torque': a['pan_I']/(a['pan_I']-.075*(.067**2-.050**2)),
        'limit': 'One isolated relocation; all other masses fixed. Packaging and changed pan-axis offsets may prevent this. Excludes actuator-reflected inertia and control limits.'
    },
    'supported_fork_motor_relocation_sensitivity': {
        'mass_kg': .075, 'r_before_m': .090, 'r_after_m': .067,
        'delta_I_kg_m2': .075*(.090**2-.067**2),
        'fraction_of_current_B_neutral_pan_I': .075*(.090**2-.067**2)/current['concepts'][1]['pan_I'],
        'ideal_acceleration_ratio_same_net_torque': current['concepts'][1]['pan_I']/(current['concepts'][1]['pan_I']-.075*(.090**2-.067**2)),
        'limit': 'Isolated mass relocation, not a resolved mounting arrangement. Retains the same four-bearing topology and excludes changed supports and reflected inertia.'
    },
    'A_to_C_support_trade': {
        'additional_pan_moving_mass_g': 1000*(current['concepts'][2]['pan_mass']-a['pan_mass']),
        'pan_mass_increase_percent': 100*(current['concepts'][2]['pan_mass']/a['pan_mass']-1),
        'neutral_pan_I_increase_percent': 100*(current['concepts'][2]['pan_I']/a['pan_I']-1),
        'limit': 'Existing allocation, not measured support benefit. Gear backlash and pan structural support remain unresolved.'
    },
    'compact_pan_support_sensitivity': {
        'applied_moment_Nm': .25,
        'couple_reaction_N_21mm_spacing': .25/.021,
        'couple_reaction_N_10mm_spacing': .25/.010,
        'limit': 'Moment-couple component only, excluding direct radial force and axial load.'
    },
    'mass_floor_for_A_C': {
        'phone_plus_one_moving_servo_g': 220+75,
        'A_other_moving_mass_g': a['pan_mass']*1000-295,
        'example_saving_g': 40,
        'example_new_total_g': a['pan_mass']*1000-40,
        'example_total_reduction_percent': 100*.040/a['pan_mass'],
        'limit': '40 g is a sensitivity target, not an accepted revised mass budget.'
    },
    'phone_sweep_lower_bound': {
        'portrait_phone_half_diagonal_in_tilt_plane_mm': math.hypot(80,4.5),
        'landscape_phone_half_diagonal_in_tilt_plane_mm': math.hypot(39,4.5),
        'limit': 'Phone alone, pivot at geometric center. Clamp, camera bump, connector and cable sweep add clearance.'
    },
    'd_orientation_check': {
        'existing_D_vs_A_tilt_I_reduction_percent': 100*(1-current['concepts'][3]['tilt_I']/a['tilt_I']),
        'existing_D_vs_A_neutral_pan_I_increase_percent': 100*(current['concepts'][3]['pan_I']/a['pan_I']-1),
    },
}
(HERE / 'REASSESSMENT_CALCULATIONS.json').write_text(json.dumps(result, indent=2)+'\n')
print(json.dumps(result, indent=2))
