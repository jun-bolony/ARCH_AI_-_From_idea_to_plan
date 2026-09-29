// Shared global scrollbar styling.
//
// Chrome / Edge / Safari pick up the ::-webkit-scrollbar pseudo-elements
// and get a slim, dark-themed scrollbar that matches the app palette.
// Firefox keeps the native scrollbar, which is acceptable for this
// project (and avoids adding a browser-specific CSS property that
// TypeScript's CSS typing may not fully recognize).
//
// The object is intentionally typed as a plain literal so it can be
// spread into a GlobalStyles.styles array without fighting MUI's
// Interpolation<Theme> typing at the call site.

export const globalScrollbarStyles = {
  '*::-webkit-scrollbar': {
    width: 8,
    height: 8,
  },
  '*::-webkit-scrollbar-track': {
    background: 'transparent',
  },
  '*::-webkit-scrollbar-thumb': {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderRadius: 4,
  },
  '*::-webkit-scrollbar-thumb:hover': {
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
};