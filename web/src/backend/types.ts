import type { RunConfig, RunStatus } from './schema';
import type { Sample } from '../lib/fsoc-scout/metrics';
import type { PerformanceLog } from '../lib/fsoc-scout/metrics';
export type Metrics = ReturnType<PerformanceLog['summary']>;
export interface Telemetry extends Sample {
  frame_input?: { frame_index: number; source_timestamp_s: number; duration_s: number; width: number; height: number };
  reference?: import('../lib/fsoc-scout/reference-scoring').CentroidReference;
  disturbance_input?: Record<string, unknown>;
  actuation?: import('../sim/actuator').Actuation | null;
  scene?: import('../sim/types').FSOCFrame['scene'];
  video?: import('../lib/fsoc-scout/video-observation').VideoObservation;
  /** Present only while ml_mode is shadow/active. Observation only. */
  ml?: import('./ml-shadow').MlFrameRecord;
  frame: number; timestamp: number; target_detected: boolean;
  centroid_x: number | null; centroid_y: number | null;
  estimated_x: number | null; estimated_y: number | null;
  pixel_error: number | null; azimuth_error_deg: number | null; elevation_error_deg: number | null;
  pan_deg: number; tilt_deg: number; pan_rate_deg_s: number; tilt_rate_deg_s: number;
  tracking_state: string; lock_state: boolean; acquisition_time_s: number | null; fps: number | null;
}
export interface Preview { width: number; height: number; source_width: number; source_height: number; grayBase64: string; frame: number; rgbBase64?: string; }
export interface RunRecord {
  run_id: string; status: RunStatus; mode: RunConfig['mode']; configuration: RunConfig;
  created_at: string; queued_at: string | null; started_at: string | null; ended_at: string | null;
  config_hash: string; engine_version: string; error: { code: string; message: string } | null;
  metrics: Metrics | null; latest: Telemetry | null; progress: number; source: Record<string, unknown>;
  report_ready: boolean; stop_requested: boolean;
  reference_scoring?: import('../lib/fsoc-scout/reference-scoring').ReferenceScore;
  software_build?: {source_sha256:string;compiled_sha256:string;node:string};
}
export interface WorkerInput { run: RunRecord; directory: string; videoPath?: string; }
export type WorkerMessage =
  | { type: 'ready' }
  | { type: 'source'; source: Record<string, unknown> }
  | { type: 'batch'; rows: Telemetry[]; metrics: Metrics; preview: Preview; progress: number }
  | { type: 'done'; status: 'COMPLETED' | 'STOPPED' | 'FAILED'; metrics: Metrics; reference_scoring?: import('../lib/fsoc-scout/reference-scoring').ReferenceScore; error?: string };
