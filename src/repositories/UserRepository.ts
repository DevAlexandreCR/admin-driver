import { UserInterface } from '@/types/UserInterface'
import User from '@/models/User'
import { UserRequestType } from '@/types/UserRequestType'
import { AxiosError, AxiosResponse } from 'axios'
import { UserResponse } from '@/types/UserResponse'
import serverApi, { ApiResponse } from '@/services/gordaApi/server/ServerApi'

class UserRepository {
  private readonly base_url = process.env.VUE_APP_GORDA_API_URL

  async getUser(id: string): Promise<User> {
    const response = await serverApi.get<ApiResponse<{ user: UserInterface }>>(`/users/${id}`)
    const user = new User()
    Object.assign(user, response.data.data.user)
    return user
  }

  async getAll(): Promise<Array<User>> {
    const response = await serverApi.get<ApiResponse<{ users: UserInterface[] }>>('/users')
    return response.data.data.users.map((userData) => {
      const user = new User()
      Object.assign(user, userData)
      return user
    })
  }

  update(user: UserInterface): Promise<void> {
    return serverApi.put(`/users/${user.id}`, user).then(() => undefined)
  }

  async create(user: UserInterface, password: string): Promise<string> {
    const userData: UserRequestType = {
      email: user.email,
      emailVerified: true,
      displayName: user.name,
      phoneNumber: user.phone,
      password: password,
      disabled: user.enabled_at == 0,
    }
    return new Promise((resolve, reject) => {
      this.createAuth(userData)
        .then(async (res) => {
          const id = res.data.data.uid
          user.id = id
          await serverApi.post('/users', user)
          return resolve(id)
        })
        .catch((e: AxiosError<UserResponse>) => {
          reject(new Error((e.response?.data.data as string) ?? e.message))
        })
    })
  }

  async register(user: UserInterface, password: string): Promise<string> {
    const response = await serverApi.post<ApiResponse<{ id: string }>>('/users/register', {
      name: user.name,
      email: user.email,
      phone: user.phone,
      password,
    })
    return response.data.data.id
  }

  async enable(userId: string, enabledAt: number): Promise<void> {
    await this.enableAuth(userId, enabledAt === 0)
    await serverApi.patch(`/users/${userId}/enabled`, { enabled_at: enabledAt })
  }

  updatePassword(userId: string, password: string): Promise<void> {
    return this.passwordAuth(userId, password).then(() => undefined)
  }

  async createAuth(userData: UserRequestType): Promise<AxiosResponse> {
    return serverApi.post('/auth/create-user/', userData, { baseURL: this.base_url })
  }

  async enableAuth(uid: string, enabled: boolean): Promise<AxiosResponse> {
    return serverApi.post('/auth/enable-user/', { uid, disabled: enabled }, { baseURL: this.base_url })
  }

  async emailAuth(uid: string, email: string): Promise<AxiosResponse> {
    return serverApi.post('/auth/update-email/', { uid, email }, { baseURL: this.base_url })
  }

  async passwordAuth(uid: string, password: string): Promise<AxiosResponse> {
    return serverApi.post('/auth/update-password/', { uid, password }, { baseURL: this.base_url })
  }

  async getUserById(id: string): Promise<User> {
    return this.getUser(id)
  }
}

export default new UserRepository()
