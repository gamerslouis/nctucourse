import React from 'react'
import { connect } from 'react-redux'
import { fetchUserInfo, FETCH_STATUS } from '../Redux/Actions/index'

class AuthenticationProvider extends React.Component {
    componentDidMount() {
        this.props.fetchUser()
    }

    render() {
        return (
            <React.Fragment>
                {this.props.children}
            </React.Fragment>
        )
    }
}

// The guard reads the store (not props): the props are the same stale snapshot when React
// StrictMode runs the mount effect twice in dev.
const mapDispatchToProps = (dispatch) => ({
    fetchUser: () => dispatch((_, getState) => {
        const { status } = getState().user
        if (status !== FETCH_STATUS.FETCHING && status !== FETCH_STATUS.SUCCESS)
            dispatch(fetchUserInfo())
    })
})

export default connect(null, mapDispatchToProps)(AuthenticationProvider)