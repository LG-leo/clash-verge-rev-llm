import assert from 'node:assert/strict'
import test from 'node:test'

import {
  addConversation,
  addDshCommunityPlugin,
  AI_ROUTES,
  appendMessageToThread,
  buildAiChatPath,
  countSubAgentsRecursive,
  createDefaultConversations,
  DEFAULT_AI_SETTINGS,
  DEFAULT_DSH_PLUGINS,
  DEFAULT_DSH_SETTINGS,
  extractChatIdFromPath,
  filterDshCommunityPlugins,
  findSubAgentPath,
  formatSubAgentCompactSummary,
  getLatestSubAgentMessagePreview,
  parseStoredAiSettings,
  parseStoredConversations,
  removeConversation,
  removeDshCommunityPlugin,
  renameConversation,
  resolveActiveConversationId,
  toggleDshCommunityPlugin,
  updateThreadConfig,
} from './ai-workspace'

test('addConversation prepends a new conversation with fallback title', () => {
  const initial = createDefaultConversations()
  const { nextList, created } = addConversation(initial, '   ', 'conv-new')
  assert.equal(created.id, 'conv-new')
  assert.equal(created.title, `新对话 ${initial.length + 1}`)
  assert.equal(nextList.length, initial.length + 1)
  assert.equal(nextList[0].id, 'conv-new')
  assert.equal(created.providerId, 'openai')
})

test('removeConversation picks neighbor when active item is removed and supports deleting all', () => {
  const initial = createDefaultConversations()
  const removedMiddle = removeConversation(initial, initial[1].id, initial[1].id)
  assert.equal(removedMiddle.nextList.length, 2)
  assert.equal(removedMiddle.nextActiveId, initial[2].id)

  const removedInactive = removeConversation(
    removedMiddle.nextList,
    initial[0].id,
    initial[2].id,
  )
  assert.equal(removedInactive.nextList.length, 1)
  assert.equal(removedInactive.nextActiveId, initial[2].id)

  const removedLast = removeConversation(
    removedInactive.nextList,
    initial[2].id,
    initial[2].id,
  )
  assert.equal(removedLast.nextList.length, 0)
  assert.equal(removedLast.nextActiveId, null)
})

test('renameConversation trims title and ignores blank names', () => {
  const initial = createDefaultConversations()
  const renamed = renameConversation(initial, initial[0].id, '  节点延迟分析  ')
  assert.equal(renamed[0].title, '节点延迟分析')

  const unchanged = renameConversation(renamed, initial[0].id, '   ')
  assert.equal(unchanged[0].title, '节点延迟分析')
})

test('resolveActiveConversationId falls back cleanly', () => {
  const initial = createDefaultConversations()
  assert.equal(resolveActiveConversationId(initial, initial[2].id), initial[2].id)
  assert.equal(resolveActiveConversationId(initial, 'missing'), initial[0].id)
  assert.equal(resolveActiveConversationId([], 'missing'), null)
})

test('sub-agent lookup, counting, config updates, and message appending work on parent and sub-agent', () => {
  const initial = createDefaultConversations()
  const conv = initial[0]
  assert.equal(countSubAgentsRecursive(conv.subAgents), 2)

  const subId = conv.subAgents[0].id
  const path = findSubAgentPath(conv.subAgents, subId)
  assert.ok(path)
  assert.equal(path[0].name, 'probe-analyzer')

  const updatedParent = updateThreadConfig(initial, conv.id, null, {
    providerId: 'deepseek',
    thinkingEffort: 'xhigh',
    temperature: 3.5,
    projectFolder: '~/my-project',
  })
  assert.equal(updatedParent[0].providerId, 'deepseek')
  assert.equal(updatedParent[0].thinkingEffort, 'auto')
  assert.equal(updatedParent[0].temperature, 2)
  assert.equal(updatedParent[0].projectFolder, '~/my-project')

  const afterSend = appendMessageToThread(updatedParent, conv.id, subId, '继续排查丢包')
  assert.equal(
    afterSend[0].subAgents[0].messages.length,
    conv.subAgents[0].messages.length + 2,
  )
  assert.ok(afterSend[0].subAgents[0].usage.inputTokens > conv.subAgents[0].usage.inputTokens)
})

test('parseStoredConversations migrates legacy items cleanly', () => {
  assert.equal(parseStoredConversations(null).length, 3)
  assert.equal(parseStoredConversations('not-json').length, 3)
  assert.deepEqual(parseStoredConversations('[]'), [])

  const parsed = parseStoredConversations(
    JSON.stringify([
      { id: 'c1', title: '测试会话', summary: '备注', updatedAt: '刚刚' },
      { id: '', title: '无效' },
    ]),
  )
  assert.equal(parsed.length, 1)
  assert.equal(parsed[0].id, 'c1')
  assert.ok(parsed[0].messages.length >= 1)
  assert.equal(parsed[0].providerId, 'openai')
})

test('parseStoredAiSettings validates providerId, provider, and community plugin portal settings', () => {
  assert.deepEqual(parseStoredAiSettings(null), DEFAULT_AI_SETTINGS)
  const parsed = parseStoredAiSettings(
    JSON.stringify({
      providerId: 'kimi-coding',
      provider: 'invalid-provider',
      dshBridgePort: 99999,
      dshEnabled: false,
      dshAutoDiscoverWorkspace: false,
      dshWorkspaceManifestPath: '  .dsh/custom-plugins.json  ',
      dshPlugins: [
        {
          id: 'custom-reviewer',
          name: 'DeepSeek Git Reviewer',
          source: 'github:community/git-reviewer',
          protocol: 'harness-hook',
          enabled: true,
        },
        { id: '', name: 'Broken', source: '' },
      ],
      baseUrl: 'https://api.kimi.com/coding/v1',
    }),
  )
  assert.equal(parsed.providerId, 'kimi-coding')
  assert.equal(parsed.provider, DEFAULT_AI_SETTINGS.provider)
  assert.equal(parsed.dshEnabled, false)
  assert.equal(parsed.dshAutoDiscoverWorkspace, false)
  assert.equal(parsed.dshWorkspaceManifestPath, '.dsh/custom-plugins.json')
  assert.equal(parsed.dshPlugins.length, 1)
  assert.equal(parsed.dshPlugins[0].id, 'custom-reviewer')
  assert.equal(parsed.dshPlugins[0].entry, 'github:community/git-reviewer')
  assert.equal(parsed.baseUrl, 'https://api.kimi.com/coding/v1')

  const fallbackPlugins = parseStoredAiSettings(
    JSON.stringify({ dshPlugins: 'not-an-array' }),
  )
  assert.equal(fallbackPlugins.dshPlugins.length, DEFAULT_DSH_PLUGINS.length)
})

test('community plugin helpers add, toggle, filter, and remove custom plugins cleanly', () => {
  assert.equal(
    addDshCommunityPlugin(DEFAULT_DSH_PLUGINS, {
      name: '   ',
      source: 'github:a/b',
      protocol: 'mcp',
    }),
    null,
  )

  const added = addDshCommunityPlugin(DEFAULT_DSH_PLUGINS, {
    name: 'Git Reviewer',
    source: 'github:community/git-reviewer',
    protocol: 'harness-hook',
    entry: 'npx -y @community/git-reviewer',
    description: 'PR diff review hook',
  })
  assert.ok(added)
  assert.equal(added.created.id, 'dsh-git-reviewer')
  assert.equal(added.created.enabled, true)
  assert.equal(added.nextPlugins.length, DEFAULT_DSH_PLUGINS.length + 1)

  const toggled = toggleDshCommunityPlugin(
    added.nextPlugins,
    added.created.id,
    false,
  )
  assert.equal(
    toggled.find((item) => item.id === added.created.id)?.enabled,
    false,
  )

  assert.equal(
    filterDshCommunityPlugins(toggled, 'git-reviewer', 'harness-hook').length,
    1,
  )
  assert.equal(filterDshCommunityPlugins(toggled, 'git-reviewer', 'mcp').length, 0)

  const afterRemoveCustom = removeDshCommunityPlugin(toggled, added.created.id)
  assert.equal(afterRemoveCustom.length, DEFAULT_DSH_PLUGINS.length)

  const afterAttemptRemoveBuiltIn = removeDshCommunityPlugin(
    afterRemoveCustom,
    DEFAULT_DSH_SETTINGS.dshPlugins[0].id,
  )
  assert.equal(afterAttemptRemoveBuiltIn.length, DEFAULT_DSH_PLUGINS.length)
})

test('buildAiChatPath and extractChatIdFromPath round-trip safely', () => {
  const path = buildAiChatPath('conv-1 test')
  assert.equal(path, `${AI_ROUTES.chatPrefix}/conv-1%20test`)
  assert.equal(extractChatIdFromPath(path), 'conv-1 test')
  assert.equal(extractChatIdFromPath(AI_ROUTES.settings), undefined)
  assert.equal(extractChatIdFromPath('/ai/chat/a/b'), undefined)
})

test('formatSubAgentCompactSummary and getLatestSubAgentMessagePreview summarize sub-agents cleanly', () => {
  const initial = createDefaultConversations()
  const subAgents = initial[0].subAgents

  assert.equal(formatSubAgentCompactSummary([]), '')
  assert.equal(
    formatSubAgentCompactSummary([subAgents[0]]),
    'probe-analyzer',
  )
  assert.equal(
    formatSubAgentCompactSummary(subAgents),
    'probe-analyzer · rule-checker',
  )
  assert.equal(
    formatSubAgentCompactSummary([
      subAgents[0],
      subAgents[1],
      { ...subAgents[0], id: 'extra-sub', name: 'extra-agent' },
    ]),
    'probe-analyzer · +2',
  )

  assert.ok(
    getLatestSubAgentMessagePreview(subAgents[0]).includes('Tokyo-01'),
  )
  assert.equal(
    getLatestSubAgentMessagePreview({ ...subAgents[0], messages: [] }),
    '',
  )
})
