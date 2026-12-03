export type RouteIntegrityFilter = 'flagged' | 'spikes'

export type RouteIntegrityMetric = {
  driver_id: string
  total_trips: number
  flagged_trips: number
  flagged_ratio: number
  spike_trips: number
  spike_excess_m: number
  mock_trips: number
}
