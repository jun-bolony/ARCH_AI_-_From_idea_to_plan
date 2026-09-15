// Root component: theme, global resets, and application routing.
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  CssBaseline,
  GlobalStyles,
  ThemeProvider,
  createTheme,
} from '@mui/material';
import ChatPage from './pages/ChatPage';

const theme = createTheme({
  palette: {
    mode: 'dark',
  },
});

const globalStyles = (
  <GlobalStyles
    styles={{
      'html, body, #root': {
        height: '100%',
        margin: 0,
        padding: 0,
      },
      body: {
        overflow: 'hidden',
      },
    }}
  />
);

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {globalStyles}
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<ChatPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;