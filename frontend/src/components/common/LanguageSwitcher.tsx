import { useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import {
  IconButton,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
} from '@mui/material';
import { useLanguage } from '../../context/LanguageContext';
import type { Language } from '../../translations';

const LANGUAGE_OPTIONS: { value: Language; labelKey: string }[] = [
  { value: 'en', labelKey: 'language.english' },
  { value: 'de', labelKey: 'language.german' },
  { value: 'zh-CN', labelKey: 'language.chineseSimplified' },
  { value: 'es', labelKey: 'language.spanish' },
  { value: 'fr', labelKey: 'language.french' },
  { value: 'ru', labelKey: 'language.russian' },
];

export default function LanguageSwitcher(): ReactNode {
  const { language, setLanguage, t } = useLanguage();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const handleOpen = (event: MouseEvent<HTMLElement>): void => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = (): void => {
    setAnchorEl(null);
  };

  const handleSelect = (nextLanguage: Language): void => {
    setLanguage(nextLanguage);
    handleClose();
  };

  return (
    <>
      <Tooltip title={t('language.select')}>
        <IconButton
          size="small"
          onClick={handleOpen}
          aria-label={t('language.select')}
          aria-haspopup="true"
          aria-expanded={Boolean(anchorEl) ? 'true' : undefined}
          sx={{
            width: 34,
            height: 34,
            minWidth: 34,
            border: '2px solid rgba(169, 198, 226, 0.2)',
            borderRadius: '4px',
            color: 'rgba(247, 250, 255, 0.92)',
            '&:hover': {
              backgroundColor: 'rgba(226, 239, 252, 0.14)',
            },
          }}
        >
          <Typography
            component="span"
            variant="caption"
            sx={{ fontWeight: 700, letterSpacing: 0.25, lineHeight: 1 }}
          >
            {language.toUpperCase()}
          </Typography>
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {LANGUAGE_OPTIONS.map((option) => (
          <MenuItem
            key={option.value}
            selected={language === option.value}
            onClick={() => handleSelect(option.value)}
          >
            {t(option.labelKey)}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
