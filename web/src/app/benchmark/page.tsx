import type { Metadata } from 'next';
import BenchmarkLab from '@/components/benchmark/BenchmarkLab';

export const metadata: Metadata = {
  title: 'OptiTrack | Benchmark Lab — PS BENCHMARK (SIH26169 Benchmark Performance-2)',
  description: 'Feed the supplied benchmark MP4 straight to the coarse-pointing tracker (PTZ bypassed): frame-exact analysis, measured metrics, PS compliance and a one-click report.',
};

export default function BenchmarkPage() {
  return <BenchmarkLab />;
}
