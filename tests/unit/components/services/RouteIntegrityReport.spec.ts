import { mount, VueWrapper, flushPromises } from '@vue/test-utils'
import RouteIntegrityReport from '@/components/services/RouteIntegrityReport.vue'
import i18n from '@/plugins/i18n'
import ServiceRepository from '@/repositories/ServiceRepository'
import { useDriversStore } from '@/services/stores/DriversStore'
import { useServicesStore } from '@/services/stores/ServiceStore'
import Driver from '@/models/Driver'
import DriverMock from '../../../mocks/entities/DriverMock'
import ServiceMock from '../../../mocks/entities/ServiceMock'
import Service from '@/models/Service'
import { ServiceList } from '@/models/ServiceList'
import { RouteIntegrityMetric } from '@/types/RouteIntegrityMetric'
import ServicesTable from '@/components/services/ServicesTable.vue'
import ShowServiceModal from '@/components/services/ShowServiceModal.vue'
import { useRouteIntegrityStore } from '@/services/stores/RouteIntegrityStore'

describe('RouteIntegrityReport.vue', () => {
  let wrapper: VueWrapper<any>

  const options = {
    attachTo: '#root',
    global: {
      plugins: [i18n],
      provide: {
        appName: 'test',
      },
    },
  }

  beforeEach(() => {
    const driversStore = useDriversStore()
    driversStore.drivers.splice(0)
    driversStore.drivers.push(Object.assign(new Driver(), DriverMock))

    // RouteIntegrityStore is a Pinia singleton shared across tests (tests/testSetup.ts
    // creates one pinia instance for the whole suite), so reset it explicitly: otherwise
    // RouteIntegrityReport.vue's onBeforeMount guard (`if (!rows.value.length ...)`) would
    // skip fetching and the test would silently assert on the previous test's leftover rows.
    const routeIntegrityStore = useRouteIntegrityStore()
    routeIntegrityStore.rows.splice(0)
    routeIntegrityStore.loading = false

    ServiceRepository.getRouteIntegrityReport = jest.fn().mockResolvedValue([])
    ServiceRepository.getHistoryPage = jest.fn().mockResolvedValue({
      services: [],
      totalCount: 0,
      terminatedCount: 0,
      canceledCount: 0,
    })
  })

  it('loads the report through ServiceRepository.getRouteIntegrityReport for the selected date range and renders driver name, totals, and flagged count', async () => {
    const row: RouteIntegrityMetric = {
      driver_id: DriverMock.id,
      total_trips: 10,
      flagged_trips: 7,
      flagged_ratio: 0.7,
      spike_trips: 0,
      spike_excess_m: 0,
      mock_trips: 0,
    }
    ServiceRepository.getRouteIntegrityReport = jest.fn().mockResolvedValue([row])

    wrapper = mount(RouteIntegrityReport, options)
    await flushPromises()

    expect(ServiceRepository.getRouteIntegrityReport).toHaveBeenCalledTimes(1)
    const callArg = (ServiceRepository.getRouteIntegrityReport as jest.Mock).mock.calls[0][0]
    expect(typeof callArg.from).toBe('number')
    expect(typeof callArg.to).toBe('number')
    expect(callArg.from).toBeLessThanOrEqual(callArg.to)

    expect(wrapper.text()).toContain(DriverMock.name)
    expect(wrapper.find('.gorda-route-integrity__row').exists()).toBe(true)
    const cells = wrapper.findAll('.gorda-route-integrity__row td')
    expect(cells[0].text()).toBe(DriverMock.name)
    expect(cells[1].text()).toBe('10')
    expect(cells[2].text()).toBe('7')
  })

  it('renders a flagged_ratio float in [0,1] as a percentage without a 100x mismatch', async () => {
    const row: RouteIntegrityMetric = {
      driver_id: DriverMock.id,
      total_trips: 10,
      flagged_trips: 7,
      flagged_ratio: 0.7,
      spike_trips: 0,
      spike_excess_m: 0,
      mock_trips: 0,
    }
    ServiceRepository.getRouteIntegrityReport = jest.fn().mockResolvedValue([row])

    wrapper = mount(RouteIntegrityReport, options)
    await flushPromises()

    expect(wrapper.vm.formatRatio(0.7)).toBe('70%')
    expect(wrapper.find('.gorda-route-integrity__ratio-badge').text()).toBe('70%')
    expect(wrapper.text()).not.toContain('7000%')
    expect(wrapper.text()).not.toContain('0.7%')
  })

  it('REGRESSION (design.md Decision 3): drilling into a driver row does not mutate ServiceStore history state', async () => {
    const servicesStore = useServicesStore()
    const existingService = Object.assign(new ServiceList(), new ServiceMock())
    servicesStore.history.splice(0)
    servicesStore.history.push(existingService)
    servicesStore.pagination.currentPage = 3
    servicesStore.pagination.perPage = 20
    servicesStore.pagination.totalCount = 42
    servicesStore.pagination.cursor = { id: 'history-cursor', created: 12345 }
    servicesStore.filter.driverId = 'another-driver-id'
    servicesStore.filter.clientId = 'another-client-id'
    servicesStore.filter.from = '2026-01-01'
    servicesStore.filter.to = '2026-01-31'
    servicesStore.currentCursor.id = 'unrelated-cursor'
    servicesStore.currentCursor.created = 999

    const historySnapshot = JSON.parse(JSON.stringify(servicesStore.history))
    const paginationSnapshot = JSON.parse(JSON.stringify(servicesStore.pagination))
    const filterSnapshot = JSON.parse(JSON.stringify(servicesStore.filter))
    const cursorSnapshot = JSON.parse(JSON.stringify(servicesStore.currentCursor))

    const getHistoryServicesSpy = jest.spyOn(servicesStore, 'getHistoryServices')

    const row: RouteIntegrityMetric = {
      driver_id: DriverMock.id,
      total_trips: 5,
      flagged_trips: 5,
      flagged_ratio: 1,
      spike_trips: 0,
      spike_excess_m: 0,
      mock_trips: 0,
    }
    ServiceRepository.getRouteIntegrityReport = jest.fn().mockResolvedValue([row])
    const drillDownService = Object.assign(new Service(), new ServiceMock())
    ServiceRepository.getHistoryPage = jest.fn().mockResolvedValue({
      services: [drillDownService],
      totalCount: 1,
      terminatedCount: 1,
      canceledCount: 0,
    })

    wrapper = mount(RouteIntegrityReport, options)
    await flushPromises()

    const driverRow = wrapper.find('.gorda-route-integrity__row')
    expect(driverRow.exists()).toBe(true)
    await driverRow.trigger('click')
    await flushPromises()

    expect(ServiceRepository.getHistoryPage).toHaveBeenCalledTimes(1)
    const drillDownCallArg = (ServiceRepository.getHistoryPage as jest.Mock).mock.calls[0][0]
    expect(drillDownCallArg.routeIntegrity).toBe('flagged')
    expect(drillDownCallArg.driverId).toBe(DriverMock.id)

    expect(getHistoryServicesSpy).not.toHaveBeenCalled()
    expect(JSON.parse(JSON.stringify(servicesStore.history))).toEqual(historySnapshot)
    expect(JSON.parse(JSON.stringify(servicesStore.pagination))).toEqual(paginationSnapshot)
    expect(JSON.parse(JSON.stringify(servicesStore.filter))).toEqual(filterSnapshot)
    expect(JSON.parse(JSON.stringify(servicesStore.currentCursor))).toEqual(cursorSnapshot)
  })

  it('Operator finds an inflating driver: the spike-distance order control lists the top spike driver first, default order is unchanged until activated', async () => {
    const otherDriverId = 'driver-low-spikes'
    const driversStore = useDriversStore()
    driversStore.drivers.push(
      Object.assign(new Driver(), { ...DriverMock, id: otherDriverId, name: 'Low Spike Driver' })
    )

    const lowRow: RouteIntegrityMetric = {
      driver_id: otherDriverId,
      total_trips: 10,
      flagged_trips: 1,
      flagged_ratio: 0.1,
      spike_trips: 2,
      spike_excess_m: 400,
      mock_trips: 0,
    }
    const highRow: RouteIntegrityMetric = {
      driver_id: DriverMock.id,
      total_trips: 70,
      flagged_trips: 10,
      flagged_ratio: 0.14,
      spike_trips: 58,
      spike_excess_m: 144000,
      mock_trips: 3,
    }
    // Returned with the top spike driver second, so the default-order assertion below
    // proves the report does not reorder on its own, and the sort assertion proves the
    // control is what moves it to first.
    ServiceRepository.getRouteIntegrityReport = jest.fn().mockResolvedValue([lowRow, highRow])

    wrapper = mount(RouteIntegrityReport, options)
    await flushPromises()

    // Default order: exactly as returned (unchanged from before this change).
    let rows = wrapper.findAll('.gorda-route-integrity__row')
    expect(rows).toHaveLength(2)
    expect(rows[0].findAll('td')[0].text()).toBe('Low Spike Driver')
    expect(rows[1].findAll('td')[0].text()).toBe(DriverMock.name)

    const sortButton = wrapper.find('.gorda-route-integrity__sort-btn')
    expect(sortButton.exists()).toBe(true)
    await sortButton.trigger('click')

    rows = wrapper.findAll('.gorda-route-integrity__row')
    const firstRowCells = rows[0].findAll('td')
    expect(firstRowCells[0].text()).toBe(DriverMock.name)
    expect(firstRowCells[4].text()).toBe('58')
    expect(firstRowCells[5].text()).toBe('144.0')
    expect(firstRowCells[6].text()).toBe('3')

    const secondRowCells = rows[1].findAll('td')
    expect(secondRowCells[0].text()).toBe('Low Spike Driver')
    expect(secondRowCells[4].text()).toBe('2')
    expect(secondRowCells[5].text()).toBe('0.4')
    expect(secondRowCells[6].text()).toBe('0')
  })

  it('No spikes in range: spike columns show zero and the rest of the report is unchanged', async () => {
    const row: RouteIntegrityMetric = {
      driver_id: DriverMock.id,
      total_trips: 10,
      flagged_trips: 7,
      flagged_ratio: 0.7,
      spike_trips: 0,
      spike_excess_m: 0,
      mock_trips: 0,
    }
    ServiceRepository.getRouteIntegrityReport = jest.fn().mockResolvedValue([row])

    wrapper = mount(RouteIntegrityReport, options)
    await flushPromises()

    const cells = wrapper.findAll('.gorda-route-integrity__row td')
    expect(cells[1].text()).toBe('10')
    expect(cells[2].text()).toBe('7')
    expect(cells[4].text()).toBe('0')
    expect(cells[5].text()).toBe('0.0')
    expect(cells[6].text()).toBe('0')
  })

  it('Operator inspects a trip: the spike-trips cell opens the spike list and selecting a trip opens detail', async () => {
    const row: RouteIntegrityMetric = {
      driver_id: DriverMock.id,
      total_trips: 10,
      flagged_trips: 2,
      flagged_ratio: 0.2,
      spike_trips: 5,
      spike_excess_m: 1200,
      mock_trips: 1,
    }
    ServiceRepository.getRouteIntegrityReport = jest.fn().mockResolvedValue([row])
    const drillDownService = Object.assign(new Service(), new ServiceMock())
    ServiceRepository.getHistoryPage = jest.fn().mockResolvedValue({
      services: [drillDownService],
      totalCount: 1,
      terminatedCount: 1,
      canceledCount: 0,
    })

    wrapper = mount(RouteIntegrityReport, options)
    await flushPromises()

    const spikeLink = wrapper.find('.gorda-route-integrity__spike-link')
    expect(spikeLink.exists()).toBe(true)
    await spikeLink.trigger('click')
    await flushPromises()

    expect(ServiceRepository.getHistoryPage).toHaveBeenCalledTimes(1)
    const callArg = (ServiceRepository.getHistoryPage as jest.Mock).mock.calls[0][0]
    expect(callArg.routeIntegrity).toBe('spikes')
    expect(callArg.driverId).toBe(DriverMock.id)
    expect(wrapper.text()).toContain('Spike trips')

    // Row click should not have also fired, since the cell click is not propagated.
    expect(ServiceRepository.getHistoryPage).toHaveBeenCalledTimes(1)

    await wrapper.findComponent(ServicesTable).vm.$emit('showService', drillDownService)
    await flushPromises()

    expect(wrapper.findComponent(ShowServiceModal).exists()).toBe(true)
  })

  it('Existing drill-down is preserved: clicking the row outside the spike cell still selects the flagged list', async () => {
    const row: RouteIntegrityMetric = {
      driver_id: DriverMock.id,
      total_trips: 10,
      flagged_trips: 2,
      flagged_ratio: 0.2,
      spike_trips: 5,
      spike_excess_m: 1200,
      mock_trips: 1,
    }
    ServiceRepository.getRouteIntegrityReport = jest.fn().mockResolvedValue([row])

    wrapper = mount(RouteIntegrityReport, options)
    await flushPromises()

    const driverRow = wrapper.find('.gorda-route-integrity__row')
    await driverRow.trigger('click')
    await flushPromises()

    expect(ServiceRepository.getHistoryPage).toHaveBeenCalledTimes(1)
    const callArg = (ServiceRepository.getHistoryPage as jest.Mock).mock.calls[0][0]
    expect(callArg.routeIntegrity).toBe('flagged')
    expect(wrapper.text()).toContain('Flagged services')
  })
})
