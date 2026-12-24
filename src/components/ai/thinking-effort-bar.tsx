import { alpha, Box, Tooltip, Typography } from '@mui/material'

import {
  findAiProviderById,
  getThinkingEffortOptions,
  getThinkingEffortSliderMetrics,
} from '@/utils/ai-providers'

interface ThinkingEffortBarProps {
  providerId: string
  value: string
  onChange: (nextValue: string) => void
  ariaLabel: string
}

const THUMB_WIDTH = 12
const BAR_HEIGHT = 18

const GOLD_SPECKS = [
  { right: '5%', top: 3, size: 1.5, delay: '0s' },
  { right: '12%', bottom: 3, size: 2, delay: '0.55s' },
  { right: '20%', top: 4, size: 1.5, delay: '1.1s' },
  { right: '28%', bottom: 3.5, size: 1.5, delay: '1.65s' },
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
  const currentOption = options[activeIndex] ?? options[0]
  const metrics = getThinkingEffortSliderMetrics(activeIndex, options.length)
  const isHighest = metrics.role === 'highest'

  return (
    <Tooltip title={`${ariaLabel} · ${provider.id} (${currentOption.label})`}>
      <Box
        sx={({ palette: { mode, primary, divider, text } }) => ({
          display: 'inline-flex',
          alignItems: 'center',
          width: 268,
          height: 28,
          px: 0.75,
          gap: 0.875,
          borderRadius: 1.5,
          border: `1px solid ${divider}`,
          bgcolor:
            mode === 'light'
              ? alpha(text.primary, 0.03)
              : alpha('#ffffff', 0.05),
          flexShrink: 0,
          '&:focus-within': {
            borderColor: primary.main,
          },
        })}
      >
        <Box
          sx={{
            position: 'relative',
            flex: 1,
            minWidth: 0,
            height: BAR_HEIGHT,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <Box
            aria-hidden
            sx={({ palette: { mode } }) => ({
              position: 'relative',
              width: '100%',
              height: BAR_HEIGHT,
              borderRadius: '3px',
              overflow: 'hidden',
              backgroundImage:
                mode === 'light'
                  ? 'linear-gradient(90deg, rgba(37, 99, 235, 0.14) 0%, rgba(91, 75, 231, 0.16) 50%, rgba(147, 51, 234, 0.24) 100%)'
                  : 'linear-gradient(90deg, rgba(59, 130, 246, 0.2) 0%, rgba(99, 102, 241, 0.22) 50%, rgba(168, 85, 247, 0.3) 100%)',
              boxShadow:
                mode === 'light'
                  ? 'inset 0 1px 2px rgba(15, 23, 42, 0.08)'
                  : 'inset 0 1px 2px rgba(0, 0, 0, 0.35)',
            })}
          >
            <Box
              sx={{
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: isHighest
                  ? '100%'
                  : `max(${THUMB_WIDTH}px, calc(${metrics.percent}% + ${(0.5 - metrics.ratio) * THUMB_WIDTH}px))`,
                borderRadius: '3px',
                backgroundImage: isHighest
                  ? 'linear-gradient(90deg, #2563eb 0%, #5b4be7 30%, #7c3aed 54%, #a855f7 74%, #7e22ce 88%, #2563eb 100%)'
                  : metrics.fillGradient,
                backgroundSize: isHighest ? '200% 100%' : '100% 100%',
                transition: 'width 160ms cubic-bezier(0.22, 1, 0.36, 1)',
                '@keyframes thinkingSliderFlow': {
                  '0%': { backgroundPosition: '0% 50%' },
                  '100%': { backgroundPosition: '200% 50%' },
                },
                animation: isHighest
                  ? 'thinkingSliderFlow 2.8s linear infinite'
                  : 'none',
                '@media (prefers-reduced-motion: reduce)': {
                  animation: 'none',
                  transition: 'none',
                },
              }}
            />

            {options.map((option, index) => {
              const stepRatio =
                options.length <= 1 ? 1 : index / (options.length - 1)
              const active = index <= activeIndex
              return (
                <Box
                  key={option.value}
                  sx={{
                    position: 'absolute',
                    top: '50%',
                    left: `calc(${stepRatio * 100}% + ${(0.5 - stepRatio) * THUMB_WIDTH}px)`,
                    width: 2.5,
                    height: 2.5,
                    borderRadius: '50%',
                    transform: 'translate(-50%, -50%)',
                    bgcolor: active
                      ? 'rgba(255, 255, 255, 0.58)'
                      : 'rgba(100, 116, 139, 0.35)',
                    pointerEvents: 'none',
                  }}
                />
              )
            })}

            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                opacity: isHighest ? 1 : 0.45,
                '@keyframes thinkingSliderGoldGlint': {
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
                    right: speck.right,
                    top: 'top' in speck ? speck.top : undefined,
                    bottom: 'bottom' in speck ? speck.bottom : undefined,
                    width: speck.size,
                    height: speck.size,
                    borderRadius: '50%',
                    bgcolor: isHighest ? '#fde68a' : '#f59e0b',
                    boxShadow: isHighest
                      ? '0 0 2.5px rgba(253, 224, 71, 0.95)'
                      : 'none',
                    animation: isHighest
                      ? `thinkingSliderGoldGlint 2.2s ease-in-out ${speck.delay} infinite`
                      : 'none',
                    '@media (prefers-reduced-motion: reduce)': {
                      animation: 'none',
                    },
                  }}
                />
              ))}
            </Box>
          </Box>

          <Box
            aria-hidden
            sx={{
              position: 'absolute',
              top: '50%',
              left: `calc(${metrics.percent}% - ${metrics.ratio * THUMB_WIDTH}px)`,
              width: THUMB_WIDTH,
              height: BAR_HEIGHT,
              borderRadius: '3px',
              transform: 'translateY(-50%)',
              bgcolor: metrics.thumbHex,
              border: isHighest
                ? '1.5px solid #fde68a'
                : '1.5px solid #ffffff',
              boxShadow: isHighest
                ? '0 0 0 1px rgba(147, 51, 234, 0.35), 0 1px 4px rgba(147, 51, 234, 0.48)'
                : `0 1px 3px ${alpha(metrics.thumbHex, 0.42)}`,
              pointerEvents: 'none',
              transition:
                'left 160ms cubic-bezier(0.22, 1, 0.36, 1), background-color 140ms ease',
              '@media (prefers-reduced-motion: reduce)': {
                transition: 'none',
              },
            }}
          >
            {isHighest && (
              <Box
                sx={{
                  position: 'absolute',
                  top: 2,
                  right: 2,
                  width: 1.5,
                  height: 1.5,
                  borderRadius: '50%',
                  bgcolor: '#fef08a',
                }}
              />
            )}
          </Box>

          <Box
            component="input"
            type="range"
            min={0}
            max={Math.max(0, options.length - 1)}
            step={1}
            value={activeIndex}
            aria-label={ariaLabel}
            aria-valuetext={currentOption.label}
            onChange={(event) => {
              const nextIndex = Number(event.target.value)
              const nextOption = options[nextIndex]
              if (nextOption) {
                onChange(nextOption.value)
              }
            }}
            sx={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              m: 0,
              opacity: 0,
              cursor: 'pointer',
              zIndex: 2,
            }}
          />
        </Box>

        <Typography
          component="span"
          sx={({ palette: { mode } }) => ({
            width: 34,
            flexShrink: 0,
            textAlign: 'right',
            fontSize: '0.6875rem',
            lineHeight: 1,
            fontWeight: 600,
            fontVariantNumeric: 'tabular-nums',
            color:
              mode === 'light'
                ? metrics.thumbHex
                : isHighest
                  ? '#d8b4fe'
                  : metrics.role === 'lowest'
                    ? '#60a5fa'
                    : '#a5b4fc',
          })}
        >
          {currentOption.label}
        </Typography>
      </Box>
    </Tooltip>
  )
}
