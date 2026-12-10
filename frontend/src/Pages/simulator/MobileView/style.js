import { BottomNavigation as MuiBottomNavigation } from "@mui/material";
import { withStyles } from 'tss-react/mui';
import styled from "styled-components"

export const Base = styled.div`
    width: 100%;
    height: 100%;
`

export const BottomNavigation = withStyles(MuiBottomNavigation, {
    root: {
        width: "100vw",
        position: "fixed",
        bottom: 0,
        marginBottom: 50,
        borderTop: "2px solid rgba(224, 224, 224, 1)"
    }
})

export const PanelContainer = styled.div`
    width: 100%;

    padding-top: 8px;
    padding-bottom: 110px;
`