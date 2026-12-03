# Huawei Share GNOME Shell extension

这是 `huawei-share-linux` 的独立 GNOME Shell 外壳，只负责界面和桌面集成，不包含协议实现。

## 依赖

- GNOME Shell 45–51（本机验证目标 51.1）
- `huawei-share-linux` 后端服务和其 D-Bus service 文件
- `huawei-share` 命令在 `PATH` 中（主仓库的 `bin/huawei-share` 可以链接到 `~/.local/bin/`）
- 不依赖 `nautilus-python`，不修改系统文件

## 安装（暂不自动执行）

```sh
./install.sh --dry-run   # 查看将要写哪些文件
./install.sh             # 写入 ~/.local/share/gnome-shell/extensions/
```

安装后如果扩展没有出现在 Extensions 应用里，注销并重新登录。GNOME Shell 51 Wayland 不能原地重启 Shell。

## 后端接口

D-Bus：

- bus: `io.github.octopustank.HuaweiShare`
- path: `/io/github/octopustank/HuaweiShare`
- interface: `io.github.octopustank.HuaweiShare`
- `GetVersion` 返回 `{"api_version":1,"service_version":"...","backend":"huawei"}`

扩展启动时检查 `api_version`；不匹配时禁用菜单并显示“后端版本不匹配”，不会把错误版本的后端当成可用服务。

## 功能

- 右上角快速设置中的“华为分享”菜单。
- 所有人可发送（10 分钟）、仅分享过的设备可发送、不可见。
- 未信任设备请求时在快速设置里显示“信任并接收 / 仅接收一次 / 拒绝”。
- 接收完成、发送完成或失败时发 GNOME 通知。
- 设置页分“设置”和“设备”两页：可见状态、本机名称、接收目录、发送图片方式、剪贴板快捷键、信任设备管理。
- 发送文件入口：快速设置“发送文件…”打开 GTK 文件选择器；Nautilus 脚本通过后端 `request-send` 打开独立的 GNOME Shell 目标选择弹窗（不是快速设置菜单内部区域），弹窗打开期间会定时刷新附近设备。
- 快捷设置按钮支持直接点击开/关：从不可见点击后进入“仅分享过的设备可发送”，再点一次关闭。
- 多语言：中文和英文界面，按用户 locale 选择。
- 可选剪贴板快捷键：设置页启用后，默认 `<Super><Shift>h` 读取剪贴板；文件 URI 直接发送，纯文本写成临时 `.txt` 发送。

## 图标

当前 `icons/huawei-share-symbolic.svg` 是自制符号图标（同心弧线 + 中心点，表现近场分享），不使用华为官方图标素材。华为官方图标下载受其站点条款和商标政策限制，不能直接放进 GPL 扩展；扩展只做兼容声明，不暗示华为背书。

## 开发状态

当前是原型外壳。尚未在真实 GNOME Shell 会话里启用安装；先通过 `--dry-run` 检查安装路径。快捷菜单和通知依赖后端 D-Bus 服务运行。
