import { Button as MuiButton, LinearProgress, TableCell as MuiTableCell } from "@mui/material";
import { withStyles } from 'tss-react/mui';
import { lightBlue } from "@mui/material/colors"
import styled from "styled-components"

export const Base = styled.div`
    width: 100%;

    overflow-y: auto;
`

export const ButtonGroup = styled.div`
    width: 100%;
    
    display: inline-flex;
    
    margin-bottom: 8px;
    border-bottom: 2px solid rgba(224, 224, 224, 1);
`

export const Button = withStyles(MuiButton, {
    root: {
        flexGrow: 1
    }
})

export const TableCell = withStyles(MuiTableCell, theme => ({
    sizeSmall: {
        padding: "6px 4px",
        "&:last-child": { paddingRight: 4 },
        [theme.breakpoints.down('md')]: {
            paddingTop: 10,
            paddingBottom: 10
        }
    }
}))

// "root" (not "sizeSmall") so that a className passed by the user, e.g. lastProgress, still overrides it
export const ProgressCell = withStyles(TableCell, {
    root: {
        padding: "0px 0px 1px 12px"
    }
})

export const LinearProgressBlue = withStyles(LinearProgress, theme => ({
    colorPrimary: {
        backgroundColor: lightBlue['A100']
    },
    barColorPrimary: {
        backgroundColor: lightBlue['A700']
    }
}))