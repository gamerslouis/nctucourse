import { defaultUrlTransform } from 'react-markdown'

// react-markdown 5 allowed http, https, mailto and tel links; since v6 the default drops tel.
// Keep the library's safety filtering (javascript:, data:, ... are still blanked) and add tel back.
export const urlTransform = url => (/^tel:/i.test(url) ? url : defaultUrlTransform(url))
