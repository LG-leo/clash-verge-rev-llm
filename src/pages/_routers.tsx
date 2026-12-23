import { createBrowserRouter, type RouteObject } from 'react-router'

import { PRIMARY_ROUTES } from '@/utils/network-probe'

import Layout from './_layout'
import { navItems } from './_navigation'
import AiPage from './ai'
import AppSettingsPage from './app-settings'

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
        path: PRIMARY_ROUTES.settings,
        Component: AppSettingsPage,
      },
    ],
  },
])
