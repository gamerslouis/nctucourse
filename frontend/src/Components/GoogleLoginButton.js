import React from 'react'
import axios from 'axios'
import GoogleButton from './GoogleButton'
import { api_url } from '../Util/dev'

const CSRF_COOKIE = 'csrftoken'

const readCookie = (name) => {
    const match = document.cookie.split('; ').find((c) => c.startsWith(name + '='))
    return match ? decodeURIComponent(match.slice(name.length + 1)) : null
}

// social-auth's begin view only accepts POST, so navigate to it with a real (top-level) form submit.
// The csrftoken cookie is only guaranteed after /api/csrf_token/ was called; in development the API is
// cross-origin without CSRF middleware, so a missing token is fine there.
const postToGoogleOAuth = async () => {
    try {
        await axios.get('/api/csrf_token/')
    } catch (e) {
        // still try the login; the backend decides
    }
    const form = document.createElement('form')
    form.method = 'POST'
    form.action = api_url('/api/login/google-oauth2/')
    const token = readCookie(CSRF_COOKIE)
    if (token) {
        const input = document.createElement('input')
        input.type = 'hidden'
        input.name = 'csrfmiddlewaretoken'
        input.value = token
        form.appendChild(input)
    }
    document.body.appendChild(form)
    form.submit()
}

export default function GoogleLoginButton(props) {
    const busy = React.useRef(false)
    const onClick = () => {
        if (busy.current) return
        busy.current = true
        postToGoogleOAuth().finally(() => { busy.current = false })
    }
    return <GoogleButton {...props} onClick={onClick} />
}
