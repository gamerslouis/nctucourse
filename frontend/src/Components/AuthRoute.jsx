import React from 'react'
import { useSelector } from 'react-redux'
import { FETCH_STATUS } from '../Redux/Actions/index'

// Wraps a page element: renders it only for a signed-in user. Anonymous visitors get a full page
// navigation (not a router redirect) to the landing page with the login hint.
const AuthRoute = ({ children }) => {
    const user = useSelector(state => state.user)

    if ((user.status !== FETCH_STATUS.SUCCESS) && (user.status !== FETCH_STATUS.FAIL)) return <div></div>
    if (!user.is_anonymous) return children
    window.location.href = '/?info=1'
    return <div></div>
}

export default AuthRoute
