import React from 'react';
import { createRoot } from 'react-dom/client';
import { CssBaseline, GlobalStyles } from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';
import './i18n/config';
import SettingsView from './components/SettingsView';
import SimulationView from './components/SimulationView';
import UpdateNotifier from './components/UpdateNotifier';
import { useAppStore } from './store/app-store';
import { appTheme } from './theme';

const windowKind = new URLSearchParams(window.location.search).get('window') === 'settings' ? 'settings' : 'simulation';
const simulationSurface = windowKind === 'simulation';

function App() {
    const { i18n } = useTranslation();
    const initialized = useAppStore(state => state.initialized);
    const initialize = useAppStore(state => state.initialize);
    const languagePreference = useAppStore(state => state.settings?.language);
    const systemLanguage = useAppStore(state => state.systemLanguage);

    React.useEffect(() => {
        void initialize().then(bootstrap => {
            void i18n.changeLanguage(bootstrap.language);
        });
    }, [i18n, initialize]);

    React.useEffect(() => {
        if (!languagePreference) return;
        void i18n.changeLanguage(languagePreference === 'system' ? systemLanguage : languagePreference);
    }, [i18n, languagePreference, systemLanguage]);

    if (!initialized) return null;

    return (
        <>
            {windowKind === 'settings' ? <SettingsView /> : <SimulationView />}
            {windowKind === 'settings' && <UpdateNotifier />}
        </>
    );
}

const container = document.getElementById('root');
if (container) {
    createRoot(container).render(
        <React.StrictMode>
            <ThemeProvider theme={appTheme} defaultMode='system'>
                <CssBaseline enableColorScheme />
                <GlobalStyles
                    styles={{
                        html: {
                            width: '100%',
                            height: '100%',
                            overflow: 'hidden',
                            ...(simulationSurface && { backgroundColor: 'transparent !important' }),
                        },
                        body: {
                            width: '100%',
                            height: '100%',
                            margin: 0,
                            overflow: 'hidden',
                            ...(simulationSurface && { backgroundColor: 'transparent !important' }),
                        },
                        '#root': {
                            width: '100%',
                            height: '100%',
                            ...(simulationSurface && { backgroundColor: 'transparent' }),
                        },
                        '*': { boxSizing: 'border-box' },
                    }}
                />
                <App />
            </ThemeProvider>
        </React.StrictMode>
    );
}
