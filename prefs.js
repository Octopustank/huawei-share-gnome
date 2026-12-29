// Preferences for Huawei Share: settings and trusted devices.
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import {gettext as _} from './i18n.js';

const BUS_NAME = 'io.github.octopustank.HuaweiShare';
const OBJECT_PATH = '/io/github/octopustank/HuaweiShare';
const INTERFACE = 'io.github.octopustank.HuaweiShare';

function connect() {
    try {
        return Gio.DBusProxy.new_for_bus_sync(
            Gio.BusType.SESSION, Gio.DBusProxyFlags.NONE, null,
            BUS_NAME, OBJECT_PATH, INTERFACE, null);
    } catch (_error) {
        return null;
    }
}

function call(proxy, name, variant) {
    const result = proxy.call_sync(name, variant || null, Gio.DBusCallFlags.NONE, 5000, null);
    return result.deep_unpack()[0];
}

function parseState(proxy) {
    try {
        return JSON.parse(call(proxy, 'GetState'));
    } catch (_error) {
        return null;
    }
}

export default class HuaweiSharePrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        this._window = window;
        this._proxy = connect();
        this._settings = this.getSettings();
        this._trustRows = [];
        this._updating = false;

        const settingsPage = new Adw.PreferencesPage({
            title: _('设置'),
            icon_name: 'preferences-system-symbolic',
        });
        const devicesPage = new Adw.PreferencesPage({
            title: _('设备'),
            icon_name: 'system-users-symbolic',
        });
        window.add(settingsPage);
        window.add(devicesPage);

        const serviceGroup = new Adw.PreferencesGroup({title: _('服务')});
        settingsPage.add(serviceGroup);
        this._versionRow = new Adw.ActionRow({
            title: _('后端版本'),
            subtitle: this._proxy ? _('正在读取…') : _('服务未运行或 D-Bus 不可用'),
        });
        serviceGroup.add(this._versionRow);
        this._deviceRow = new Adw.ActionRow({
            title: _('本机名称'),
            subtitle: _('正在读取…'),
        });
        serviceGroup.add(this._deviceRow);

        const visibilityGroup = new Adw.PreferencesGroup({title: _('接收范围')});
        settingsPage.add(visibilityGroup);
        this._visibilityModel = Gtk.StringList.new([
            _('仅分享过的设备可发送'),
            _('所有人可发送（10 分钟）'),
            _('不可见'),
        ]);
        this._visibilityRow = new Adw.ComboRow({
            title: _('当前接收范围'),
            model: this._visibilityModel,
            selected: 0,
        });
        this._visibilityRow.connect('notify::selected', () => {
            if (this._updating || !this._proxy)
                return;
            const mode = this._visibilityRow.selected === 0 ? 'trusted' :
                this._visibilityRow.selected === 1 ? 'everyone' : 'hidden';
            try {
                this._proxy.call_sync('SetPresence',
                    new GLib.Variant('(s)', [JSON.stringify({mode, seconds: mode === 'everyone' ? 600 : 0})]),
                    Gio.DBusCallFlags.NONE, 5000, null);
            } catch (error) {
                this._versionRow.subtitle = _('应用失败') + ': ' + error.message;
            }
            this._refresh();
        });
        visibilityGroup.add(this._visibilityRow);

        const folderGroup = new Adw.PreferencesGroup({title: _('接收目录')});
        settingsPage.add(folderGroup);
        this._folderRow = new Adw.ActionRow({
            title: _('保存到'),
            subtitle: _('正在读取…'),
        });
        const browse = new Gtk.Button({
            label: _('浏览'),
            valign: Gtk.Align.CENTER,
        });
        browse.connect('clicked', () => this._chooseFolder());
        this._folderRow.add_suffix(browse);
        folderGroup.add(this._folderRow);

        const notificationGroup = new Adw.PreferencesGroup({
            title: _('通知'),
            description: _('收到文件后弹出一条通知；点击通知主体执行默认动作，展开通知后还有打开文件和打开文件夹按钮。'),
        });
        settingsPage.add(notificationGroup);
        this._clickActionModel = Gtk.StringList.new([
            _('打开所在文件夹并选中文件'),
            _('用默认应用打开（仅单个文件）'),
        ]);
        this._clickActionRow = new Adw.ComboRow({
            title: _('点击通知时'),
            model: this._clickActionModel,
            selected: this._settings.get_string('receive-click-action') === 'file' ? 1 : 0,
        });
        this._clickActionRow.connect('notify::selected', () => {
            if (this._updating)
                return;
            this._settings.set_string('receive-click-action',
                this._clickActionRow.selected === 1 ? 'file' : 'folder');
        });
        notificationGroup.add(this._clickActionRow);
        this._autoOpenRow = new Adw.SwitchRow({
            title: _('接收完成后自动打开'),
            subtitle: _('收到单个文件时直接用默认应用打开；多个文件时打开所在文件夹并选中。'),
            active: this._settings.get_boolean('receive-auto-open'),
        });
        this._autoOpenRow.connect('notify::active', () => {
            this._settings.set_boolean('receive-auto-open', this._autoOpenRow.active);
        });
        notificationGroup.add(this._autoOpenRow);

        const sendGroup = new Adw.PreferencesGroup({
            title: _('发送设置'),
            description: _('剪贴板里有文件或纯文本时，按快捷键可以直接选择设备发送。'),
        });
        settingsPage.add(sendGroup);
        this._sendFileRow = new Adw.SwitchRow({
            title: _('全部按文件形式发送'),
            subtitle: _('开启后图片和视频也作为普通文件发送；关闭时纯图片或视频批次进手机图库，并保留文件修改时间。'),
            active: this._settings.get_boolean('send-image-as-file'),
        });
        this._sendFileRow.connect('notify::active', () => {
            this._settings.set_boolean('send-image-as-file', this._sendFileRow.active);
        });
        sendGroup.add(this._sendFileRow);
        this._clipboardRow = new Adw.SwitchRow({
            title: _('启用剪贴板发送快捷键'),
            active: this._settings.get_boolean('clipboard-enabled'),
        });
        this._clipboardRow.connect('notify::active', () => {
            this._settings.set_boolean('clipboard-enabled', this._clipboardRow.active);
        });
        sendGroup.add(this._clipboardRow);

        this._shortcutRow = new Adw.ActionRow({
            title: _('快捷键'),
            valign: Gtk.Align.CENTER,
        });
        this._shortcutRow.set_title_lines(1);
        this._shortcutRow.tooltip_text = _('格式例如 <Super><Shift>h');
        this._shortcutLabel = new Gtk.ShortcutLabel({
            accelerator: this._settings.get_strv('clipboard-shortcut')[0] || '<Super><Shift>h',
            valign: Gtk.Align.CENTER,
        });
        const change = new Gtk.Button({
            label: _('更改'),
            valign: Gtk.Align.CENTER,
        });
        change.connect('clicked', () => this._editShortcut());
        this._shortcutRow.add_suffix(this._shortcutLabel);
        this._shortcutRow.add_suffix(change);
        sendGroup.add(this._shortcutRow);

        const trustGroup = new Adw.PreferencesGroup({
            title: _('信任设备'),
            description: _('只有这里的设备可以在“仅分享过”模式下直接向本机发送文件。'),
        });
        this._trustGroup = trustGroup;
        devicesPage.add(trustGroup);
        const clearRow = new Adw.ActionRow({title: _('清除全部信任设备')});
        this._clearButton = new Gtk.Button({
            label: _('清除全部'),
            valign: Gtk.Align.CENTER,
        });
        this._clearButton.add_css_class('destructive-action');
        this._clearButton.connect('clicked', () => this._confirmClear());
        clearRow.add_suffix(this._clearButton);
        trustGroup.add(clearRow);

        this._refresh();
    }

    _refresh() {
        if (!this._proxy) {
            this._addTrustRow(_('无法连接服务'), _('先启动 huawei-share.service'), null);
            return;
        }
        let state = parseState(this._proxy);
        if (!state) {
            this._versionRow.subtitle = _('服务未运行或 D-Bus 不可用');
            return;
        }
        try {
            const version = JSON.parse(call(this._proxy, 'GetVersion'));
            this._versionRow.subtitle = 'API ' + version.api_version + ' · ' + _('服务') + ' ' + version.service_version;
        } catch (error) {
            this._versionRow.subtitle = _('读取失败') + ': ' + error.message;
        }
        this._deviceRow.subtitle = _('可让本设备被发现为') + ' “' + (state.device_name || '—') + '”';
        this._updating = true;
        const selected = state.presence === 'everyone' ? 1 : state.presence === 'hidden' ? 2 : 0;
        this._visibilityRow.selected = selected;
        this._updating = false;
        this._folderRow.subtitle = state.receive_folder_error || state.receive_folder || '';
        this._refreshTrusted();
    }

    _refreshTrusted() {
        for (const row of this._trustRows)
            this._trustGroup.remove(row);
        this._trustRows = [];
        if (!this._proxy)
            return;
        let devices = [];
        try {
            devices = JSON.parse(call(this._proxy, 'ListTrusted'));
        } catch (error) {
            this._addTrustRow(_('读取信任列表失败'), error.message, null);
            return;
        }
        for (const device of devices) {
            const name = device.name || _('未命名设备');
            this._addTrustRow(name, device.id || '', device.id);
        }
        if (devices.length === 0)
            this._addTrustRow(_('还没有信任设备'), _('用“所有人可发送（10 分钟）”接收一次并选择“信任并接收”。'), null);
    }

    _addTrustRow(title, subtitle, identifier) {
        const row = new Adw.ActionRow({title, subtitle});
        if (identifier) {
            const button = new Gtk.Button({
                label: _('删除'),
                valign: Gtk.Align.CENTER,
            });
            button.add_css_class('destructive-action');
            button.connect('clicked', () => {
                try {
                    this._proxy.call_sync('RemoveTrusted',
                        new GLib.Variant('(s)', [identifier]),
                        Gio.DBusCallFlags.NONE, 5000, null);
                    this._refreshTrusted();
                } catch (error) {
                    this._versionRow.subtitle = _('删除失败') + ': ' + error.message;
                }
            });
            row.add_suffix(button);
        }
        this._trustGroup.add(row);
        this._trustRows.push(row);
    }

    _confirmClear() {
        if (!this._proxy)
            return;
        const dialog = new Adw.MessageDialog({
            transient_for: this._window,
            heading: _('清除所有信任设备？'),
            body: _('此操作不可撤销。'),
        });
        dialog.add_response('cancel', _('取消'));
        dialog.add_response('clear', _('清除'));
        dialog.set_response_appearance('clear', Adw.ResponseAppearance.DESTRUCTIVE);
        dialog.connect('response', (_dialog, response) => {
            if (response === 'clear') {
                try {
                    call(this._proxy, 'ClearTrusted');
                    this._refreshTrusted();
                } catch (error) {
                    this._versionRow.subtitle = _('删除失败') + ': ' + error.message;
                }
            }
        });
        dialog.present();
    }

    _chooseFolder() {
        const dialog = new Gtk.FileDialog({title: _('选择接收目录')});
        dialog.select_folder(this._window, null, (source, result) => {
            try {
                const file = source.select_folder_finish(result);
                if (file)
                    this._setFolder(file.get_path() || '');
            } catch (error) {
                this._folderRow.subtitle = _('应用失败') + ': ' + error.message;
            }
        });
    }

    _setFolder(path) {
        if (!path || !this._proxy)
            return;
        try {
            const ok = this._proxy.call_sync('SetReceiveFolder',
                new GLib.Variant('(s)', [path]),
                Gio.DBusCallFlags.NONE, 5000, null).deep_unpack()[0];
            if (!ok)
                this._folderRow.subtitle = _('目录不可写') + ': ' + path;
            this._refresh();
        } catch (error) {
            this._folderRow.subtitle = _('应用失败') + ': ' + error.message;
        }
    }

    _editShortcut() {
        const box = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 18,
            margin_top: 36,
            margin_bottom: 36,
            margin_start: 24,
            margin_end: 24,
        });
        const label = new Gtk.ShortcutLabel({
            accelerator: this._settings.get_strv('clipboard-shortcut')[0] || '<Super><Shift>h',
            halign: Gtk.Align.CENTER,
        });
        box.append(new Gtk.Label({label: _('按下新的快捷键组合'), halign: Gtk.Align.CENTER}));
        box.append(label);
        const cancelLabel = new Gtk.Label({label: _('按 Esc 取消'), halign: Gtk.Align.CENTER});
        cancelLabel.add_css_class('dim-label');
        box.append(cancelLabel);
        const window = new Adw.Window({
            modal: true,
            transient_for: this._window,
            default_width: 420,
            default_height: 220,
            content: box,
        });
        const controller = new Gtk.EventControllerKey();
        controller.connect('key-pressed', (_controller, keyval, keycode, state) => {
            let mask = state & Gtk.accelerator_get_default_mod_mask();
            mask &= ~Gdk.ModifierType.LOCK_MASK;
            if (mask === 0 && keyval === Gdk.KEY_Escape) {
                window.close();
                return Gdk.EVENT_STOP;
            }
            if (!Gtk.accelerator_valid(keyval, mask))
                return Gdk.EVENT_STOP;
            const captured = Gtk.accelerator_name_with_keycode(null, keyval, keycode, mask);
            if (!captured)
                return Gdk.EVENT_STOP;
            this._settings.set_strv('clipboard-shortcut', [captured]);
            this._shortcutLabel.accelerator = captured;
            window.close();
            return Gdk.EVENT_STOP;
        });
        window.add_controller(controller);
        window.present();
    }
}
