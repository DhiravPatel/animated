// Small notes kept in the browser. Some people block this, and the page must work without it.
export const recall = (k, where = 'sessionStorage') => { try { return window[where].getItem(k) } catch { return null } }
export const note = (k, v, where = 'sessionStorage') => { try { window[where].setItem(k, v) } catch { /* blocked or full: do without */ } }
