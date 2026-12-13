import { defaultUrlTransform } from 'react-markdown'

// react-markdown 5 allowed http, https, mailto and tel link schemes and did not filter image URLs;
// since v6 the default also filters images and drops tel. Keep the library's safety filtering for
// links (javascript:, data:, ... are still blanked; irc/ircs/xmpp are also allowed by the default)
// and add tel back. Image sources are left untouched, as in v5 (an <img src> cannot run script).
export const urlTransform = (url, key) =>
    key === 'src' || /^tel:/i.test(url) ? url : defaultUrlTransform(url)
