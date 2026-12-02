import { createPinia, setActivePinia } from 'pinia'
import ServiceRepository from '@/repositories/ServiceRepository'
import { useRouteIntegrityStore } from '@/services/stores/RouteIntegrityStore'
import { RouteIntegrityMetric } from '@/types/RouteIntegrityMetric'

describe('RouteIntegrityStore.getReport', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('stores the spike_trips, spike_excess_m, and mock_trips metrics reported by the API alongside the existing fields', async () => {
    const row: RouteIntegrityMetric = {
      driver_id: 'driver-1',
      total_trips: 10,
      flagged_trips: 2,
      flagged_ratio: 0.2,
      spike_trips: 3,
      spike_excess_m: 450,
      mock_trips: 1,
    }
    jest.spyOn(ServiceRepository, 'getRouteIntegrityReport').mockResolvedValue([row])

    const store = useRouteIntegrityStore()
    await store.getReport()

    expect(store.rows).toEqual([row])
  })

  it('defaults to zero rows when a driver has no spike/mock metrics (older trips, no regression)', async () => {
    const row: RouteIntegrityMetric = {
      driver_id: 'driver-2',
      total_trips: 5,
      flagged_trips: 0,
      flagged_ratio: 0,
      spike_trips: 0,
      spike_excess_m: 0,
      mock_trips: 0,
    }
    jest.spyOn(ServiceRepository, 'getRouteIntegrityReport').mockResolvedValue([row])

    const store = useRouteIntegrityStore()
    await store.getReport()

    expect(store.rows[0].spike_trips).toBe(0)
    expect(store.rows[0].spike_excess_m).toBe(0)
    expect(store.rows[0].mock_trips).toBe(0)
  })
})
