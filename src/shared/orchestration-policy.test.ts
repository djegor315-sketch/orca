import { describe, expect, it } from 'vitest'
import { DEFAULT_ORCHESTRATION_POLICY, normalizeOrchestrationPolicy } from './orchestration-policy'

describe('normalizeOrchestrationPolicy', () => {
  it('uses balanced defaults for missing settings', () => {
    expect(normalizeOrchestrationPolicy()).toEqual(DEFAULT_ORCHESTRATION_POLICY)
    expect(DEFAULT_ORCHESTRATION_POLICY).toEqual({
      enabled: true,
      baseConcurrency: 3,
      burstConcurrency: 5
    })
  })

  it('clamps base concurrency to the supported range', () => {
    expect(normalizeOrchestrationPolicy({ baseConcurrency: 0 }).baseConcurrency).toBe(1)
    expect(normalizeOrchestrationPolicy({ baseConcurrency: 20 }).baseConcurrency).toBe(5)
  })

  it('keeps burst concurrency between base and six', () => {
    expect(
      normalizeOrchestrationPolicy({ baseConcurrency: 4, burstConcurrency: 2 }).burstConcurrency
    ).toBe(4)
    expect(normalizeOrchestrationPolicy({ burstConcurrency: 20 }).burstConcurrency).toBe(6)
  })

  it('preserves valid values and the disabled state', () => {
    expect(
      normalizeOrchestrationPolicy({
        enabled: false,
        baseConcurrency: 2,
        burstConcurrency: 4
      })
    ).toEqual({ enabled: false, baseConcurrency: 2, burstConcurrency: 4 })
  })
})
