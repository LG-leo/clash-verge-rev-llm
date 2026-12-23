import { Box, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

import { BasePage } from '@/components/base'

const AiPage = () => {
  const { t } = useTranslation()

  return (
    <BasePage title={t('layout.components.navigation.aiPage.title')}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '60vh',
          px: 3,
          textAlign: 'center',
          gap: 1.5,
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          {t('layout.components.navigation.aiPage.emptyTitle')}
        </Typography>
        <Typography
          variant="body2"
          sx={{ color: 'text.secondary', maxWidth: 420 }}
        >
          {t('layout.components.navigation.aiPage.emptyDescription')}
        </Typography>
      </Box>
    </BasePage>
  )
}

export default AiPage
