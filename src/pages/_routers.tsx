import { createBrowserRouter, type RouteObject } from 'react-router'

import { AI_ROUTES } from '@/utils/ai-workspace'
import { PRIMARY_ROUTES } from '@/utils/network-probe'

import Layout from './_layout'
import { navItems } from './_navigation'
import AiPage from './ai'
import AiSettingsPage from './ai-settings'
import AppSettingsPage from './app-settings'
import DshExtensionPage from './dsh-extension'
import ElectronDemoPage from './electron-demo'

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Layout,
    children: [
      ...navItems.map(
        (item) =>
          ({
            path: item.path,
            Component: item.Component,
          }) as RouteObject,
      ),
      {
        path: PRIMARY_ROUTES.ai,
        Component: AiPage,
      },
      {
        path: `${AI_ROUTES.chatPrefix}/:chatId`,
        Component: AiPage,
      },
      {
        path: AI_ROUTES.settings,
        Component: AiSettingsPage,
      },
      {
        path: AI_ROUTES.dshExtension,
        Component: DshExtensionPage,
      },
      {
        path: AI_ROUTES.electronDemo,
        Component: ElectronDemoPage,
      },
      {
        path: PRIMARY_ROUTES.settings,
        Component: AppSettingsPage,
      },
    ],
  },
])
