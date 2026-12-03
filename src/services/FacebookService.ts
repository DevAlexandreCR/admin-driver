import serverApi, { ApiResponse } from '@/services/gordaApi/server/ServerApi'

class FacebookService {
  private readonly appId: string
  private readonly graphApiVersion: string

  constructor() {
    this.appId = process.env.VUE_APP_FACEBOOK_APP_ID || ''
    this.graphApiVersion = process.env.VUE_APP_FACEBOOK_GRAPH_API_VERSION || 'v23.0'
  }

  loadSDK(): Promise<void> {
    return new Promise((resolve, reject) => {
      if ((window as any).FB) {
        this.initSDK()
        resolve()
        return
      }

      const script = document.createElement('script')
      script.id = 'facebook-jssdk'
      script.src = 'https://connect.facebook.net/en_US/sdk.js'
      script.async = true
      script.defer = true
      script.onload = () => {
        this.initSDK()
        resolve()
      }
      script.onerror = () => reject(new Error('Failed to load Facebook SDK'))
      document.body.appendChild(script)
    })
  }

  private initSDK(): void {
    (window as any).fbAsyncInit = () => {
      (window as any).FB.init({
        appId: this.appId,
        autoLogAppEvents: true,
        xfbml: true,
        version: this.graphApiVersion
      })
      if ((window as any).FB) {
        (window as any).FB.AppEvents.logPageView()
      }
    }
  }

  launchEmbeddedSignup(configId: string): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!(window as any).FB) {
        reject(new Error('Facebook SDK not loaded'))
        return
      }

      (window as any).FB.login(
        (response: any) => {
          if (response.authResponse?.code) {
            resolve(response.authResponse.code)
          } else {
            reject(new Error('User cancelled or did not authorize'))
          }
        },
        {
          config_id: configId,
          response_type: 'code',
          override_default_response_type: true,
          extras: {
            setup: {},
            featureType: 'whatsapp_business_app_onboarding',
            sessionInfoVersion: '3'
          }
        }
      )
    })
  }

  async completeEmbeddedSignup(code: string): Promise<{ id: string; alias: string; displayPhoneNumber: string }> {
    const response = await serverApi.post<ApiResponse<{ id: string; alias: string; displayPhoneNumber: string }>>(
      '/whatsapp/embedded-signup',
      { code }
    )
    return response.data.data
  }
}

export default new FacebookService()
