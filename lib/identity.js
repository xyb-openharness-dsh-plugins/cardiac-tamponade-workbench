/**
 * 身份常量：插件 id、API 前缀、数据根目录名、UI 入口（恶性心包积液与心包填塞 · 小心包宝 TampoPal · CX-014D）。
 * `PLUGIN_ID` 必须与 cordis.patch.yml 的 insert id 一致（cardiac-tamponade-main）。
 * `API_PREFIX` 必须为包名 slug（cardiac-tamponade-workbench）子串，保证路由同源不碰撞。
 */
export const PLUGIN_ID = 'cardiac-tamponade-main'
export const PACKAGE_NAME = '@xyb-community/cardiac-tamponade-workbench'
export const API_PREFIX = 'cardiac-tamponade'
export const HOME_DIR = 'cardiac-tamponade'
export const DB_FILE = 'cardiac_tamponade_workbench.sqlite'
export const UI_ENTRY = 'index.html'
export const DEV_PORT = 7868
