# Huawei Share GNOME Shell extension

> [!IMPORTANT]
> **非官方声明**：本项目是开源社区维护的华为分享（Huawei Share）兼容协议实现方案，不是华为官方产品，也不是华为分享的官方客户端或组件，与华为技术有限公司及其关联公司没有隶属、合作、授权或背书关系。“华为”“华为分享”“Huawei Share”等名称与商标归华为所有，此处仅用于说明本实现兼容的协议与功能，不代表华为官方认可或支持。扩展本身不包含华为官方 SDK、专有二进制或反编译代码。

[huawei-share-linux](https://github.com/Octopustank/huawei-share-linux) 的 GNOME Shell 前端，只负责界面和桌面集成，协议实现与常驻服务在主仓库。两个仓库独立发布，扩展启动时通过 D-Bus 连接后端。

## 发送

发送入口有三个，触发后都会弹出独立的目标选择窗口，列出当前发现的设备；选中设备即开始投送，窗口打开期间持续刷新设备列表。

- **文件管理器右键菜单**：由主仓库的 Nautilus 脚本提供，选中文件后调用后端 `request-send`，再由扩展弹出目标选择窗口。
- **剪贴板**：在设置页启用快捷键（默认 `<Super><Shift>h`）。剪贴板里是文件 URI 时直接发送；是纯文本时写成临时 `.txt` 文件发送。
- **快速设置菜单**：点“发送文件…”打开 GTK4 文件选择器，选好文件后进入目标选择窗口。

当前发送和接收都只处理普通文件，不支持文件夹；文件夹请先压缩。

<img src="screenshots/Select-huawei-device.png" width="300" alt="选择接收设备">

## 接收

接收范围分三档，和华为分享的可见性设置对应，可在快速设置菜单或设置页切换：

- **所有人可发送（10 分钟）**：附近设备可以发现本机并请求发送；未知设备的请求会弹出“信任并接收 / 仅接收一次 / 拒绝”，超时按拒绝处理。
- **仅分享过的设备可发送**：只接受信任列表里的设备，未知设备直接拒绝。
- **不可见**：停止对外广播，设备不再出现在附近列表里。

“不可见”会保存下来，重启后仍是不可见；“所有人可发送”带倒计时，属于临时状态，重启后回到“仅分享过的设备可发送”。

选择“信任并接收”会把设备公钥指纹加入信任列表。信任列表在设置页的“设备”页管理，可以单个删除或全部清除。

<img src="screenshots/quick-menu.png" width="380" alt="快速设置菜单">

## 接收通知

收到文件后会弹出通知。通知标题列出收到的文件名：单个文件直接显示文件名，两个文件显示两个文件名，更多文件显示前两个文件名并加上“等 N 个文件”。过长的文件名会在保留扩展名的前提下截断，来源设备和保存目录显示在正文里。

- **点击通知主体**：默认打开接收目录并选中一个收到的文件，只打开一个文件夹标签页。可在设置页的“通知”里改成用默认应用打开；这个选项只对单个文件生效，多个文件仍然打开所在文件夹。
- **展开通知后的按钮**：单个文件同时提供“打开文件”和“打开文件夹”两个按钮，前者用默认应用打开，后者打开所在文件夹并选中；直接点击通知主体仍按上面的默认动作执行。多个文件不提供额外按钮。
- **接收完成后自动打开**：开启后不用点击通知。收到单个文件时直接用默认应用打开，多个文件时打开所在文件夹并选中；屏幕锁定时不会自动打开，只保留通知。

打开文件夹通过文件管理器的 `org.freedesktop.FileManager1` 接口选择文件，服务不可用时退回用默认文件管理器打开目录。点击前文件已被移走或删除时，会退回打开所在文件夹；文件和目录都不存在时弹出一条普通提示。

## 设置页

- **设置**：接收范围、本机名称、接收目录、通知行为、发送方式（按文件还是按图库）、剪贴板快捷键。
- **设备**：信任设备列表与清除操作。

“全部按文件形式发送”默认关闭：关闭时纯图片或视频批次进手机图库并保留文件修改时间，开启后全部按普通文件发送。界面支持中文和英文，按系统 locale 选择。

接收目录由后端保存，重启后继续生效。目录不可用时后端会拒绝接收并说明原因，桌面端弹出提示；目录恢复后下一次接收自动正常，不需要重启服务。

## 依赖

- GNOME Shell 45–51（本机验证 51.1）
- [huawei-share-linux](https://github.com/Octopustank/huawei-share-linux) 后端服务和其 D-Bus service 文件
- `huawei-share` 命令在 `PATH` 中（主仓库的 `bin/huawei-share` 可以链接到 `~/.local/bin/`）
- 不依赖 `nautilus-python`，不修改系统文件

## 安装

先安装并启动后端服务，再安装扩展。扩展安装：

```sh
./install.sh --dry-run   # 查看将要写哪些文件
./install.sh             # 写入 ~/.local/share/gnome-shell/extensions/
```

安装后如果扩展没有出现在 Extensions 应用里，注销并重新登录。GNOME Shell 51 Wayland 不能原地重启 Shell。

## 与后端的关系

扩展不包含协议实现，运行时通过 session D-Bus 调用 `huawei-share-linux` 的常驻服务。D-Bus 接口文档以主仓库的 [docs/interface.md](https://github.com/Octopustank/huawei-share-linux/blob/main/docs/interface.md) 为准，扩展侧的客户端实现是 `service.js`。

- bus: `io.github.octopustank.HuaweiShare`
- path: `/io/github/octopustank/HuaweiShare`
- interface: `io.github.octopustank.HuaweiShare`
- `GetVersion` 返回 `{"api_version":1,"service_version":"...","backend":"huawei"}`

扩展启动时检查 `api_version`；不匹配时禁用会改变状态的菜单项并显示“后端版本不匹配”，不会把错误版本的后端当成可用服务。两个仓库独立发布，升级时两边需要同步；接口不兼容时后端递增 `API_VERSION`，扩展同步修改 `EXPECTED_API_VERSION`。

## 兼容性与验证状态

- 已在 GNOME Shell 51.1 加载运行，发送、接收、目标选择弹窗和通知均实际使用过。
- 更早的 Shell 版本只做了语法和 schema 检查，未逐版本实机验证。
- 快捷菜单和通知依赖后端 D-Bus 服务运行。

## 图标与许可

`icons/huawei-share-symbolic.svg` 是自制符号图标（同心弧线 + 中心点，表现近场分享），不使用华为官方图标素材。

GPL-3.0-only，详见 [LICENSE](LICENSE) 与 [NOTICE.md](NOTICE.md)。
