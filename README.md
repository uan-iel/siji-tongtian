# 四季同田

双人同键盘的水彩风种田游戏：狐狸赤松 × 兔子白芽。种地、钓鱼、养鸡养牛羊、养宠物、选育作物、四季天气与节日。

## 下载安装（推荐）
到本仓库右侧的 **Releases**，下载最新版本：
- **Windows**：`SijiTongtian-…-Windows-Setup.exe`，双击安装。若出现「Windows 已保护你的电脑」，点「更多信息」→「仍要运行」。
- **Mac Apple 芯片（M 系列）**：`…-mac-arm64.dmg`；**Mac Intel**：`…-mac-x64.dmg`。打开 dmg，把「四季同田」拖到「应用程序」。
  - 第一次打开如果提示「已损坏，无法打开」或「无法验证开发者」，这是因为没有付费的苹果签名。打开「终端」执行：
    ```
    xattr -cr /Applications/四季同田.app
    ```
    再双击打开即可（只需一次）。

## 存档
存档保存在本机（不联网）：
- Mac：`~/Library/Application Support/SijiTongtian/`
- Windows：`%APPDATA%\SijiTongtian\`

升级、重装程序不会丢存档。游戏内 Esc 菜单可「导出存档文件」备份、「导入存档文件」恢复。

## 操作
- P1 狐狸：WASD 走，F 用工具，G 互动，Q/E 换工具，R 背包，C 抛给队友，X 撤回，1–9 选栏位
- P2 兔子：方向键走，. 用工具，/ 互动，; ' 换工具，Enter 背包，, 抛给队友，退格 撤回
- 通用：Tab 地图（点地点两人一起传送），B 图鉴册，Esc 暂停/存档，F11 全屏；鼠标可点工具栏和所有菜单

更多见 `game/如何开始.txt`。

## 开发
```
npm install
npm start          # 运行桌面版
npm run dist:mac   # 本地打 Mac 包
npm run dist:win   # 本地打 Windows 包
```
也可以直接用浏览器打开 `game/index.html` 玩。推送到 main 分支后，GitHub Actions 会自动打出 Mac / Windows 安装包并发布到 Releases。
