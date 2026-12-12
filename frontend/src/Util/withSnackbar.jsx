import React from 'react';
import { useSnackbar } from 'notistack';

// notistack 3 removed the withSnackbar HOC; this keeps its v1 contract
// (injects the enqueueSnackbar / closeSnackbar props).
export const withSnackbar = (Component) => {
    const WithSnackbar = React.forwardRef((props, ref) => {
        const { enqueueSnackbar, closeSnackbar } = useSnackbar();
        return <Component ref={ref} {...props} enqueueSnackbar={enqueueSnackbar} closeSnackbar={closeSnackbar} />;
    });
    WithSnackbar.displayName = `withSnackbar(${Component.displayName || Component.name || 'Component'})`;
    return WithSnackbar;
};
