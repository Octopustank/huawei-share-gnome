// Minimal zh/en UI strings. Chinese is the source language.
import GLib from 'gi://GLib';

const EN = {
    '华为分享': 'Huawei Share',
    '所有人可发送（10 分钟）': 'Everyone can send (10 min)',
    '仅分享过的设备可发送': 'Shared devices can send',
    '所有人可见（10 分钟）': 'Everyone (10 min)',
    '仅分享过的设备可见': 'Shared devices only',
    '不可见': 'Invisible',
    '发送文件…': 'Send Files…',
    '更多设置': 'More Settings',
    '后端版本不匹配': 'Backend version mismatch',
    '服务未运行': 'Service is not running',
    '正在连接服务…': 'Connecting to service…',
    '需要 API ': 'Requires API ',
    '，服务是 ': ', service is ',
    '（': ' (',
    '）': ')',
    '无法读取剪贴板：': 'Cannot read clipboard: ',
    '正在传输 · ': 'Transferring · ',
    '切换状态失败：': 'Failed to change status: ',
    '无法打开文件选择器：': 'Cannot open file picker: ',
    '未知设备': 'Unknown device',
    ' 希望发送 ': ' wants to send ',
    ' 个文件': ' files',
    '设备指纹 ': 'Device fingerprint ',
    '信任并接收': 'Trust and receive',
    '仅接收一次': 'Receive once',
    '拒绝': 'Reject',
    '处理接收请求失败：': 'Failed to handle receive request: ',
    '选择接收设备': 'Select receiving device',
    '没有发现华为设备': 'No Huawei devices found',
    '取消': 'Cancel',
    '发送失败：': 'Send failed: ',
    '已接收': 'Received',
    '已发送': 'Sent',
    '接收失败：': 'Receive failed: ',
    '接收目录不可用：': 'Receive folder unavailable: ',
    '未知错误': 'Unknown error',
    '服务': 'Service',
    '后端版本': 'Backend version',
    '本机名称': 'Device name',
    '可让本设备被发现为': 'This device can be discovered as',
    '正在读取…': 'Reading…',
    '读取失败': 'Read failed',
    '浏览': 'Browse',
    '保存到': 'Save to',
    '目录不可写': 'Folder is not writable',
    '删除失败': 'Remove failed',
    '设置快捷键': 'Set shortcut',
    '按下新的快捷键组合': 'Press a new shortcut combination',
    '按 Esc 取消': 'Press Esc to cancel',
    '更改': 'Change',
    '确定': 'OK',
    '服务未运行或 D-Bus 不可用': 'Service is not running or D-Bus is unavailable',
    '信任设备': 'Trusted devices',
    '只有这里的设备可以在“仅分享过”模式下直接向本机发送文件。': 'Only devices listed here can send files directly in “Shared devices only” mode.',
    '无法连接服务': 'Cannot connect to service',
    '先启动 huawei-share.service': 'Start huawei-share.service first',
    '读取信任列表失败': 'Failed to read trusted devices',
    '还没有信任设备': 'No trusted devices yet',
    '用“所有人可见（10 分钟）”接收一次并选择“信任并接收”。': 'Use “Everyone (10 min)” once and choose “Trust and receive”.',
    '用“所有人可发送（10 分钟）”接收一次并选择“信任并接收”。': 'Use “Everyone can send (10 min)” once and choose “Trust and receive”.',
    '删除': 'Remove',
    '发送': 'Send',
    '剪贴板里有文件或纯文本时，按快捷键可以直接选择设备发送。': 'When the clipboard contains files or plain text, use the shortcut to choose a device.',
    '启用剪贴板发送快捷键': 'Enable clipboard send shortcut',
    '快捷键': 'Shortcut',
    '格式例如 <Super><Shift>h': 'Example: <Super><Shift>h',
    '可见状态': 'Visibility',
    '当前可见状态': 'Current visibility',
    '接收范围': 'Receive range',
    '当前接收范围': 'Current receive range',
    '所有人可发送 · ': 'Everyone can send · ',
    '所有人可见 · ': 'Everyone · ',
    '请启动 huawei-share.service：': 'Start huawei-share.service: ',
    '在右上角的华为分享菜单里切换“所有人可见 / 仅分享过 / 不可见”。': 'Switch “Everyone / Shared devices only / Invisible” in the Huawei Share menu.',
    '在右上角的华为分享菜单里切换“所有人可发送 / 仅分享过的设备可发送 / 不可见”。': 'Switch “Everyone can send / Shared devices can send / Invisible” in the Huawei Share menu.',
    '接收目录': 'Receive folder',
    '应用': 'Apply',
    '选择接收目录': 'Choose receive folder',
    '目录不可写': 'Folder is not writable',
    '应用失败': 'Apply failed',
    '发送设置': 'Send settings',
    '全部按文件形式发送': 'Send everything as files',
    '开启后图片和视频也作为普通文件发送；关闭时纯图片或视频批次进手机图库，并保留文件修改时间。': 'When on, images and videos are sent as ordinary files too. When off, all-image or all-video batches go to the phone gallery with their file modification times.',
    '设备': 'Devices',
    '设置': 'Settings',
    '清除全部': 'Clear all',
    '清除全部信任设备': 'Clear all trusted devices',
    '清除所有信任设备？': 'Clear all trusted devices?',
    '此操作不可撤销。': 'This cannot be undone.',
    '清除': 'Clear',
    '未命名设备': 'Unnamed device',
    '收到 {name}': 'Received {name}',
    '收到 {first}、{second}': 'Received {first}, {second}',
    '收到 {first}、{second} 等 {count} 个文件': 'Received {first}, {second} and {rest} more',
    '收到 1 个文件': 'Received 1 file',
    '收到 {count} 个文件': 'Received {count} files',
    '来自 {peer}': 'From {peer}',
    '已保存到 {folder}': 'Saved to {folder}',
    '来自 {peer} · 已保存到 {folder}': 'From {peer} · Saved to {folder}',
    '未命名文件': 'Unnamed file',
    '打开文件': 'Open File',
    '打开文件夹': 'Open Folder',
    '通知': 'Notifications',
    '收到文件后弹出一条通知；点击通知主体执行默认动作，展开通知后还有打开文件和打开文件夹按钮。': 'A notification appears after files arrive. Clicking the body runs the default action; expanded notifications also have Open File and Open Folder buttons.',
    '点击通知时': 'On notification click',
    '打开所在文件夹并选中文件': 'Open the containing folder and select the files',
    '用默认应用打开（仅单个文件）': 'Open with the default app (single file only)',
    '接收完成后自动打开': 'Open automatically after receiving',
    '收到单个文件时直接用默认应用打开；多个文件时打开所在文件夹并选中。': 'Single files open with the default app; multiple files open their folder with the files selected.',
    '文件已不存在': 'The files no longer exist',
    '没有可用的默认应用': 'No default application is available',
    '打开文件夹失败：': 'Failed to open the folder: ',
};

let cachedLanguage = null;

function language() {
    if (cachedLanguage !== null)
        return cachedLanguage;
    try {
        const names = GLib.get_language_names().map(name => name.toLowerCase());
        const raw = ['LANGUAGE', 'LC_ALL', 'LC_MESSAGES', 'LANG']
            .map(key => GLib.getenv(key) || '').join(' ').toLowerCase();
        cachedLanguage = names.some(name => name.startsWith('zh')) || raw.includes('zh') ? 'zh' : 'en';
    } catch (_error) {
        cachedLanguage = 'en';
    }
    return cachedLanguage;
}

export function gettext(text) {
    if (language() === 'zh')
        return text;
    return EN[text] || text;
}

export const _ = gettext;
