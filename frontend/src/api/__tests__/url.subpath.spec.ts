import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'

vi.mock('@/i18n', () => ({ getLocale: () => 'zh-CN' }))

describe('frontend deployment paths', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('BASE_URL', '/sub2api/')
    vi.stubEnv('VITE_API_BASE_URL', '')
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('keeps API requests and gateway requests below the deployment prefix', async () => {
    const urls = await import('../url')

    expect(urls.getAPIBaseURL()).toBe('/sub2api/api/v1')
    expect(urls.buildApiUrl('/admin/accounts')).toBe('/sub2api/api/v1/admin/accounts')
    expect(urls.buildApiUrl('/api/v1/auth/me')).toBe('/sub2api/api/v1/auth/me')
    expect(urls.buildGatewayUrl('/setup/status')).toBe(`${window.location.origin}/sub2api/setup/status`)
    expect(urls.buildGatewayUrl('/health')).toBe(`${window.location.origin}/sub2api/health`)
  })

  it('keeps root deployments working', async () => {
    vi.stubEnv('BASE_URL', '/')
    const urls = await import('../url')

    expect(urls.buildApiUrl('/settings/public')).toBe('/api/v1/settings/public')
    expect(urls.buildGatewayUrl('/setup/status')).toBe(`${window.location.origin}/setup/status`)
  })

  it('resolves relative API configuration below the deployment prefix', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'api/v1')
    const { getAPIBaseURL } = await import('../url')

    expect(getAPIBaseURL()).toBe('/sub2api/api/v1')
  })

  it('preserves an explicitly configured external API origin and prefix', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com/another/api/v1/')
    const urls = await import('../url')

    expect(urls.buildApiUrl('/auth/me')).toBe('https://api.example.com/another/api/v1/auth/me')
    expect(urls.buildGatewayUrl('/setup/status')).toBe('https://api.example.com/another/setup/status')
  })

  it('makes the setup client request the prefixed non-API endpoint', async () => {
    let requestedURL = ''
    const axiosModule = await import('axios')
    const originalAdapter = axiosModule.default.defaults.adapter
    axiosModule.default.defaults.adapter = async (config) => {
      requestedURL = axiosModule.default.getUri(config)
      return {
        config, status: 200, statusText: 'OK', headers: {},
        data: { code: 0, data: { needs_setup: false, step: 'completed' } },
      }
    }

    try {
      const { getSetupStatus } = await import('../setup')
      expect(await getSetupStatus()).toEqual({ needs_setup: false, step: 'completed' })
      expect(requestedURL).toBe(`${window.location.origin}/sub2api/setup/status`)
    } finally {
      axiosModule.default.defaults.adapter = originalAdapter
    }
  })

  it('makes the shared API client send requests below the deployment prefix', async () => {
    const { apiClient } = await import('../client')
    let requestedURL = ''
    apiClient.defaults.adapter = async (config) => {
      requestedURL = axios.getUri(config)
      return { config, status: 200, statusText: 'OK', headers: {}, data: { code: 0, data: {} } }
    }

    await apiClient.get('/settings/public')

    expect(requestedURL.split('?')[0]).toBe('/sub2api/api/v1/settings/public')
  })
})
