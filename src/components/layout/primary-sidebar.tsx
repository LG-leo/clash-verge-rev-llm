import {
  HubOutlined,
  PsychologyOutlined,
  SettingsOutlined,
} from '@mui/icons-material'
import { alpha, ButtonBase, SvgIcon, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

import iconDark from '@/assets/image/icon_dark.svg?react'
import iconLight from '@/assets/image/icon_light.svg?react'
import type { PrimarySection } from '@/utils/network-probe'

interface PrimarySidebarProps {
  isDark: boolean
  activeSection: PrimarySection
  onSelectSection: (section: PrimarySection) => void
}

interface PrimaryNavItemConfig {
  id: PrimarySection
  labelKey:
    | 'layout.components.navigation.primary.ai'
    | 'layout.components.navigation.primary.proxy'
    | 'layout.components.navigation.primary.settings'
  icon: typeof PsychologyOutlined
}

const TOP_ITEMS: readonly PrimaryNavItemConfig[] = [
  {
    id: 'ai',
    labelKey: 'layout.components.navigation.primary.ai',
    icon: PsychologyOutlined,
  },
  {
    id: 'proxy',
    labelKey: 'layout.components.navigation.primary.proxy',
    icon: HubOutlined,
  },
]

const BOTTOM_ITEM: PrimaryNavItemConfig = {
  id: 'settings',
  labelKey: 'layout.components.navigation.primary.settings',
  icon: SettingsOutlined,
}

export const PrimarySidebar = ({
  isDark,
  activeSection,
  onSelectSection,
}: PrimarySidebarProps) => {
  const { t } = useTranslation()

  const renderItem = (item: PrimaryNavItemConfig) => {
    const selected = activeSection === item.id
    const Icon = item.icon
    const label = t(item.labelKey)

    return (
      <ButtonBase
        key={item.id}
        type="button"
        aria-label={label}
        aria-current={selected ? 'page' : undefined}
        onClick={() => onSelectSection(item.id)}
        className={`primary-rail__item${selected ? ' primary-rail__item--active' : ''}`}
        sx={({ palette: { mode, primary, text } }) => ({
          width: '100%',
          minHeight: 54,
          borderRadius: 2,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 0.35,
          px: 0.5,
          py: 0.75,
          color: selected
            ? mode === 'light'
              ? primary.dark
              : '#ffffff'
            : text.secondary,
          backgroundColor: selected
            ? alpha(primary.main, mode === 'light' ? 0.14 : 0.3)
            : 'transparent',
          transition: 'background-color 160ms ease, color 160ms ease',
          '&:hover': {
            backgroundColor: selected
              ? alpha(primary.main, mode === 'light' ? 0.18 : 0.36)
              : alpha(text.primary, 0.06),
            color: selected
              ? mode === 'light'
                ? primary.dark
                : '#ffffff'
              : text.primary,
          },
          '&:focus-visible': {
            outline: `2px solid ${primary.main}`,
            outlineOffset: 1,
          },
        })}
      >
        <Icon sx={{ fontSize: 21 }} />
        <Typography
          component="span"
          sx={{
            fontSize: 12,
            lineHeight: 1.2,
            fontWeight: selected ? 700 : 500,
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </Typography>
      </ButtonBase>
    )
  }

  return (
    <nav
      className="primary-rail"
      aria-label={t('layout.components.navigation.primary.ariaLabel')}
    >
      <div className="primary-rail__brand" data-tauri-drag-region="true">
        <SvgIcon
          component={isDark ? iconDark : iconLight}
          sx={{ width: 28, height: 28 }}
          inheritViewBox
        />
      </div>

      <div className="primary-rail__group">
        {TOP_ITEMS.map((item) => renderItem(item))}
      </div>

      <div className="primary-rail__footer">{renderItem(BOTTOM_ITEM)}</div>
    </nav>
  )
}
