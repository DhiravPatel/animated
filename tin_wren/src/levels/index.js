// Each level's recipe is fetched only when it is wanted.
export { LEVELS, WORLDS } from './list.js'
const files = import.meta.glob('./l[0-9]*.js'); export const has = id => `./${id}.js` in files
export const fetchLevel = async id => (await files[`./${id}.js`]()).default
