import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  CHAIN_NODE_PREFIX,
  DEFAULT_BROWSER_EXTENSION_SETTINGS,
  appendNoResolveToRule,
  buildBrowserExtensionChainPreview,
  buildBrowserExtensionOutbound,
  buildBrowserExtensionYaml,
  canPlaceInChain,
  enforceExtensionHopPlacement,
  isBrowserExtensionNode,
  normalizeBrowserExtensionSettings,
  validateBrowserExtensionSettings,
} from './browser-extension-chain.ts'

describe('browser-extension-chain helpers', () => {
  it('validates names, servers, ports, upstream port conflicts, and process names', () => {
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
    assert.equal(
      validateBrowserExtensionSettings({
        ...DEFAULT_BROWSER_EXTENSION_SETTINGS,
        chain_mode: 'dual_listener',
        port: 10808,
        upstream_listener_port: 10808,
      }),
      'proxies.page.browserExtension.errors.portConflict',
    )
    assert.equal(
      validateBrowserExtensionSettings({
        ...DEFAULT_BROWSER_EXTENSION_SETTINGS,
        daemon_process_name: 'bad,process',
      }),
      'proxies.page.browserExtension.errors.invalidProcessName',
    )
  })

  it('pins browser extension to index 0 in entry mode and last hop in dual_listener mode', () => {
    const entry = normalizeBrowserExtensionSettings({
      enabled: true,
      name: 'Browser-VPN',
      chain_mode: 'entry',
    })

    assert.equal(isBrowserExtensionNode('Browser-VPN', entry), true)
    assert.equal(isBrowserExtensionNode('Tokyo-01', entry), false)

    assert.deepEqual(
      enforceExtensionHopPlacement(
        ['Tokyo-01', 'Singapore-01', 'Browser-VPN'],
        entry,
      ),
      ['Browser-VPN', 'Tokyo-01', 'Singapore-01'],
    )
    assert.deepEqual(
      buildBrowserExtensionChainPreview(entry, ['Tokyo-01', 'Singapore-01']),
      ['Browser-VPN', 'Tokyo-01', 'Singapore-01'],
    )
    assert.equal(
      canPlaceInChain(['Browser-VPN', 'Tokyo-01'], 'Browser-VPN', 0, entry),
      true,
    )
    assert.equal(
      canPlaceInChain(['Browser-VPN', 'Tokyo-01'], 'Browser-VPN', 1, entry),
      false,
    )

    const dual = normalizeBrowserExtensionSettings({
      enabled: true,
      name: 'Browser-VPN',
      chain_mode: 'dual_listener',
    })
    assert.deepEqual(
      enforceExtensionHopPlacement(
        ['Browser-VPN', 'Tokyo-01', 'Singapore-01'],
        dual,
      ),
      ['Tokyo-01', 'Singapore-01', 'Browser-VPN'],
    )
    assert.deepEqual(
      buildBrowserExtensionChainPreview(dual, ['Tokyo-01', 'Singapore-01']),
      ['Tokyo-01', 'Singapore-01', 'Browser-VPN'],
    )
    assert.equal(
      canPlaceInChain(['Tokyo-01', 'Browser-VPN'], 'Browser-VPN', 0, dual),
      false,
    )
    assert.equal(
      canPlaceInChain(['Tokyo-01', 'Browser-VPN'], 'Browser-VPN', 1, dual),
      true,
    )
  })

  it('appends no-resolve to IP and GEOIP rules without duplicating', () => {
    assert.equal(
      appendNoResolveToRule('IP-CIDR,1.2.3.4/32,Proxy'),
      'IP-CIDR,1.2.3.4/32,Proxy,no-resolve',
    )
    assert.equal(
      appendNoResolveToRule('IP-CIDR6,fd00::/8,DIRECT'),
      'IP-CIDR6,fd00::/8,DIRECT,no-resolve',
    )
    assert.equal(
      appendNoResolveToRule('GEOIP,CN,DIRECT'),
      'GEOIP,CN,DIRECT,no-resolve',
    )
    assert.equal(
      appendNoResolveToRule('IP-ASN,13335,Proxy,no-resolve'),
      'IP-ASN,13335,Proxy,no-resolve',
    )
    assert.equal(
      appendNoResolveToRule('DOMAIN-SUFFIX,example.com,Proxy'),
      'DOMAIN-SUFFIX,example.com,Proxy',
    )
  })

  it('generates Mihomo outbound and listener previews for entry and dual_listener modes', () => {
    const entry = normalizeBrowserExtensionSettings({
      enabled: true,
      name: 'Browser-VPN',
      protocol: 'socks5',
      server: '127.0.0.1',
      port: 10808,
      username: 'ext',
      password: 'secret',
      udp: true,
      tls: false,
      chain_mode: 'entry',
      prevent_dns_leak: true,
      daemon_process_name: 'ext-host',
    })
    assert.deepEqual(buildBrowserExtensionOutbound(entry), {
      name: 'Browser-VPN',
      type: 'socks5',
      server: '127.0.0.1',
      port: 10808,
      username: 'ext',
      password: 'secret',
      udp: true,
    })

    const entryYaml = buildBrowserExtensionYaml(entry, 'Tokyo-01')
    assert.match(entryYaml, /name: Tokyo-01\n\s+dialer-proxy: Browser-VPN/)
    assert.match(entryYaml, /"PROCESS-NAME,ext-host,DIRECT"/)
    assert.match(entryYaml, /IP-CIDR,1\.2\.3\.4\/32,Proxy,no-resolve/)

    const dual = normalizeBrowserExtensionSettings({
      enabled: true,
      name: 'Edge VPN',
      protocol: 'http',
      server: '127.0.0.1',
      port: 8888,
      tls: true,
      chain_mode: 'dual_listener',
      upstream_listener_port: 18889,
      prevent_dns_leak: false,
    })
    const dualYaml = buildBrowserExtensionYaml(dual, 'Singapore-01')
    assert.match(
      dualYaml,
      /listeners:\n\s+- name: ext-up-in\n\s+type: socks\n\s+listen: 127\.0\.0\.1\n\s+port: 18889\n\s+udp: true\n\s+proxy: Singapore-01/,
    )
    assert.doesNotMatch(dualYaml, /dialer-proxy:/)
  })
})
