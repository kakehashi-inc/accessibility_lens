import { alpha, createTheme } from '@mui/material/styles';

export const appTheme = createTheme({
    cssVariables: true,
    colorSchemes: {
        light: {
            palette: {
                primary: { main: '#3157d5' },
                secondary: { main: '#7467d8' },
                background: { default: '#f4f6fb', paper: '#ffffff' },
                text: { primary: '#17213a', secondary: '#5f6b85' },
            },
        },
        dark: {
            palette: {
                primary: { main: '#9bb4ff' },
                secondary: { main: '#b9adff' },
                background: { default: '#111522', paper: '#191f30' },
                text: { primary: '#f3f5ff', secondary: '#abb5d0' },
            },
        },
    },
    typography: {
        fontFamily: 'Inter, "SF Pro Display", "SF Pro Text", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        h5: { fontWeight: 720, letterSpacing: '-0.02em' },
        h6: { fontWeight: 700, letterSpacing: '-0.015em' },
        subtitle2: { fontWeight: 700, letterSpacing: '0.01em' },
        button: { fontWeight: 680, textTransform: 'none' },
    },
    shape: { borderRadius: 14 },
    components: {
        MuiPaper: {
            styleOverrides: {
                root: ({ theme }) => ({
                    backgroundImage: 'none',
                    border: `1px solid ${alpha(theme.palette.divider, 0.72)}`,
                }),
            },
        },
        MuiButton: { defaultProps: { disableElevation: true } },
        MuiSlider: { styleOverrides: { thumb: { width: 16, height: 16 } } },
    },
});
