// frontend/src/components/chat/ModelProviderIcon.tsx
// Compact provider marks used by the model selectors.

import SvgIcon from '@mui/material/SvgIcon';
import type { ModelProvider } from '../../types/chat';

interface ModelProviderIconProps {
  provider: ModelProvider;
}

export default function ModelProviderIcon({
  provider,
}: ModelProviderIconProps) {
  if (provider === 'google') {
    return (
      <SvgIcon viewBox="0 0 28 28" titleAccess="Google">
        <path
          fill="#ffffff"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.09-1.92 3.28-4.74 3.28-8.09Z"
        />
        <path
          fill="#ffffff"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"
        />
        <path
          fill="#ffffff"
          d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.12-1.43.34-2.1V7.06H2.15A11 11 0 0 0 1 12c0 1.78.43 3.46 1.15 4.94l3.69-2.84Z"
        />
        <path
          fill="#ffffff"
          d="M12 5.37c1.62 0 3.06.56 4.21 1.66l3.16-3.16C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.85 6.06l3.69 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
        />
      </SvgIcon>
    );
  }

  if (provider === 'openrouter') {
    return (
      <SvgIcon viewBox="0 0 24 24" titleAccess="OpenRouter">
        <path
          d="M5 6.5h5.7a3.3 3.3 0 0 1 3.3 3.3v.4a3.3 3.3 0 0 0 3.3 3.3H19M5 17.5h5.7a3.3 3.3 0 0 0 3.3-3.3v-.4a3.3 3.3 0 0 1 3.3-3.3H19"
          fill="none"
          stroke="#ffffff"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
        <circle cx="5" cy="6.5" r="2.3" fill="#ffffff" />
        <circle cx="5" cy="17.5" r="2.3" fill="#ffffff" />
        <circle cx="19" cy="12" r="2.3" fill="#ffffff" />
      </SvgIcon>
    );
  }

  return (
    <SvgIcon viewBox="0 0 24 24" titleAccess="Groq">
      <path
        d="M12.2 2.1c-1.1 2.8-4.7 5.4-4.7 9.3 0 1.3.5 2.3 1.3 3.1-.1-2.2 1-3.9 2.7-5.6-.1 3.1 3.1 4.3 3.1 7.2 0 1.4-.8 2.8-2.4 3.5 3.5-.2 6-2.8 6-6.4 0-4.4-4.2-7.2-6-11.1Z"
        fill="#ffffff"
      />
      <path
        d="M8.1 15.8c-.2 2.2 1.5 4.1 3.9 4.1-1.2-.7-1.7-1.7-1.7-2.8 0-.8.3-1.5.8-2.2-.9.4-1.7.6-3 .9Z"
        fill="#ffffff"
      />
    </SvgIcon>
  );
}
