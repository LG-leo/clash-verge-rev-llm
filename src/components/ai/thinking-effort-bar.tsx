import { alpha, Box, ButtonBase, Tooltip, Typography } from '@mui/material'

import {
  findAiProviderById,
  getThinkingEffortOptions,
  getThinkingEffortSegmentTheme,
} from '@/utils/ai-providers'

interface ThinkingEffortBarProps {
  providerId: string
  value: string
  onChange: (nextValue: string) => void
  ariaLabel: string
}

const GOLD_SPECKS = [
  { top: 2.5, left: 3.5, size: 1.5, delay: '0s' },
  { top: 3, right: 4, size: 2, delay: '0.6s' },
  { bottom: 2.5, left: 6.5, size: 1.5, delay: '1.1s' },
  { bottom: 3, right: 3, size: 1.5, delay: '1.6s' },
] as const

export const ThinkingEffortBar = ({
  providerId,
  value,
  onChange,
  ariaLabel,
}: ThinkingEffortBarProps) => {
  const provider = findAiProviderById(providerId)
  const options = getThinkingEffortOptions(providerId)
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )

  return (
    <Tooltip title={`${ariaLabel} · ${provider.id} (${value})`}>
      <Box
        role="radiogroup"
        aria-label={ariaLabel}
        sx={({ palette: { mode, divider, text } }) => ({
          display: 'inline-grid',
          gridAutoFlow: 'column',
          gridAutoColumns: 'minmax(0, 1fr)',
          alignItems: 'center',
          width: 210,
          height: 28,
          p: '3px',
          borderRadius: 1.5,
          border: `1px solid ${divider}`,
          bgcolor:
            mode === 'light'
              ? alpha(text.primary, 0.04)
              : alpha('#ffffff', 0.06),
          gap: '2px',
          flexShrink: 0,
        })}
      >
        {options.map((option, index) => {
          const selected = option.value === value
          const filled = index <= activeIndex
          const theme = getThinkingEffortSegmentTheme(index, options.length)
          const isHighest = theme.role === 'highest'

          return (
            <ButtonBase
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              sx={({ palette: { mode, text } }) => {
                const isLight = mode === 'light'
                const activeBg = isHighest
                  ? 'linear-gradient(110deg, #6d28d9 0%, #8b3dff 26%, #a855f7 50%, #7e22ce 74%, #6d28d9 100%)'
                  : `linear-gradient(90deg, ${theme.startHex} 0%, ${theme.midHex} 50%, ${theme.endHex} 100%)`

                const filledOpacityStart = isLight ? 0.24 : 0.34
                const filledOpacityEnd = isLight ? 0.3 : 0.4
                const restingOpacityStart = isHighest
                  ? isLight
                    ? 0.14
                    : 0.22
                  : isLight
                    ? 0.08
                    : 0.14
                const restingOpacityEnd = isHighest
                  ? isLight
                    ? 0.2
                    : 0.3
                  : isLight
                    ? 0.1
                    : 0.18

                const trailBg = isHighest
                  ? `linear-gradient(110deg, ${alpha('#6d28d9', filled ? filledOpacityStart : restingOpacityStart)} 0%, ${alpha('#9333ea', filled ? filledOpacityEnd : restingOpacityEnd)} 36%, ${alpha('#a855f7', filled ? filledOpacityEnd : restingOpacityEnd)} 52%, ${alpha('#7e22ce', filled ? filledOpacityStart : restingOpacityStart)} 78%, ${alpha('#6d28d9', filled ? filledOpacityStart : restingOpacityStart)} 100%)`
                  : `linear-gradient(90deg, ${alpha(theme.startHex, filled ? filledOpacityStart : restingOpacityStart)} 0%, ${alpha(theme.endHex, filled ? filledOpacityEnd : restingOpacityEnd)} 100%)`

                const hoverBg = selected
                  ? activeBg
                  : isHighest
                    ? `linear-gradient(110deg, ${alpha('#6d28d9', isLight ? 0.32 : 0.42)} 0%, ${alpha('#a855f7', isLight ? 0.38 : 0.48)} 50%, ${alpha('#6d28d9', isLight ? 0.32 : 0.42)} 100%)`
                    : `linear-gradient(90deg, ${alpha(theme.startHex, isLight ? 0.28 : 0.38)} 0%, ${alpha(theme.endHex, isLight ? 0.34 : 0.44)} 100%)`

                return {
                  width: '100%',
                  minWidth: 0,
                  height: 22,
                  px: 0.5,
                  borderRadius: 1,
                  position: 'relative',
                  overflow: 'hidden',
                  backgroundImage: selected ? activeBg : trailBg,
                  backgroundSize: isHighest ? '200% 100%' : '100% 100%',
                  color: selected
                    ? '#ffffff'
                    : filled
                      ? isLight
                        ? theme.role === 'lowest'
                          ? '#1d4ed8'
                          : '#4338ca'
                        : '#eef2ff'
                      : isHighest
                        ? isLight
                          ? '#6b21a8'
                          : '#d8b4fe'
                        : text.secondary,
                  boxShadow:
                    selected && isHighest
                      ? 'inset 0 0 0 1px rgba(251, 191, 36, 0.48), 0 1px 4px rgba(147, 51, 234, 0.35)'
                      : selected
                        ? `0 1px 3px ${alpha(theme.midHex, 0.3)}`
                        : 'none',
                  transition: 'color 140ms ease, box-shadow 140ms ease, filter 140ms ease',
                  '@keyframes thinkingPurpleFlow': {
                    '0%': { backgroundPosition: '0% 50%' },
                    '100%': { backgroundPosition: '200% 50%' },
                  },
                  animation: isHighest
                    ? 'thinkingPurpleFlow 3.2s linear infinite'
                    : 'none',
                  '&:hover': {
                    backgroundImage: hoverBg,
                    filter: selected ? 'brightness(1.06)' : 'none',
                  },
                  '@media (prefers-reduced-motion: reduce)': {
                    animation: 'none',
                  },
                }
              }}
            >
              {isHighest && (
                <Box
                  aria-hidden
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    pointerEvents: 'none',
                    opacity: selected ? 1 : 0.65,
                    '@keyframes thinkingGoldGlint': {
                      '0%, 100%': { opacity: 0.45, transform: 'scale(0.85)' },
                      '50%': { opacity: 1, transform: 'scale(1.15)' },
                    },
                  }}
                >
                  {GOLD_SPECKS.map((speck, speckIndex) => (
                    <Box
                      key={speckIndex}
                      sx={{
                        position: 'absolute',
                        top: 'top' in speck ? speck.top : undefined,
                        bottom: 'bottom' in speck ? speck.bottom : undefined,
                        left: 'left' in speck ? speck.left : undefined,
                        right: 'right' in speck ? speck.right : undefined,
                        width: speck.size,
                        height: speck.size,
                        borderRadius: '50%',
                        bgcolor: selected ? '#fde68a' : '#f59e0b',
                        boxShadow: selected
                          ? '0 0 2.5px rgba(253, 224, 71, 0.9)'
                          : '0 0 1.5px rgba(245, 158, 11, 0.55)',
                        animation: `thinkingGoldGlint 2.4s ease-in-out ${speck.delay} infinite`,
                        '@media (prefers-reduced-motion: reduce)': {
                          animation: 'none',
                        },
                      }}
                    />
                  ))}
                </Box>
              )}
              <Typography
                component="span"
                noWrap
                sx={{
                  position: 'relative',
                  zIndex: 1,
                  fontSize: '0.6875rem',
                  lineHeight: 1,
                  fontWeight: selected ? 700 : 500,
                  letterSpacing: 0.05,
                }}
              >
                {option.label}
              </Typography>
            </ButtonBase>
          )
        })}
      </Box>
    </Tooltip>
  )
}
