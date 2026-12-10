import React from 'react';
import { connect } from 'react-redux'
import withStyles from '@mui/styles/withStyles';
import IconButton from '@mui/material/IconButton';
import DeleteIcon from '@mui/icons-material/Delete';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import OutlinedInput from '@mui/material/OutlinedInput';
import InputAdornment from '@mui/material/InputAdornment';
import FormControl from '@mui/material/FormControl';
import ClearIcon from '@mui/icons-material/Clear';
import CourseList from '../../../Components/CourseList'
import CourseListItem from '../../../Components/CourseListItem'
import { removeCollectCourse, toggleCollectCourseVisible } from '../../../Redux/Actions/index'


const styles = (theme) => ({
    root: {
        width: '100%',
        height: '100%',
        backgroundColor: theme.palette.background.paper,
        display: 'flex',
        flexDirection: 'column'
    },
    filter: {
        paddingLeft: theme.spacing(2),
        paddingRight: theme.spacing(2)
    },
    list: {
        overflowY: 'scroll'
    }
});

class CollectList extends React.Component {
    constructor(props) {
        super(props)
        this.state = {
            filter: ''
        }
        this.handleChange = this.handleChange.bind(this)
    }

    handleChange(key) {
        return (e) => {
            this.setState({
                [key]: e.target.value
            })
        }
    }

    render() {
        const { classes, courseIds, allCourses, removeCourse, timetableIds, setTimetableVisible } = this.props
        const { filter } = this.state
        const typeOrder = ['必修', '選修', '通識', '體育', '外語', '軍訓']
        return (
            <div className={classes.root}>
                <div className={classes.filter}>
                    <FormControl
                        fullWidth
                        margin="normal"
                        className={classes.filter}
                    >
                        <OutlinedInput
                            id="course-list-filter-text"
                            placeholder="filter"
                            margin="dense"
                            value={this.state.filter}
                            onChange={this.handleChange('filter')}
                            endAdornment={
                                <InputAdornment position="end">
                                    <IconButton
                                        aria-label="clear filter"
                                        onClick={() => this.setState({ filter: '' })}
                                        size="large">
                                        <ClearIcon />
                                    </IconButton>
                                </InputAdornment>
                            }
                        />
                    </FormControl>
                </div>
                <div>
                    <CourseList courseListItems={Array.from(courseIds).map(ele => allCourses[ele])
                        .filter(ele => filter === '' | ele.cos_cname.indexOf(filter) !== -1)
                        .sort((a, b) => typeOrder.indexOf(a.cos_type) - typeOrder.indexOf(b.cos_type))
                        .map(ele =>
                            <CourseListItem
                                key={ele.cos_id}
                                course={ele}
                                multiAction={2}
                                actions={
                                    <React.Fragment>
                                        {
                                            timetableIds.has(ele.cos_id) ?
                                                (<IconButton
                                                edge="end"
                                                onClick={() => setTimetableVisible(ele.cos_id, false)}
                                                size="large">
                                                    <VisibilityIcon />
                                                </IconButton>) :
                                                (<IconButton
                                                edge="end"
                                                onClick={() => setTimetableVisible(ele.cos_id, true)}
                                                size="large">
                                                    <VisibilityOffIcon />
                                                </IconButton>
                                                )

                                        }
                                        <IconButton edge="end" onClick={() => removeCourse(ele.cos_id)} size="large">
                                            <DeleteIcon />
                                        </IconButton>
                                    </React.Fragment>
                                }
                            />)}
                    />
                </div>
            </div>
        );
    }
}

const mapStateToProps = (state) => ({
    courseIds: state.courseSim.collect.courseIds,
    timetableIds: state.courseSim.timetable.courseIds,
    allCourses: state.courseSim.database.courses
})

const mapDispatchToProps = (dispatch) => ({
    removeCourse: (courseId) => {
        dispatch(removeCollectCourse(courseId))
    },
    setTimetableVisible: (courseId, visible) => {
        dispatch(toggleCollectCourseVisible(courseId, visible))
    }
})

export default connect(mapStateToProps, mapDispatchToProps)(withStyles(styles)(CollectList))
