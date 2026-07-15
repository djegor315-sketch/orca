import type { OrchestrationPolicy } from './types'

export const DEFAULT_ORCHESTRATION_POLICY: OrchestrationPolicy = {
  enabled: true,
  baseConcurrency: 3,
  burstConcurrency: 5
}

function clampInteger(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback
  }
  return Math.max(min, Math.min(max, Math.round(value)))
}

export function normalizeOrchestrationPolicy(
  value?: Partial<OrchestrationPolicy> | null
): OrchestrationPolicy {
  const baseConcurrency = clampInteger(
    value?.baseConcurrency,
    DEFAULT_ORCHESTRATION_POLICY.baseConcurrency,
    1,
    5
  )
  return {
    enabled: value?.enabled ?? DEFAULT_ORCHESTRATION_POLICY.enabled,
    baseConcurrency,
    burstConcurrency: clampInteger(
      value?.burstConcurrency,
      DEFAULT_ORCHESTRATION_POLICY.burstConcurrency,
      baseConcurrency,
      6
    )
  }
}
