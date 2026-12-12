import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'

// Replacement for MUI's deprecated <Hidden> ("js" implementation): same breakpoint semantics
// (xxUp hides from breakpoint xx upwards; xxDown hides below breakpoint xx, as MUI's
// implementation does despite its "this size and down" wording), the hidden children are not rendered at all. Only the variants the app uses are supported.
// noSsr: there is no server rendering, so the first render already uses the real viewport.
const Hidden = ({ mdUp, mdDown, lgUp, lgDown, children }) => {
    const { breakpoints } = useTheme()
    const options = { noSsr: true }
    const fromMd = useMediaQuery(breakpoints.up('md'), options)
    const fromLg = useMediaQuery(breakpoints.up('lg'), options)

    const hidden = (mdUp && fromMd) || (mdDown && !fromMd) || (lgUp && fromLg) || (lgDown && !fromLg)
    return hidden ? null : children
}

export default Hidden
