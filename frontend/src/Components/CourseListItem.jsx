import React from 'react';
import { useDispatch, useSelector } from 'react-redux'
import { makeStyles } from 'tss-react/mui';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import GradeIcon from '@mui/icons-material/Grade';
import { makeInfoPageUrl, origin_time_key_to_new } from '../Util/dataUtil/course'
import { canHover, cancelHoverCourse, hoverCourse } from '../Redux/Actions/index'
import { CourseTypeColorMap } from '../Util/style'


const useStyles = makeStyles()((theme) => ({
    root: {
        width: '100%',
        backgroundColor: theme.palette.background.paper,
    },
    subtext: {
        float: 'right',
        display: 'inline-flex',
        alignItems: 'center'
    },
    twoAction: {
        '&& > .MuiListItemButton-root': {
            paddingRight: 96
        }
    },
    threeAction: {
        '&& > .MuiListItemButton-root': {
            paddingRight: 144
        }
    },
    cardRoot: {
        marginRight: theme.spacing(1),
        marginBottom: 1
    }
}));

function begdeLebalPipe(key, course, briefMap) {
    let label = briefMap[key][1]
    if(key === 'A504' && course['meta'] !== undefined && course['meta']['geci'] !== undefined) {
        return [key, `[${course['meta']['geci']}]${label}`]
    }
    return [key, label]
}

const CourseListItem = (props) => {
    const { classes } = useStyles();
    const { course, onClick, actions, multiAction } = props
    const newTimeCode = useSelector(state => state.courseSim.settings.newTimeCode)
    const begdeClasses = ['#ff7675', '#ffeaa7', '#55efc4', '#74b9ff'] // palette/cn
    const briefMap = {
        'A501': [1, '核心(人文)'],
        'A502': [1, '核心(社會)'],
        'A503': [1, '核心(自然)'],
        'A504': [2, '跨院'],
        'A505': [3, '校基本'],
        'Z101': [1,'基本素養'], 
        'Z102': [1,'基本素養'], 
        'Z103': [1,'基本素養'], 
        'Z104': [1,'基本素養'], 
        'Z105': [2,'領域課程-人文與美學'], 
        'Z106': [2,'領域課程-個人、社會與文化'], 
        'Z107': [2,'領域課程-公民與倫理思考'], 
        'Z108': [2,'領域課程-社會中的科技與自然'], 
    }
    let realOnClick
    if (!onClick) realOnClick = (courseId) => { if (!course.custom) window.open(makeInfoPageUrl(courseId)) }
    else { realOnClick = onClick }
    const dispatch = useDispatch()
    const hovering = React.useRef(false)
    // removing an item from under the cursor unmounts it without a mouseleave
    React.useEffect(() => () => {
        if (hovering.current) dispatch(cancelHoverCourse())
    }, [dispatch])
    // on the <li> rather than the button, which the secondaryAction sits beside, so moving onto the
    // action buttons keeps the preview
    const hoverProps = canHover ? {
        onMouseEnter: () => {
            hovering.current = true
            dispatch(hoverCourse(course.cos_id))
        },
        onMouseLeave: () => {
            hovering.current = false
            dispatch(cancelHoverCourse())
        },
    } : {}
    return (<ListItem disablePadding secondaryAction={actions} {...hoverProps}
        className={multiAction === 2 ? classes.twoAction : multiAction === 3 ? classes.threeAction : undefined}
    >
        <ListItemButton dense onClick={e => realOnClick(course.cos_id)}>
        <ListItemText
            primary={
                <React.Fragment>
                    <div>
                        <Typography display='inline'>{course.cos_cname}</Typography>
                        <Typography variant='body2' display='inline'> {course.teacher}</Typography>
                    </div>
                    <div>
                        <div className={classes.subtext}>
                            {!course.custom && <Typography variant='body2' display='inline'>{course.cos_id.split('_')[1]}|</Typography>}
                            <Typography variant='body2' display='inline'>{
                            newTimeCode ? origin_time_key_to_new(course.cos_time) : course.cos_time
                            }|</Typography>
                            <GradeIcon fontSize="small" />
                            <Typography>{Number(course.cos_credit)}</Typography>
                        </div>
                        <Chip className={classes.cardRoot} size="small" label={course.cos_type}
                            style={{ backgroundColor: CourseTypeColorMap[course.cos_type] }} />
                        {Object.keys(briefMap)
                            .filter(key => course.brief_code.indexOf(key) !== -1)
                            .map(key => begdeLebalPipe(key, course, briefMap))
                            .map(([key, realLabel]) => <Chip key={key} className={classes.cardRoot} size="small" label={realLabel}
                                style={{ backgroundColor: begdeClasses[briefMap[key][0]] }} />)}
                        {course.lang === "1" && <Chip className={classes.cardRoot} size="small" label="英文授課"
                            style={{ backgroundColor: begdeClasses[0] }} />}
                    </div>
                </React.Fragment>
            }
        />
        </ListItemButton>
    </ListItem>)
}

export default CourseListItem;