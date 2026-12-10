import { IconButton as MuiIconButton, Paper, Typography as MuiTypography } from "@mui/material";
import { withStyles } from 'tss-react/mui';
import styled from "styled-components";

export const Base = styled.div`
    width: ${props => props.$mobile ? "100vw" : "100%"};
    height: 100%;

    display: flex;
    flex-direction: column;
    justify-content: end;

    position: ${props => props.$mobile ? "fixed" : "absolute"};
    left: 0;
    bottom: 0;

    ${props => props.$mobile && "margin-bottom: 106px;"}

    pointer-events: none;
`

export const Background = styled.div`
    width: 100%;
    height: 100vh;

    ${props => !props.$open && "visibility: hidden;"}

    flex-grow: 1;
    flex-basis: 0;
    flex-shrink: 1;

    border-top-left-radius: 4px;
    border-top-right-radius: 4px;

    background-color: rgba(0, 0, 0, .3);
    opacity: ${props => props.$open ? 1 : 0};

    pointer-events: initial;

    transition: opacity .3s, visibility .3s;
`

export const Title = styled.div`
    width: 100%;
    height: 50px;

    display: inline-flex;
    align-items: center;

    padding: 0px 28px;
    border-top: 1px solid rgba(0, 0, 0, .24);

    color: rgba(0, 0, 0, 0.73);
    background: white;

    cursor: pointer;
    user-select: none;
    pointer-events: initial;

    ${props => !props.$open && `
        border-top-left-radius: 4px;
        border-top-right-radius: 4px;
        box-shadow: 0px -2px 1px -1px rgb(0 0 0 / 20%);
    `}
`

export const Typography = withStyles(MuiTypography, {
    root: { flexGrow: 1 }
})

export const IconButton = withStyles(MuiIconButton, {
    root: { padding: 6 }
})

export const CollapseBase = styled.div`
    width: 100%;
    height: 40vh;
    min-height: 150px;

    padding: 8px 12px;
    border-top: 1px solid rgba(0, 0, 0, .12);
    
    background: white;

    pointer-events: initial;
`

export const ContainerPaper = withStyles(Paper, theme => ({
    root: {
        height: "100%",
        padding: theme.spacing(1),
        background: "#fafafa",
        overflowY: "auto"
    }
}))