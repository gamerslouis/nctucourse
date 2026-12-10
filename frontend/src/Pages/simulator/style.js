import { Fab } from "@mui/material";
import withStyles from '@mui/styles/withStyles';
import styled from "styled-components"

export const Base = styled.div`
    height: calc(100vh - 130px);
    max-height: calc(100vh - 130px);
`

export const LoadingContext = styled.div`
    height: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
`

export const OptionFab = withStyles(theme => ({
    root: {
        position: 'absolute',
        bottom: 70,
        right: theme.spacing(2)
    }
}))(Fab)