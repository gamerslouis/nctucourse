import { Button, Grid as MuiGrid, IconButton, Paper, Tab as MuiTab } from "@mui/material";
import { withStyles } from 'tss-react/mui';
import styled from "styled-components"

export const Base = styled.div`
    height: 100%;

    padding: 0px 24px;
`

export const ContainerGrid = withStyles(MuiGrid, {
    root: { height: "100%" }
})
export const ContainerPaper = withStyles(Paper, {
    root: {
        height: "100%",
        position: "relative"
    }
})

export const CollapsePaper = withStyles(Paper, theme => ({
    root: {
        width: `calc(100% - ${theme.spacing(4)})`,
        display: "inline-flex",
        alignItems: "center",
        margin: `${theme.spacing(1)} ${theme.spacing(2)} 28px`,
        padding: `${theme.spacing(1)} ${theme.spacing(2)}`,
        fontWeight: "bold",
        fontSize: "16px"
    }
}))
export const CollapseText = styled.span`
    margin-left: 12px;
    margin-right: auto;
`
export const CollapseButton = withStyles(IconButton, {
    root: { padding: 2 }
})
export const CollapseSave = withStyles(Button, {
    root: {
        minWidth: 40,
        padding: 2,
        color: '#8A6D3B',
        fontWeight: 500
    }
})

export const Tab = withStyles(MuiTab, {
    root: { minWidth: 0 }
})
export const TabPanel = styled.div`
    padding: 16px;
`