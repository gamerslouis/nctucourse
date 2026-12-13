import React, { useEffect } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { connect } from 'react-redux'
import Navbar from './Components/navbar'
import { isMaintaining } from './Util/dev'
import Maintain from './Components/Maintain'
import FullLoading from './Components/FullLoading'
import { FETCH_STATUS } from './Redux/Actions/index'
import ErrorBoundary from './Components/ErrorBoundary'
import AuthRoute from './Components/AuthRoute'
import Login from './Pages/login'
import Simulation from './Pages/simulation'
import GPA from './Pages/gpa'
import GPAImport from './Pages/gpa/import'
import CourseHistory from './Pages/gpa/history'
import Simulator from './Pages/simulator'
import SimulationHistory from './Pages/simulation/history'
import Profile from './Pages/profile'
import TutorialPage from './Pages/tutorial'
import PrettierTable from './Pages/simulation/prettiertable'

// Read at render time: the query string is only ever changed by full page loads.
const semProps = (name) => {
    const urlParams = new URLSearchParams(window.location.search)
    return urlParams.has('sem') ? { [name]: urlParams.get('sem') } : {}
}

// Unknown path: hard reload of the landing page (not a client-side redirect).
export const HardRedirectHome = () => {
    useEffect(() => { window.location.pathname = '/' }, [])
    return null
}

const Router = (props) => {
    if (isMaintaining) return <Maintain />
    else return (
        <React.Fragment>
            {FETCH_STATUS.FETCHING === props.userFetchStatus && <FullLoading show />}
            <BrowserRouter>
                <div>
                    <Navbar />
                    <ErrorBoundary>
                        <Routes>
                            <Route path='/' element={<Login />} />
                            <Route path='/tutorial' element={<TutorialPage />} />
                            <Route path='/simulation' element={<AuthRoute><Simulation {...semProps('semester')} /></AuthRoute>} />
                            <Route path='/simulation/export' element={<AuthRoute><PrettierTable {...semProps('defaultSemester')} /></AuthRoute>} />
                            <Route path='/gpa' element={<AuthRoute><GPA /></AuthRoute>} />
                            <Route path='/gpa/import' element={<AuthRoute><GPAImport /></AuthRoute>} />
                            <Route path='/coursehistory' element={<AuthRoute><CourseHistory /></AuthRoute>} />
                            <Route path='/simulation/history' element={<AuthRoute><SimulationHistory /></AuthRoute>} />
                            <Route path='/simulator' element={<AuthRoute><Simulator /></AuthRoute>} />
                            <Route path='/profile' element={<AuthRoute><Profile /></AuthRoute>} />
                            <Route path='*' element={<HardRedirectHome />} />
                        </Routes>
                    </ErrorBoundary>
                </div>
            </BrowserRouter>
        </React.Fragment>
    )
}

const mapStateToProps = (state) => ({
    userFetchStatus: state.user.status
})

export default connect(mapStateToProps)(Router)