'use strict';
// 四季同田 · 桌面版外壳（Electron）
// 游戏文件在 game/ 目录，通过 app:// 协议加载；存档（IndexedDB）保存在本机用户数据目录，卸载/升级程序都不会丢。
const { app, BrowserWindow, protocol, net, Menu, dialog } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

const GAME_DIR = path.join(__dirname, 'game');
let win = null, closing = false;

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 680,
    title: '四季同田', backgroundColor: '#F3EBDD', show: false,
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false, backgroundThrottling: false }
  });
  win.once('ready-to-show', () => win.show());
  win.loadURL('app://game/index.html');
  // F11 全屏，F12 开发者工具（排查问题用）
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (input.key === 'F12') { win.webContents.toggleDevTools(); e.preventDefault(); }
  });
  // 关窗前先存一份保护快照，避免丢进度
  win.on('close', async (e) => {
    if (closing) return;
    e.preventDefault(); closing = true;
    try {
      await Promise.race([
        win.webContents.executeJavaScript("(window.G && G.Save && G.Main && G.Main.mode === 'game') ? G.Save.put('snap' + G.Save.slot, G.Save.serialize()) : null"),
        new Promise(r => setTimeout(r, 2500))
      ]);
    } catch (err) { /* 忽略 */ }
    win.destroy();
  });
}

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    let p = decodeURIComponent(u.pathname);
    if (!p || p === '/') p = '/index.html';
    const full = path.normalize(path.join(GAME_DIR, p));
    if (!full.startsWith(GAME_DIR)) return new Response('forbidden', { status: 403 });
    return net.fetch(pathToFileURL(full).toString());
  });
  // 只保留最基本的菜单（macOS 需要它来支持 Cmd+Q / 复制粘贴）
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: '四季同田', submenu: [{ role: 'about', label: '关于四季同田' }, { type: 'separator' }, { role: 'togglefullscreen', label: '全屏' }, { type: 'separator' }, { role: 'quit', label: '退出四季同田' }] },
      { label: '编辑', submenu: [{ role: 'copy' }, { role: 'paste' }] }
    ]));
  } else Menu.setApplicationMenu(null);
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => app.quit());
