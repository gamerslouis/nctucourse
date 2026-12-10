import React from 'react';
import { makeStyles } from 'tss-react/mui';
import List from '@mui/material/List';
import Divider from '@mui/material/Divider';

const useStyles = makeStyles()((theme) => ({
    root: {
        width: '100%',
        backgroundColor: theme.palette.background.paper,
    }
}));

export default function CourseList(props) {
    const { classes } = useStyles();
    const { courseListItems } = props
    // let items = courseListItems
    let items = [[], ...courseListItems].reduce((a, c, i) =>
        a.concat(<Divider variant="fullWidth" component="li" key={100000 + i} />, c)
    ).slice(1)
    return (
        <List className={classes.root} dense>
            {items}
        </List>
    );
}