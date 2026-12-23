import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  CHAIN_NODE_PREFIX,
  DEFAULT_BROWSER_EXTENSION_SETTINGS,
  buildBrowserExtensionChainPreview,
  buildBrowserExtensionOutbound,
  buildBrowserExtensionYaml,
  canPlaceInChain,
  enforceTerminalPlacement,
  isBrowserExtensionNode,
  normalizeBrowserExtensionSettings,
  validateBrowserExtensionSettings,
} from './browser-extension-chain.ts'

describe('browser-extension-chain helpers', () => {
  it('validates names, servers, and ports', () => {
    assert.equal(
      validateBrowserExtensionSettings(DEFAULT_BROWSER_EXTENSION_SETTINGS),
      null,
    )
    assert.equal(
      validateBrowserExtensionSettings({
        ...DEFAULT_BROWSER_EXTENSION_SETTINGS,
        name: '   ',
      }),
      'proxies.page.browserExtension.errors.emptyName',
    )
    assert.equal(
      validateBrowserExtensionSettings({
        ...DEFAULT_BROWSER_EXTENSION_SETTINGS,
        name: `${CHAIN_NODE_PREFIX}Bad`,
      }),
      'proxies.page.browserExtension.errors.reservedPrefix',
    )
    assert.equal(
      validateBrowserExtensionSettings({
        ...DEFAULT_BROWSER_EXTENSION_SETTINGS,
        name: 'DIRECT',
      }),
      'proxies.page.browserExtension.errors.reservedName',
    )
    assert.equal(
      validateBrowserExtensionSettings({
        ...DEFAULT_BROWSER_EXTENSION_SETTINGS,
        server: 'http://127.0.0.1',
      }),
      'proxies.page.browserExtension.errors.invalidServer',
    )
    assert.equal(
      validateBrowserExtensionSettings({
        ...DEFAULT_BROWSER_EXTENSION_SETTINGS,
        port: 70000,
      }),
      'proxies.page.browserExtension.errors.invalidPort',
    )
  })

  it('pins browser extension node to the terminal hop when terminal_only is enabled', () => {
    const enabled = normalizeBrowserExtensionSettings({
      enabled: true,
      name: 'Browser-VPN',
      terminal_only: true,
    })

    assert.equal(isBrowserExtensionNode('Browser-VPN', enabled), true)
    assert.equal(isBrowserExtensionNode('Tokyo-01', enabled), false)

    assert.deepEqual(
      enforceTerminalPlacement(['Browser-VPN', 'Tokyo-01', 'Singapore-01'], enabled),
      ['Tokyo-01', 'Singapore-01', 'Browser-VPN'],
    )
    assert.deepEqual(
      buildBrowserExtensionChainPreview(enabled, ['Tokyo-01', 'Singapore-01']),
      ['Tokyo-01', 'Singapore-01', 'Browser-VPN'],
    )
    assert.equal(
      canPlaceInChain(['Tokyo-01', 'Browser-VPN'], 'Browser-VPN', 0, enabled),
      false,
    )
    assert.equal(
      canPlaceInChain(['Tokyo-01', 'Browser-VPN'], 'Browser-VPN', 1, enabled),
      true,
    )

    const flexible = { ...enabled, terminal_only: false }
    assert.deepEqual(
      enforceTerminalPlacement(['Browser-VPN', 'Tokyo-01'], flexible),
      ['Browser-VPN', 'Tokyo-01'],
    )
  })

  it('generates Mihomo outbound objects and YAML for socks5 and http bridges', () => {
    const socks = normalizeBrowserExtensionSettings({
      enabled: true,
      name: 'Browser-VPN',
      protocol: 'socks5',
      server: '127.0.0.1',
      port: 10808,
      username: 'ext',
      password: 'secret',
      udp: true,
      tls: false,
    })
    assert.deepEqual(buildBrowserExtensionOutbound(socks, 'Tokyo-01'), {
      name: 'Browser-VPN',
      type: 'socks5',
      server: '127.0.0.1',
      port: 10808,
      username: 'ext',
      password: 'secret',
      udp: true,
      'dialer-proxy': 'Tokyo-01',
    })

    const http = normalizeBrowserExtensionSettings({
      enabled: true,
      name: 'Edge VPN',
      protocol: 'http',
      server: '127.0.0.1',
      port: 8888,
      tls: true,
    })
    const yaml = buildBrowserExtensionYaml(http, 'Singapore-01')
    assert.equal(
      yaml,
      [
        'proxies:',
        '  - name: "Edge VPN"',
        '    type: http',
        '    server: 127.0.0.1',
        '    port: 8888',
        '    tls: true',
        '    dialer-proxy: Singapore-01',
      ].join('\n'),
    )
  })
})
