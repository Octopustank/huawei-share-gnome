// Huawei Share quick settings integration.
import GObject from 'gi://GObject';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as QuickSettings from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {ServiceClient, EXPECTED_API_VERSION} from './service.js';

const MODE_LABELS = {
    everyone: '所有人可见（10 分钟）',
    trusted: '仅分享过的设备可见',
    hidden: '不可见',
};

const HuaweiShareToggle = GObject.registerClass(
class HuaweiShareToggle extends QuickSettings.QuickMenuToggle {
    constructor(extension) {
        super({title: '华为分享', toggleMode: false});
        this._extension = extension;
        this._client = new ServiceClient();
        this._state = null;
        this._disabled = false;
        this._modeItems = {};
        this._seenApprovals = new Set();
        this._seenSends = new Set();
        this._lastTransferSeq = null;
        this._approvalSection = null;
        this._sendSection = null;
        this._icon = new Gio.FileIcon({
            file: Gio.File.new_for_path(this._extension.path + '/icons/huawei-share-symbolic.svg'),
        });
        this.gicon = this._icon;
        this.menu.setHeader(this._icon, '华为分享', '正在连接服务…');

        this._modeSection = new PopupMenu.PopupMenuSection();
        this.menu.addMenuItem(this._modeSection);
        for (const mode of ['everyone', 'trusted', 'hidden']) {
            const item = new PopupMenu.PopupMenuItem(MODE_LABELS[mode]);
            item.connect('activate', () => {
                this._setPresence(mode, mode === 'everyone' ? 600 : 0);
            });
            this._modeSection.addMenuItem(item);
            this._modeItems[mode] = item;
        }
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this._sendItem = new PopupMenu.PopupMenuItem('发送文件…');
        this._sendItem.connect('activate', () => this._pickFiles());
        this.menu.addMenuItem(this._sendItem);
        this._settingsItem = new PopupMenu.PopupMenuItem('更多设置');
        this._settingsItem.connect('activate', () => this._extension.openPreferences());
        this.menu.addMenuItem(this._settingsItem);

        this._rootMenu = Main.panel.statusArea.quickSettings.menu;
        this._approvalSection = new PopupMenu.PopupMenuSection();
        this._approvalSection.actor.visible = false;
        this._rootMenu.addMenuItem(this._approvalSection);
        this._sendSection = new PopupMenu.PopupMenuSection();
        this._sendSection.actor.visible = false;
        this._rootMenu.addMenuItem(this._sendSection);

        this._tickId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 1, () => {
            if (this._state && this._state.presence === 'everyone' && this._state.remaining_seconds > 0) {
                this._state.remaining_seconds -= 1;
                this._render(this._state);
            }
            return GLib.SOURCE_CONTINUE;
        });
        this._client.start().then(version => {
            if (version.api_version !== EXPECTED_API_VERSION) {
                this._disabled = true;
                this.subtitle = '后端版本不匹配';
                for (const item of Object.values(this._modeItems))
                    item.sensitive = false;
                this._sendItem.sensitive = false;
                this._addDisabledItem('需要 API ' + EXPECTED_API_VERSION +
                    '，服务是 ' + version.api_version + '（' + version.service_version + '）');
                return;
            }
            this._client.subscribe('StateChanged', state => this._render(state));
            this._client.subscribe('ApprovalRequested', payload => this._handleApproval(payload));
            this._client.subscribe('SendRequested', payload => this._handleSendRequest(payload));
            this._client.subscribe('TransferFinished', payload => this._notifyFinished(payload));
            this._refresh();
            this._pollId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 2, () => {
                this._poll();
                return GLib.SOURCE_CONTINUE;
            });
        }).catch(error => {
            this._disabled = true;
            this.subtitle = '服务未运行';
            for (const item of Object.values(this._modeItems))
                item.sensitive = false;
            this._sendItem.sensitive = false;
            this._addDisabledItem('请启动 huawei-share.service：' + error.message);
        });
    }

    _addDisabledItem(text) {
        const item = new PopupMenu.PopupMenuItem(text);
        item.sensitive = false;
        this.menu.addMenuItem(item);
    }

    _refresh() {
        try {
            const state = this._client.getState();
            this._render(state);
            if (this._lastTransferSeq === null)
                this._lastTransferSeq = state.last_transfer ? state.last_transfer.seq : 0;
        } catch (_error) {
        }
    }

    _poll() {
        if (this._disabled)
            return;
        try {
            const state = this._client.getState();
            this._render(state);
            for (const approval of state.pending_approvals || [])
                this._handleApproval(approval);
            for (const request of state.pending_sends || [])
                this._handleSendRequest(request);
            const transfer = state.last_transfer;
            if (transfer && transfer.seq && transfer.seq !== this._lastTransferSeq) {
                if (this._lastTransferSeq !== null)
                    this._notifyFinished(transfer);
                this._lastTransferSeq = transfer.seq;
            }
        } catch (_error) {
        }
    }

    _handleApproval(payload) {
        if (!payload || !payload.id || this._seenApprovals.has(payload.id))
            return;
        this._seenApprovals.add(payload.id);
        this._showApproval(payload);
    }

    _handleSendRequest(payload) {
        if (!payload || !payload.id || this._seenSends.has(payload.id))
            return;
        this._seenSends.add(payload.id);
        this._showSendTargets(payload);
    }

    _render(state) {
        if (!state || this._disabled)
            return;
        this._state = state;
        const mode = state.presence || 'hidden';
        const remaining = state.remaining_seconds || 0;
        let subtitle = MODE_LABELS[mode] || mode;
        if (mode === 'everyone' && remaining > 0)
            subtitle = '所有人可见 · ' + this._formatRemaining(remaining);
        if (state.busy)
            subtitle = '正在传输 · ' + subtitle;
        this.subtitle = subtitle;
        this.menu.setHeader(this._icon, '华为分享', subtitle);
        this.checked = mode !== 'hidden';
        for (const [key, item] of Object.entries(this._modeItems))
            item.setOrnament(key === mode ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
    }

    _formatRemaining(seconds) {
        const minutes = Math.floor(seconds / 60);
        return minutes + ':' + String(seconds % 60).padStart(2, '0');
    }

    _setPresence(mode, seconds) {
        try {
            this._client.setPresence(mode, seconds);
            this._refresh();
        } catch (error) {
            Main.notify('华为分享', '切换状态失败：' + error.message);
        }
    }

    _pickFiles() {
        try {
            Gio.Subprocess.new(['huawei-share', 'pick-file'], Gio.SubprocessFlags.NONE);
        } catch (error) {
            Main.notify('华为分享', '无法打开文件选择器：' + error.message);
        }
    }

    _showApproval(payload) {
        this._approvalSection.removeAll();
        this._approvalSection.actor.visible = true;
        const title = new PopupMenu.PopupMenuItem(
            (payload.peer || '未知设备') + ' 希望发送 ' + payload.count + ' 个文件');
        title.sensitive = false;
        this._approvalSection.addMenuItem(title);
        if (payload.short_fingerprint) {
            const fingerprint = new PopupMenu.PopupMenuItem('设备指纹 ' + payload.short_fingerprint);
            fingerprint.sensitive = false;
            this._approvalSection.addMenuItem(fingerprint);
        }
        const actions = [
            ['信任并接收', 'trust'],
            ['仅接收一次', 'once'],
            ['拒绝', 'reject'],
        ];
        for (const [label, action] of actions) {
            const item = new PopupMenu.PopupMenuItem(label);
            item.connect('activate', () => {
                try {
                    this._client.respondApproval(payload.id, action);
                } catch (error) {
                    Main.notify('华为分享', '处理接收请求失败：' + error.message);
                }
                this._approvalSection.actor.visible = false;
            });
            this._approvalSection.addMenuItem(item);
        }
        this._openMenu();
    }

    _openMenu() {
        this._rootMenu.open();
    }

    _showSendTargets(payload) {
        this._sendSection.removeAll();
        this._sendSection.actor.visible = true;
        const title = new PopupMenu.PopupMenuItem('选择接收设备');
        title.sensitive = false;
        this._sendSection.addMenuItem(title);
        let peers = [];
        try {
            peers = this._client.getState().peers || [];
        } catch (_error) {
        }
        for (const peer of peers) {
            const item = new PopupMenu.PopupMenuItem(peer.name || 'Huawei');
            item.connect('activate', () => {
                try {
                    const result = this._client.sendFiles(payload.files, peer.id, payload.id);
                    if (typeof result === 'string' && result.startsWith('{'))
                        throw new Error(JSON.parse(result).error || result);
                } catch (error) {
                    Main.notify('华为分享', '发送失败：' + error.message);
                }
                this._sendSection.actor.visible = false;
            });
            this._sendSection.addMenuItem(item);
        }
        if (peers.length === 0) {
            const empty = new PopupMenu.PopupMenuItem('没有发现华为设备');
            empty.sensitive = false;
            this._sendSection.addMenuItem(empty);
        }
        const cancel = new PopupMenu.PopupMenuItem('取消');
        cancel.connect('activate', () => {
            this._sendSection.actor.visible = false;
        });
        this._sendSection.addMenuItem(cancel);
        this._openMenu();
    }

    _notifyFinished(payload) {
        if (payload.seq) {
            if (this._lastTransferSeq === payload.seq)
                return;
            this._lastTransferSeq = payload.seq;
        }
        this._refresh();
        if (payload.ok) {
            const action = payload.direction === 'receive' ? '已接收' : '已发送';
            Main.notify('华为分享', action + ' ' + (payload.count || 0) + ' 个文件');
        } else {
            Main.notify('华为分享', '传输失败：' + (payload.detail || payload.state || '未知错误'));
        }
    }

    destroy() {
        if (this._tickId) {
            GLib.source_remove(this._tickId);
            this._tickId = 0;
        }
        if (this._pollId) {
            GLib.source_remove(this._pollId);
            this._pollId = 0;
        }
        if (this._rootMenu) {
            try {
                this._rootMenu.removeMenuItem(this._approvalSection);
                this._rootMenu.removeMenuItem(this._sendSection);
            } catch (_error) {
            }
        }
        this._client.close();
        super.destroy();
    }
});

const HuaweiShareIndicator = GObject.registerClass(
class HuaweiShareIndicator extends QuickSettings.SystemIndicator {
    constructor(extension) {
        super();
        this._toggle = new HuaweiShareToggle(extension);
        this.quickSettingsItems.push(this._toggle);
    }

    destroy() {
        this._toggle.destroy();
        this.quickSettingsItems = [];
        super.destroy();
    }
});

export default class HuaweiShareExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        Main.wm.addKeybinding(
            'clipboard-shortcut', this._settings, Meta.KeyBindingFlags.NONE,
            Shell.ActionMode.ALL, () => this._clipboardSend());
        this._indicator = new HuaweiShareIndicator(this);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
    }

    _clipboardSend() {
        if (!this._settings.get_boolean('clipboard-enabled'))
            return;
        try {
            Gio.Subprocess.new(['huawei-share', 'clipboard-send'], Gio.SubprocessFlags.NONE);
        } catch (error) {
            Main.notify('华为分享', '无法读取剪贴板：' + error.message);
        }
    }

    disable() {
        Main.wm.removeKeybinding('clipboard-shortcut');
        this._settings = null;
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
    }
}
