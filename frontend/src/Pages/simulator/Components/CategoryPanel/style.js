import {
    Accordion as MuiAccordion,
    AccordionDetails as MuiAccordionDetails,
    AccordionSummary as MuiAccordionSummary,
} from "@mui/material";
import { withStyles } from 'tss-react/mui';
import styled from "styled-components"

export const Base = styled.div`
    width: 100%;
`

export const ButtonGroup = styled.div`
    width: 100%;
    
    display: inline-flex;
    
    margin-bottom: 8px;
    border-bottom: 2px solid rgba(224, 224, 224, 1);
`

export const Accordion = withStyles(MuiAccordion, {
    root: {
        border: "1px solid rgba(0, 0, 0, .125)",
        boxShadow: "none",
        "&:not(:last-child)": {
            borderBottom: 0
        },
        "&:before": {
            display: "none"
        },
        "&.Mui-expanded": {
            margin: "auto"
        }
    },
})

export const AccordionSummary = withStyles(MuiAccordionSummary, {
    root: {
        marginBottom: -1,
        borderBottom: "1px solid rgba(0, 0, 0, .125)",
        backgroundColor: "rgba(0, 0, 0, .03)",
        "&.Mui-expanded": {
            minHeight: 56
        }
    },
    content: {
        margin: 0,
        fontSize: "1rem",
        "&.Mui-expanded": {
            margin: 0
        }
    },
})

export const AccordionDetails = withStyles(MuiAccordionDetails, (theme) => ({
    root: { padding: theme.spacing(1) }
}))
