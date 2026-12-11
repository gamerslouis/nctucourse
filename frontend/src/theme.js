import { createTheme } from '@mui/material/styles';

// MUI v5 changed several theme defaults. The values below keep the look the app had on MUI v4.

// v4 default palette (v5 switched to different blues/purples/...).
const v4Palette = {
    primary: { light: '#7986cb', main: '#3f51b5', dark: '#303f9f', contrastText: '#fff' },
    secondary: { light: '#ff4081', main: '#f50057', dark: '#c51162', contrastText: '#fff' },
    error: { light: '#e57373', main: '#f44336', dark: '#d32f2f', contrastText: '#fff' },
    warning: { light: '#ffb74d', main: '#ff9800', dark: '#f57c00', contrastText: 'rgba(0, 0, 0, 0.87)' },
    info: { light: '#64b5f6', main: '#2196f3', dark: '#1976d2', contrastText: '#fff' },
    success: { light: '#81c784', main: '#4caf50', dark: '#388e3c', contrastText: 'rgba(0, 0, 0, 0.87)' },
    text: { secondary: 'rgba(0, 0, 0, 0.54)' },
    background: { default: '#fafafa' },
};

// v4 default component props / styles that differ from v5.
const v4Components = {
    // v4 default variant was "standard" (v5: "outlined")
    MuiTextField: { defaultProps: { variant: 'standard' } },
    MuiFormControl: { defaultProps: { variant: 'standard' } },
    MuiSelect: { defaultProps: { variant: 'standard' } },
    // v4 default color of selection controls was "secondary" (v5: "primary")
    MuiCheckbox: { defaultProps: { color: 'secondary' } },
    MuiRadio: { defaultProps: { color: 'secondary' } },
    MuiSwitch: { defaultProps: { color: 'secondary' } },
    // v4 default Button color was "default" (black text); the closest v5 equivalent is "inherit"
    MuiButton: {
        defaultProps: { color: 'inherit' },
        variants: [
            { props: { color: 'inherit', variant: 'outlined' }, style: { borderColor: 'rgba(0, 0, 0, 0.23)' } },
        ],
    },
    // v4 Tabs: pink (secondary) indicator and inherited text color (v5: primary for both)
    MuiTabs: { defaultProps: { indicatorColor: 'secondary', textColor: 'inherit' } },
    MuiTab: { styleOverrides: { textColorInherit: { opacity: 0.7 } } },
    // v4 TableCell size="small" padding was 6px 24px 6px 16px (v5: 6px 16px)
    MuiTableCell: {
        styleOverrides: { sizeSmall: { padding: '6px 24px 6px 16px', '&:last-child': { paddingRight: 16 } } },
    },
    // v4 DialogContentText had a 12px bottom margin
    MuiDialogContentText: { styleOverrides: { root: { marginBottom: 12 } } },
    // v4 IconButton size="small" padding was 3px (v5: 5px)
    MuiIconButton: { styleOverrides: { sizeSmall: { padding: 3 } } },
    // v4 SwipeableDrawer did not keep its content mounted while closed
    MuiSwipeableDrawer: { defaultProps: { ModalProps: { keepMounted: false } } },
    // v4 DialogContent padding was 8px 24px, also below a DialogTitle
    MuiDialogContent: {
        styleOverrides: { root: { padding: '8px 24px', '.MuiDialogTitle-root + &': { paddingTop: 8 } } },
    },
};

// Theme with the v4 palette/component defaults (v5 default breakpoints and font) for the small nested themes.
export const createV4Theme = (options = {}) => {
    const { palette, components, ...rest } = options;
    const base = createTheme({
        palette: { ...v4Palette, ...palette },
        components: { ...v4Components, ...components },
        ...rest,
    });
    // v4 CssBaseline styled the body with typography.body2 (v5: body1), i.e. 14px instead of 16px
    return createTheme(base, { components: { MuiCssBaseline: { styleOverrides: { body: base.typography.body2 } } } });
};
