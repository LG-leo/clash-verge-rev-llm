import { Paper, ThemeProvider } from '@mui/material'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'

import { BaseErrorBoundary } from '@/components/base'
import { AiSidebar } from '@/components/layout/ai-sidebar'
import { LayoutSidebar } from '@/components/layout/layout-sidebar'
import { NoticeManager } from '@/components/layout/notice-manager'
import { PrimarySidebar } from '@/components/layout/primary-sidebar'
import { ProxyStatusBar } from '@/components/layout/proxy-status-bar'
import { ServiceMigrationDialog } from '@/components/layout/service-migration-dialog'
import { SysproxyPrivilegeDialog } from '@/components/layout/sysproxy-privilege-dialog'
import { WindowResizeHandles } from '@/components/layout/window-controller'
import { AiWorkspaceProvider } from '@/hooks/use-ai-workspace'
import { useI18n } from '@/hooks/use-i18n'
import { useVerge } from '@/hooks/use-verge'
import { useWindowDecorations } from '@/hooks/use-window'
import { useEventBus } from '@/services/bus'
import { handleNoticeMessage } from '@/services/notice-handlers'
import { useThemeMode } from '@/services/states'
import getSystem from '@/utils/get-system'
import {
  PRIMARY_ROUTES,
  resolvePrimarySection,
  type PrimarySection,
} from '@/utils/network-probe'

import {
  useCustomTheme,
  useLoadingOverlay,
  usePendingFailures,
} from './_layout/hooks'

import 'dayjs/locale/ar'
import 'dayjs/locale/de'
import 'dayjs/locale/es'
import 'dayjs/locale/fa'
import 'dayjs/locale/id'
import 'dayjs/locale/ja'
import 'dayjs/locale/ko'
import 'dayjs/locale/pt'
import 'dayjs/locale/ru'
import 'dayjs/locale/tr'
import 'dayjs/locale/vi'
import 'dayjs/locale/zh-cn'
import 'dayjs/locale/zh-tw'

dayjs.extend(relativeTime)

const DAYJS_LOCALE_ALIASES: Record<string, string> = {
  jp: 'ja',
  zh: 'zh-cn',
  zhtw: 'zh-tw',
}

const DAYJS_LOCALES = new Set([
  'ar',
  'de',
  'en',
  'es',
  'fa',
  'id',
  'ja',
  'ko',
  'pt',
  'ru',
  'tr',
  'vi',
  'zh-cn',
  'zh-tw',
])

const resolveDayjsLocale = (language: string) => {
  const locale = DAYJS_LOCALE_ALIASES[language] ?? language
  return DAYJS_LOCALES.has(locale) ? locale : 'en'
}

const OS = getSystem()

const Layout = () => {
  const mode = useThemeMode()
  const isDark = mode !== 'light'
  const { theme } = useCustomTheme()
  const { verge } = useVerge()
  const { language } = verge ?? {}
  const navCollapsed = verge?.collapse_navbar ?? false
  const { switchLanguage } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const themeReady = useMemo(() => Boolean(theme), [theme])
  const { decorated } = useWindowDecorations()

  const activeSection = resolvePrimarySection(location.pathname)
  const lastProxyPathRef = useRef<string>(PRIMARY_ROUTES.proxy)
  const lastAiPathRef = useRef<string>(PRIMARY_ROUTES.ai)

  useEffect(() => {
    if (activeSection === 'proxy') {
      lastProxyPathRef.current = location.pathname
    } else if (activeSection === 'ai') {
      lastAiPathRef.current = location.pathname
    }
  }, [activeSection, location.pathname])

  const handleSelectSection = useCallback(
    (section: PrimarySection) => {
      const targetPath =
        section === 'proxy'
          ? lastProxyPathRef.current
          : section === 'ai'
            ? lastAiPathRef.current
            : PRIMARY_ROUTES[section]
      Promise.resolve(navigate(targetPath)).catch(console.error)
    },
    [navigate],
  )

  useLoadingOverlay(themeReady)

  const handleNotice = useCallback(
    (payload: [string, string]) => {
      const [status, msg] = payload
      try {
        handleNoticeMessage(status, msg, (path, options) => {
          Promise.resolve(navigate(path, options)).catch(console.error)
        })
      } catch (error) {
        console.error('[通知处理] 失败:', error)
      }
    },
    [navigate],
  )

  useEventBus(handleNotice)
  usePendingFailures()

  useEffect(() => {
    if (language) {
      dayjs.locale(resolveDayjsLocale(language))
      void switchLanguage(language)
    }
  }, [language, switchLanguage])

  if (!themeReady) {
    return (
      <div
        style={{
          width: '100vw',
          height: '100vh',
          background: mode === 'light' ? '#fff' : '#181a1b',
          transition: 'background 0.2s',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: mode === 'light' ? '#333' : '#fff',
        }}
      ></div>
    )
  }

  return (
    <ThemeProvider theme={theme}>
      <AiWorkspaceProvider>
        <NoticeManager position={verge?.notice_position} />
        <ServiceMigrationDialog />
        <SysproxyPrivilegeDialog />
        <Paper
          square
          elevation={0}
          className={`${OS} layout${navCollapsed ? ' layout--nav-collapsed' : ''}`}
          style={{
            borderTopLeftRadius: '0px',
            borderTopRightRadius: '0px',
          }}
          onContextMenu={(e) => {
            if (
              OS === 'windows' &&
              !['input', 'textarea'].includes(
                e.currentTarget.tagName.toLowerCase(),
              ) &&
              !e.currentTarget.isContentEditable
            ) {
              e.preventDefault()
            }
          }}
          sx={[
            ({ palette }) => ({ bgcolor: palette.background.paper }),
            OS === 'linux'
              ? {
                  borderRadius: '8px',
                  width: '100vw',
                  height: '100vh',
                }
              : {},
          ]}
        >
          {decorated === false && <WindowResizeHandles />}

          <ProxyStatusBar showWindowControls={decorated === false} />

          <div className="layout-content">
            <PrimarySidebar
              isDark={isDark}
              activeSection={activeSection}
              onSelectSection={handleSelectSection}
            />

            <div className="layout-content__main">
              {activeSection === 'proxy' && (
                <LayoutSidebar isDark={isDark} isCollapsed={navCollapsed} />
              )}
              {activeSection === 'ai' && <AiSidebar />}

              <div className="layout-content__right">
                <div className="the-content">
                  <BaseErrorBoundary>
                    <Outlet />
                  </BaseErrorBoundary>
                </div>
              </div>
            </div>
          </div>
        </Paper>
      </AiWorkspaceProvider>
    </ThemeProvider>
  )
}

export default Layout
