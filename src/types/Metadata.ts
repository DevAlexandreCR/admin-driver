export type Metadata = {
    arrived_at: number
    start_trip_at: number
    end_trip_at: number
    route: string
    trip_fee: number
    trip_distance: number
    trip_multiplier: number
    discount?: number
    route_quality?: {
        spikes?: number
        spike_excess_m?: number
        client?: {
            counted: number
            mock: number
            accuracy: number
            stale: number
            speed: number
            spike: number
        }
    }
}