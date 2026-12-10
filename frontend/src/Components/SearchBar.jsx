import React from 'react';
import withStyles from '@mui/styles/withStyles';
import Paper from '@mui/material/Paper';
import IconButton from '@mui/material/IconButton';
import SearchIcon from '@mui/icons-material/Search';
import InputBase from '@mui/material/InputBase';

const style = (theme) => ({
    input: {
        marginLeft: theme.spacing(1),
        flex: 1,
    }
})

const SearchBar = ({ className, style, onChange, onSearch, classes, value }) =>
    <Paper className={className} style={{ display: 'flex', ...style }}>
        <InputBase
            className={classes.input}
            placeholder="課名/課號/老師"
            onKeyDown={(e) => { if (e.keyCode === 13) onSearch(e) }}
            onChange={onChange}
            value={value}
        />
        <div>
            <IconButton
                type="submit"
                aria-label="search"
                color="secondary"
                onClick={onSearch}
                size="large">
                <SearchIcon />
            </IconButton>
        </div>
    </Paper>

export default withStyles(style)(SearchBar)