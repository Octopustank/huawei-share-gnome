// Preferences: trusted device management and backend diagnostics.
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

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

export default class HuaweiSharePrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        this._window = window;
        this._proxy = connect();
        this._settings = this.getSettings();

        const page = new Adw.PreferencesPage({
            title: '华为分享',
            icon_name: 'huawei-share-symbolic',
        });
        window.add(page);

        const statusGroup = new Adw.PreferencesGroup({title: '服务'});
        page.add(statusGroup);
        this._versionRow = new Adw.ActionRow({
            title: '后端版本',
            subtitle: this._proxy ? '正在读取…' : '服务未运行或 D-Bus 不可用',
        });
        statusGroup.add(this._versionRow);

        const trustGroup = new Adw.PreferencesGroup({
            title: '信任设备',
            description: '只有这里的设备可以在“仅分享过”模式下直接向本机发送文件。',
        });
        page.add(trustGroup);
        this._trustGroup = trustGroup;
        this._trustRows = [];
        this._refreshTrusted();

        const sendGroup = new Adw.PreferencesGroup({
            title: '发送',
            description: '剪贴板里有文件或纯文本时，按快捷键可以直接选择设备发送。',
        });
        page.add(sendGroup);
        const clipboardRow = new Adw.SwitchRow({
            title: '启用剪贴板发送快捷键',
            active: this._settings.get_boolean('clipboard-enabled'),
        });
        clipboardRow.connect('notify::active', () => {
            this._settings.set_boolean('clipboard-enabled', clipboardRow.active);
        });
        sendGroup.add(clipboardRow);
        const shortcutRow = new Adw.ActionRow({
            title: '快捷键',
            subtitle: '格式例如 <Super><Shift>h',
        });
        const shortcutEntry = new Gtk.Entry({
            text: (this._settings.get_strv('clipboard-shortcut')[0] || '<Super><Shift>h'),
            valign: Gtk.Align.CENTER,
            width_chars: 24,
        });
        shortcutEntry.connect('changed', () => {
            this._settings.set_strv('clipboard-shortcut', [shortcutEntry.text]);
        });
        shortcutRow.add_suffix(shortcutEntry);
        sendGroup.add(shortcutRow);

        const hint = new Adw.PreferencesGroup();
        const row = new Adw.ActionRow({
            title: '可见状态',
            subtitle: '在右上角的华为分享菜单里切换“所有人可见 / 仅分享过 / 不可见”。',
        });
        hint.add(row);
        page.add(hint);
    }

    _refreshTrusted() {
        for (const row of this._trustRows)
            this._trustGroup.remove(row);
        this._trustRows = [];
        if (!this._proxy) {
            this._addTrustRow('无法连接服务', '先启动 huawei-share.service', null);
            return;
        }
        let version;
        try {
            version = JSON.parse(call(this._proxy, 'GetVersion'));
            this._versionRow.subtitle = 'API ' + version.api_version + ' · 服务 ' + version.service_version;
        } catch (error) {
            this._versionRow.subtitle = '读取失败：' + error.message;
        }
        let devices = [];
        try {
            devices = JSON.parse(call(this._proxy, 'ListTrusted'));
        } catch (error) {
            this._addTrustRow('读取信任列表失败', error.message, null);
            return;
        }
        for (const device of devices) {
            const name = device.name || '未命名设备';
            const fingerprint = device.id || '';
            this._addTrustRow(name, fingerprint, device.id);
        }
        if (devices.length === 0)
            this._addTrustRow('还没有信任设备', '用“所有人可见（10 分钟）”接收一次并选择“信任并接收”。', null);
    }

    _addTrustRow(title, subtitle, identifier) {
        const row = new Adw.ActionRow({title, subtitle});
        if (identifier) {
            const button = new Gtk.Button({
                label: '删除',
                valign: Gtk.Align.CENTER,
            });
            button.add_css_class('destructive-action');
            button.connect('clicked', () => {
                try {
                    this._proxy.call_sync(
                        'RemoveTrusted',
                        new GLib.Variant('(s)', [identifier]),
                        Gio.DBusCallFlags.NONE, 5000, null);
                    this._refreshTrusted();
                } catch (error) {
                    this._versionRow.subtitle = '删除失败：' + error.message;
                }
            });
            row.add_suffix(button);
        }
        this._trustGroup.add(row);
        this._trustRows.push(row);
    }
}
