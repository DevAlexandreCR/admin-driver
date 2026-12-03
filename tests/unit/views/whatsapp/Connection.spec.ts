import { flushPromises, shallowMount, VueWrapper } from '@vue/test-utils'
import Connection from '@/views/whatsapp/Connection.vue'
import router from '@/router'
import i18n from '@/plugins/i18n'
import { openServer, socket } from '../../../testSetup'
import waitForExpect from 'wait-for-expect'
import { WhatsApp } from '@/services/gordaApi/constants/WhatsApp'
import { useWpClientsStore } from "@/services/stores/WpClientStore"
import { nextTick } from "vue"
import { WpClient } from "@/types/WpClient"
import SettingsRepository from "@/repositories/SettingsRepository"
import Swal from "sweetalert2"
import { WhatsappServices } from "@/constants/WhatsappServices"
import WhatsAppClient from "@/services/gordaApi/WhatsAppClient"

describe('Connection.vue', () => {
  let wrapper: VueWrapper<any>
  const client: WpClient = {
    id: '3103794656',
    alias: 'Principal',
    full: false,
    wpNotifications: false,
    chatBot: false,
    assistant: false,
    agentInTrip: false,
    service: WhatsappServices.OFFICIAL
  }

  beforeEach(async () => {
    const wpClient = useWpClientsStore()
    wpClient.clients = {
      3103794656: client
    }
    wrapper = shallowMount(Connection,
      {
        attachTo: '#root',
        props: {
          client: client
        },
        global: {
          plugins: [router, i18n]
        }
      })
    await router.isReady()
  })

  beforeAll((done) => {
    openServer(done)
  }, 10000)

  afterAll((done) => {
    socket.close(done)
  }, 10000)

  test('an user cannot delete a wp-client when error', async () => {
    const swal = jest.spyOn(Swal, 'fire')
    SettingsRepository.deleteClient = jest.fn().mockRejectedValue(new Error('new error'))
    await nextTick()
    wrapper.vm.deleteWpClient()
    await nextTick()
    await flushPromises()
    await waitForExpect(() => {
      expect(swal).toBeCalled()
      expect(SettingsRepository.deleteClient).rejects.toThrow('new error')
    })
  }, 10000)

  test('connected var is initialized when mounted', async () => {
    await nextTick()
    expect(wrapper.get('.wpc-alias').text()).toMatch('Principal')
    expect(wrapper.find('.wpc-icon-btn--delete').exists()).toBeTruthy()
    expect(wrapper.find('.wpc-primary-btn').exists()).toBeTruthy()
    expect(wrapper.vm.connected).toBeFalsy()
  })

  test('chat button opens in a new tab', async () => {
    wrapper.vm.connected = true
    await nextTick()
    const chatLink = wrapper.find('a.wpc-chat-pill')

    expect(chatLink.exists()).toBeTruthy()
    expect(chatLink.attributes('href')).toContain('/whatsapp/chat/3103794656/')
    expect(chatLink.attributes('target')).toBe('_blank')
    expect(chatLink.attributes('rel')).toBe('noopener noreferrer')
  })

  test('it must throw event when click buttons', async () => {
    wrapper.vm.auth()
    await nextTick()
    expect(wrapper.vm.qr).toBeNull()
    expect(wrapper.vm.connecting).toBeTruthy()
  })

  test('set qr when io emit event qr', async () => {
    socket.emit(WhatsApp.EVENT_QR_CODE, 'fake-qr')
    await nextTick()
    await waitForExpect(() => {
      expect(wrapper.vm.connecting).toBeFalsy()
      expect(wrapper.vm.qr).toBe('fake-qr')
    })
  })

  test('requestState is called on mount to re-query the real connection state', async () => {
    const spy = jest.spyOn(WhatsAppClient.prototype, 'requestState')
    const freshWrapper = shallowMount(Connection,
      {
        attachTo: '#root',
        props: {
          client: client
        },
        global: {
          plugins: [router, i18n]
        }
      })
    await nextTick()
    expect(spy).toBeCalled()
    spy.mockRestore()
    freshWrapper.unmount()
  })

  test('an user can delete a wp-client', async () => {
    const fn = jest.spyOn(wrapper.vm.wpClient, 'destroy')
    SettingsRepository.deleteClient = jest.fn().mockResolvedValue(null)
    wrapper.vm.deleteWpClient()
    await nextTick()
    expect(fn).toBeCalled()
  }, 10000)

  function findAgentInTripInput(target: VueWrapper<any>) {
    const rows = target.findAll('.wpc-toggle-row')
    const row = rows.find((r) => r.find('.wpc-toggle-label').text() === i18n.global.t('common.settings.agentInTrip'))
    return row?.find('input.form-check-input')
  }

  test('agent-in-trip checkbox is disabled while chatBot is off, even when connected', async () => {
    wrapper.vm.connected = true
    await nextTick()

    const input = findAgentInTripInput(wrapper)
    expect(input?.exists()).toBeTruthy()
    expect(input?.attributes('disabled')).toBeDefined()
  })

  test('agent-in-trip checkbox is enabled and calls enableAgentInTrip when chatBot is on and connected', async () => {
    const chatBotClient: WpClient = { ...client, id: '3103794999', chatBot: true, agentInTrip: false }
    const wpClientStore = useWpClientsStore()
    wpClientStore.clients[chatBotClient.id] = chatBotClient
    const freshWrapper: VueWrapper<any> = shallowMount(Connection, {
      attachTo: '#root',
      props: {
        client: chatBotClient
      },
      global: {
        plugins: [router, i18n]
      }
    })
    await nextTick()
    freshWrapper.vm.connected = true
    await nextTick()

    SettingsRepository.enableAgentInTrip = jest.fn().mockResolvedValue(undefined)
    const input = findAgentInTripInput(freshWrapper)
    expect(input?.attributes('disabled')).toBeUndefined()

    await input?.trigger('click')
    await flushPromises()

    expect(SettingsRepository.enableAgentInTrip).toBeCalledWith(chatBotClient.id, true)
    freshWrapper.unmount()
  })
})
