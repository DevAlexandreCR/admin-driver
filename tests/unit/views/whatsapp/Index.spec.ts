import { flushPromises, mount, VueWrapper } from '@vue/test-utils'
import router from '@/router'
import i18n from '@/plugins/i18n'
import { nextTick } from "vue"
import SettingsRepository from "@/repositories/SettingsRepository"
import Index from "@/views/whatsapp/Index.vue"
import Connection from '@/views/whatsapp/Connection.vue'
import { WpClient } from "@/types/WpClient"
import waitForExpect from "wait-for-expect"
import Swal from "sweetalert2"
import { WhatsappServices } from "@/constants/WhatsappServices"

jest.mock('@/services/FacebookService', () => ({
  __esModule: true,
  default: { loadSDK: jest.fn().mockResolvedValue(undefined) },
}))
jest.mock('@/helpers/ModalHelper', () => ({ hide: jest.fn() }))

const createClientButton = 'button[data-bs-target="#create-client"]'

describe('Index.vue', () => {
  let wrapper: VueWrapper<any>
  const client: WpClient = {
    id: '3103794656',
    alias: 'Principal',
    full: false,
    wpNotifications: false,
    chatBot: false,
    assistant: false,
    agentInTrip: false,
    service: WhatsappServices.BAILEYS
  }

  beforeEach(async () => {
    SettingsRepository.getWpClients = jest.fn().mockResolvedValue({ [client.id]: client })
    wrapper = mount(Index,
      {
        attachTo: '#root',
        global: {
          plugins: [router, i18n],
          stubs: { Connection: true },
        }
      })
    await router.isReady()
    await flushPromises()
  })

  test('it must show button create when mounted', async () => {
    await nextTick()
    expect(wrapper.find(createClientButton).exists()).toBeTruthy()
    expect(wrapper.getComponent(Connection).props('client')).toMatchObject({ alias: 'Principal', id: '3103794656' })
  })

  test('it must change to camelcase the alias when writing', async () => {
    await nextTick()
    await wrapper.get(createClientButton).trigger('click')
    const input = wrapper.find('input[name="alias"]')
    await input.setValue('name')
    await nextTick()
    expect(wrapper.vm.newClient.alias).toMatch('Name')
  })

  test('it must create a new Client', async () => {
    SettingsRepository.createClient = jest.fn().mockResolvedValue(null)
    SettingsRepository.deleteClient = jest.fn().mockResolvedValue(null)
    await nextTick()
    await wrapper.get(createClientButton).trigger('click')
    const inputAlias = wrapper.find('input[name="alias"]')
    await inputAlias.setValue('name')
    const inputPhone = wrapper.find('input[name="id"]')
    await inputPhone.setValue('3100000000')
    await wrapper.find('.btn-info').trigger('click')
    await wrapper.find('form').trigger('submit')
    await nextTick()
    await flushPromises()
    await waitForExpect(() => {
      expect(SettingsRepository.createClient).toBeCalled()
      expect(wrapper.findAllComponents(Connection).map(row => row.props('client')))
        .toContainEqual(expect.objectContaining({ alias: 'Name', id: '3100000000' }))
    })
  }, 10000)

  test('it must fail when create a new Client', async () => {
    const swal = jest.spyOn(Swal, 'fire')
    SettingsRepository.deleteClient = jest.fn().mockResolvedValue(null)
    SettingsRepository.createClient = jest.fn().mockRejectedValue(new Error('new error'))
    await nextTick()
    await wrapper.get(createClientButton).trigger('click')
    const inputAlias = wrapper.find('input[name="alias"]')
    await inputAlias.setValue('name')
    const inputPhone = wrapper.find('input[name="id"]')
    await inputPhone.setValue('3100000000')
    await wrapper.find('form').trigger('submit')
    await wrapper.vm.$nextTick()
    await flushPromises()
    await waitForExpect(() => {
      expect(swal).toBeCalled()
      expect(SettingsRepository.createClient).toHaveBeenCalled()
      expect(wrapper.findAllComponents(Connection).map(row => row.props('client'))).toEqual([client])
    })
  })
})
