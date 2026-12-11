import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import './index.css'
import App from './App.tsx'
import { createI18n } from './config/i18n'
import { useSettingsStore } from './store/useSettingsStore'

const i18n = createI18n({ lng: useSettingsStore.getState().uiLocale })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nextProvider i18n={i18n}>
      <App />
    </I18nextProvider>
  </StrictMode>,
)
