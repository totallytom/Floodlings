// A switch for taking store screenshots from a development build. Set it back to
// false afterwards. Release builds ignore it: __DEV__ is false there.
const SCREENSHOTS = false;

// The DEV buttons.
export const DEV_TOOLS = __DEV__ && !SCREENSHOTS;
// The field shows the finished castle. Only the picture: nothing is saved.
export const FULL_CASTLE = __DEV__ && SCREENSHOTS;
