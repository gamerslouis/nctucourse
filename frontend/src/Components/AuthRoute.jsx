import React, { useEffect } from 'react'
import { useSelector } from 'react-redux'
import { FETCH_STATUS } from '../Redux/Actions/index'

// Wraps a page element: renders it only for a signed-in user. Anonymous visitors get a full page
// navigation (not a router redirect) to the landing page with the login hint.
const AuthRoute = ({ children }) => {
    const user = useSelector(state => state.user)
    const settled = user.status === FETCH_STATUS.SUCCESS || user.status === FETCH_STATUS.FAIL
    const redirect = settled && user.is_anonymous

    useEffect(() => {
        if (redirect) window.location.href = '/?info=1'
    }, [redirect])

    if (settled && !user.is_anonymous) return children
    return <div></div>
}

export default AuthRoute
