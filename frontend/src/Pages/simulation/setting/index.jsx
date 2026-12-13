import React from 'react'
import { connect } from 'react-redux'
import { withStyles } from 'tss-react/mui';
import SwipeableDrawer from '@mui/material/SwipeableDrawer';
import List from '@mui/material/List';
import Divider from '@mui/material/Divider';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemSecondaryAction from '@mui/material/ListItemSecondaryAction';
import ListItemText from '@mui/material/ListItemText';
import ListSubheader from '@mui/material/ListSubheader';
import SubjectIcon from '@mui/icons-material/Subject';
import SportsBaseballIcon from '@mui/icons-material/SportsBaseball';
import DateRangeIcon from '@mui/icons-material/DateRange';
import ViewDayIcon from '@mui/icons-material/ViewDay';
import DeleteIcon from '@mui/icons-material/Delete';
import SettingsIcon from '@mui/icons-material/Settings';
import RoomIcon from '@mui/icons-material/Room';
import GetAppIcon from '@mui/icons-material/GetApp';
import TranslateIcon from '@mui/icons-material/Translate';
import Fab from '@mui/material/Fab';
import Switch from '@mui/material/Switch';
import { actions, clearAllUserCourse, updateSetting, loadSavedSettings } from '../../../Redux/Actions/index'
import { DownloadAsImage } from '../../../Util/dataUtil/imageExport';

const styles = theme => ({
    fab: {
        position: 'absolute',
        bottom: 70,
        right: theme.spacing(2),
    },
    listContainer: {
        width: 250
    }
})

class Setting extends React.Component {
    constructor(porps) {
        super(porps)
        this.state = { show: false }
    }

    componentDidMount() {
        this.props.loadSavedSettings()
    }

    render() {
        const { classes, clearCourse, mobile, settings, updateSetting } = this.props
        const { show } = this.state
        const SettingList = () => (
            <div className={classes.listContainer}>
                <List subheader={<ListSubheader>Settings</ListSubheader>}>
                    <ListItem>
                        <ListItemIcon>
                            <SportsBaseballIcon />
                        </ListItemIcon>
                        <ListItemText primary="隱藏大一體育" />
                        <ListItemSecondaryAction>
                            <Switch
                                edge="end"
                                onChange={(event, value) => updateSetting('ignoreFreshPhysical', value)}
                                checked={settings.ignoreFreshPhysical}
                            />
                        </ListItemSecondaryAction>
                    </ListItem>
                    <ListItem>
                        <ListItemIcon>
                            <SubjectIcon />
                        </ListItemIcon>
                        <ListItemText primary="隱藏大一英文" />
                        <ListItemSecondaryAction>
                            <Switch
                                edge="end"
                                onChange={(event, value) => updateSetting('ignoreFreshEnglish', value)}
                                checked={settings.ignoreFreshEnglish}
                            />
                        </ListItemSecondaryAction>
                    </ListItem>
                    <ListItem>
                        <ListItemIcon>
                            <DateRangeIcon />
                        </ListItemIcon>
                        <ListItemText primary="顯示周末" />
                        <ListItemSecondaryAction>
                            <Switch
                                edge="end"
                                onChange={(event, value) => updateSetting('showWeekend', value)}
                                checked={settings.showWeekend}
                            />
                        </ListItemSecondaryAction>
                    </ListItem>
                    <ListItem>
                        <ListItemIcon>
                            <ViewDayIcon />
                        </ListItemIcon>
                        <ListItemText primary="擴展課表" />
                        <ListItemSecondaryAction>
                            <Switch
                                edge="end"
                                onChange={(event, value) => updateSetting('extendTimetable', value)}
                                checked={settings.extendTimetable}
                            />
                        </ListItemSecondaryAction>
                    </ListItem>
                    <ListItem>
                        <ListItemIcon>
                            <RoomIcon />
                        </ListItemIcon>
                        <ListItemText primary="顯示教室代碼" />
                        <ListItemSecondaryAction>
                            <Switch
                                edge="end"
                                onChange={(event, value) => updateSetting('showRoomCode', value)}
                                checked={settings.showRoomCode}
                            />
                        </ListItemSecondaryAction>
                    </ListItem>
                    <ListItem>
                        <ListItemIcon>
                            <TranslateIcon />
                        </ListItemIcon>
                        <ListItemText primary="使用新版代碼" />
                        <ListItemSecondaryAction>
                            <Switch
                                edge="end"
                                onChange={(event, value) => updateSetting('newTimeCode', value)}
                                checked={settings.newTimeCode}
                            />
                        </ListItemSecondaryAction>
                    </ListItem>
                    {!mobile &&
                        <ListItem>
                            <ListItemIcon>
                                <ViewDayIcon />
                            </ListItemIcon>
                            <ListItemText primary="隱藏超出文字" />
                            <ListItemSecondaryAction>
                                <Switch
                                    edge="end"
                                    onChange={(event, value) => updateSetting('hideOverflowText', value)}
                                    checked={settings.hideOverflowText}
                                />
                            </ListItemSecondaryAction>
                        </ListItem>}
                    <Divider />
                    <ListItemButton onClick={() => { if (window.confirm('是否確定清除所有課程、收藏課程與自訂課程')) clearCourse() }}>
                        <ListItemIcon>
                            <DeleteIcon />
                        </ListItemIcon>
                        <ListItemText id="switch-list-label-wifi" primary="清除所有課程" />
                    </ListItemButton>
                    <ListItemButton onClick={() => {
                        let ele = document.getElementById('timetable')
                        if (ele == null) {
                            window.alert("請先切至課表頁面，再次點選匯出課表")
                            return
                        }
                        let temp = settings.hideOverflowText
                        updateSetting('hideOverflowText', false)
                        DownloadAsImage(document.getElementById("timetable"), 
                            () => updateSetting('hideOverflowText', temp))
                    }}>
                        <ListItemIcon>
                            <GetAppIcon />
                        </ListItemIcon>
                        <ListItemText id="switch-list-label-wifi" primary="匯出課表" />
                    </ListItemButton>
                </List>
            </div>
        )
        if (mobile) {
            return (
                <SettingList />
            )
        }
        else {
            return (
                <React.Fragment>
                    <Fab aria-label="設定" size="small" color="secondary"
                        className={classes.fab} onClick={() => this.setState({ show: true })}>
                        <SettingsIcon />
                    </Fab>
                    <SwipeableDrawer
                        anchor="right"
                        open={show}
                        onClose={() => this.setState({ show: false })}
                        onOpen={() => this.setState({ show: true })}
                    >
                        <SettingList />
                    </SwipeableDrawer>
                </React.Fragment>
            )
        }
    }
}

const mapStateToProps = (state) => ({
    settings: state.courseSim.settings
})

const mapDispatchToProps = (dispatch, ownProps) => ({
    storeQuery: value => dispatch(actions.courseSim.query.store(value)),
    clearCourse: () => dispatch(clearAllUserCourse(ownProps.semester)),
    updateSetting: (key, value) => dispatch(updateSetting(key, value)),
    loadSavedSettings: () => dispatch(loadSavedSettings())
})

export default connect(mapStateToProps, mapDispatchToProps)(withStyles(Setting, styles))

