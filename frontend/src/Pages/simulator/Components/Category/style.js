import {
    Accordion as MuiAccordion,
    AccordionDetails as MuiAccordionDetails,
    AccordionSummary as MuiAccordionSummary,
    Paper as MuiPaper,
} from "@mui/material";

import { withStyles } from 'tss-react/mui';

export const Accordion = withStyles(MuiAccordion, {
    root: {
        margin: "0px 12px 8px",
        boxShadow: "none",
        "&:not(:last-child)": {
            borderBottom: 0
        },
        "&:before": {
            display: "none"
        },
        "&.Mui-expanded": {
            margin: "0px 12px 8px"
        }
    },
})

export const AccordionSummary = withStyles(MuiAccordionSummary, {
    root: {
        minHeight: 44,
        marginBottom: -1,
        padding: 0,
        borderBottom: "2px solid rgba(0, 0, 0, .25)",
        transition: "border-bottom .15s cubic-bezier(0.4, 0, 0.2, 1)",
        "&.Mui-expanded": {
            minHeight: 48,
            borderBottom: "1px solid rgba(0, 0, 0, .125)"
        }
    },
    content: {
        display: "inline-flex",
        justifyContent: "start",
        alignItems: "center",
        margin: 0,
        padding: 6,
        fontSize: "1rem",
        "&.Mui-expanded": {
            margin: 0
        },
        "& > div": {
            height: 36,
            padding: 6
        },
        "& > p": { flexGrow: 1 },
        "& > button": {
            padding: 6,
            opacity: 0,
            visibility: "hidden",
            transition: "visibility 300ms cubic-bezier(0.4, 0, 0.2, 1) 0ms, opacity 300ms cubic-bezier(0.4, 0, 0.2, 1) 0ms"
        },
        "&.Mui-expanded > button": {
            opacity: 1,
            visibility: "visible"
        }
    },
    // v4 expand icon was an IconButton (margin-right -12px, padding overridden to 6px); v5 has a bare wrapper
    expandIconWrapper: { padding: 6, marginRight: -12 }
})

export const AccordionDetails = withStyles(MuiAccordionDetails, (theme) => ({
    root: { padding: `${theme.spacing(1)} 0px` }
}))

export const Paper = withStyles(MuiPaper, theme => ({
    root: {
        width: "100%",
        padding: theme.spacing(1),
        background: "#fafafa"
    }
}))