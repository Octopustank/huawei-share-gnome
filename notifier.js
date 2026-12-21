// Actionable notifications and open actions for received files.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {gettext as _} from './i18n.js';

const NOTIFICATIONS_BUS = 'org.freedesktop.Notifications';
const NOTIFICATIONS_PATH = '/org/freedesktop/Notifications';
const FILE_MANAGER_BUS = 'org.freedesktop.FileManager1';
const FILE_MANAGER_PATH = '/org/freedesktop/FileManager1';
const FILE_MANAGER_INTERFACE = 'org.freedesktop.FileManager1';
const SINGLE_NAME_LIMIT = 32;
const MULTI_NAME_LIMIT = 24;
const PEER_LIMIT = 24;
const FOLDER_LIMIT = 40;

function formatText(template, values) {
    return _(template).replace(/\{([a-z]+)\}/g, (match, key) =>
        Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : match);
}

function logIssue(error, context) {
    try {
        if (typeof logError === 'function') {
            logError(error, context);
            return;
        }
    } catch (_error) {
    }
    try {
        console.error(context + ': ' + (error?.message || error));
    } catch (_error) {
    }
}

function cleanText(value) {
    return String(value ?? '')
        .replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function truncateEnd(text, limit) {
    if (limit <= 1)
        return limit === 1 ? '…' : '';
    const chars = Array.from(text);
    if (chars.length <= limit)
        return text;
    return chars.slice(0, limit - 1).join('') + '…';
}

export function truncateFileName(name, limit) {
    const clean = cleanText(name);
    if (!clean)
        return _('未命名文件');
    if (limit <= 1)
        return limit === 1 ? '…' : '';
    const chars = Array.from(clean);
    if (chars.length <= limit)
        return clean;
    const dot = clean.lastIndexOf('.');
    if (dot > 0) {
        const suffix = clean.slice(dot);
        const suffixChars = Array.from(suffix);
        if (suffixChars.length >= 2 && suffixChars.length <= 10 && !/\s/.test(suffix)) {
            const room = limit - suffixChars.length - 1;
            if (room >= 4)
                return chars.slice(0, room).join('') + '…' + suffix;
        }
    }
    return truncateEnd(clean, limit);
}

function displayFolder(folder) {
    const clean = cleanText(folder);
    if (!clean)
        return '';
    let label = clean;
    const home = GLib.get_home_dir();
    if (home && label === home)
        label = '~';
    else if (home && label.startsWith(home + '/'))
        label = '~' + label.slice(home.length);
    const chars = Array.from(label);
    if (chars.length > FOLDER_LIMIT)
        label = '…' + chars.slice(-(FOLDER_LIMIT - 1)).join('');
    return label;
}

export function filePaths(files) {
    if (!Array.isArray(files))
        return [];
    const paths = [];
    for (const item of files) {
        const path = typeof item === 'string' ? item : item?.path;
        if (typeof path === 'string' && path.length)
            paths.push(path);
    }
    return paths;
}

function baseName(path) {
    try {
        return GLib.path_get_basename(path) || path;
    } catch (_error) {
        return path;
    }
}

export function summarizeReceived(payload, fallbackFolder = '') {
    const paths = filePaths(payload?.files);
    const limit = paths.length === 1 ? SINGLE_NAME_LIMIT : MULTI_NAME_LIMIT;
    const names = paths.map(path => truncateFileName(baseName(path), limit));
    let title;
    if (names.length === 1) {
        title = formatText('收到 {name}', {name: names[0]});
    } else if (names.length === 2) {
        title = formatText('收到 {first}、{second}', {first: names[0], second: names[1]});
    } else if (names.length > 2) {
        title = formatText('收到 {first}、{second} 等 {count} 个文件', {
            first: names[0],
            second: names[1],
            count: names.length,
            rest: names.length - 2,
        });
    } else {
        const total = Math.max(0, Number(payload?.count) || 0);
        title = total === 1 ? formatText('收到 1 个文件', {}) :
            formatText('收到 {count} 个文件', {count: total});
    }

    let folder = fallbackFolder || '';
    if (paths.length) {
        try {
            folder = GLib.path_get_dirname(paths[0]);
        } catch (_error) {
        }
    }
    const peer = truncateEnd(cleanText(payload?.peer || ''), PEER_LIMIT);
    const shownFolder = displayFolder(folder);
    let body = '';
    if (peer && shownFolder)
        body = formatText('来自 {peer} · 已保存到 {folder}', {peer, folder: shownFolder});
    else if (peer)
        body = formatText('来自 {peer}', {peer});
    else if (shownFolder)
        body = formatText('已保存到 {folder}', {folder: shownFolder});

    return {title, body, paths, folder};
}

export function planReceivedNotification(payload, options = {}) {
    const content = summarizeReceived(payload, options.folder || '');
    const clickAction = options.clickAction === 'file' ? 'file' : 'folder';
    const hasFolder = Boolean(content.folder);
    let defaultKind = null;
    if (clickAction === 'file' && content.paths.length === 1)
        defaultKind = 'file';
    else if (hasFolder)
        defaultKind = 'folder';

    const buttons = [];
    if (content.paths.length === 1) {
        buttons.push({id: 'open-file', kind: 'file', label: _('打开文件')});
        if (hasFolder)
            buttons.push({id: 'open-folder', kind: 'folder', label: _('打开文件夹')});
    }
    return {...content, defaultKind, buttons};
}

export class ReceivedNotifier {
    constructor({iconPath = '', fallbackNotify = null, beforeOpen = null} = {}) {
        this._iconPath = iconPath;
        this._fallbackNotify = fallbackNotify;
        this._beforeOpen = beforeOpen;
        this._connection = Gio.DBus.session;
        this._notifications = new Map();
        this._destroyed = false;
        this._actionSignalId = 0;
        this._closedSignalId = 0;
        if (this._connection) {
            this._actionSignalId = this._connection.signal_subscribe(
                NOTIFICATIONS_BUS, NOTIFICATIONS_BUS, 'ActionInvoked',
                NOTIFICATIONS_PATH, null, Gio.DBusSignalFlags.NONE,
                (_connection, _sender, _path, _iface, _signal, params) => {
                    const [id, action] = params.deep_unpack();
                    this._onActionInvoked(id, action);
                });
            this._closedSignalId = this._connection.signal_subscribe(
                NOTIFICATIONS_BUS, NOTIFICATIONS_BUS, 'NotificationClosed',
                NOTIFICATIONS_PATH, null, Gio.DBusSignalFlags.NONE,
                (_connection, _sender, _path, _iface, _signal, params) => {
                    const [id] = params.deep_unpack();
                    this._notifications.delete(id);
                });
        }
    }

    notifyReceived(payload, options = {}) {
        if (this._destroyed)
            return;
        const plan = planReceivedNotification(payload, options);
        const actions = [];
        const handlers = new Map();
        if (plan.defaultKind) {
            const label = plan.defaultKind === 'file' ? _('打开文件') : _('打开文件夹');
            actions.push('default', label);
            handlers.set('default', () => this._perform(plan.defaultKind, plan));
        }
        for (const button of plan.buttons) {
            actions.push(button.id, button.label);
            handlers.set(button.id, () => this._perform(button.kind, plan));
        }

        if (options.autoOpen) {
            try {
                if (plan.paths.length === 1)
                    this._perform('file', plan);
                else if (plan.paths.length > 1 || plan.folder)
                    this._perform('folder', plan);
            } catch (error) {
                logIssue(error, 'Failed to open received files automatically');
            }
        }

        if (!this._connection) {
            this._showFallback(plan);
            return;
        }
        const body = plan.body ? GLib.markup_escape_text(plan.body, -1) : '';
        try {
            this._connection.call(
                NOTIFICATIONS_BUS, NOTIFICATIONS_PATH, NOTIFICATIONS_BUS, 'Notify',
                new GLib.Variant('(susssasa{sv}i)', [
                    _('华为分享'), 0, this._iconPath, plan.title, body, actions, {}, -1,
                ]),
                null, Gio.DBusCallFlags.NONE, 5000, null,
                (connection, result) => {
                    let id;
                    try {
                        [id] = connection.call_finish(result).deep_unpack();
                    } catch (error) {
                        logIssue(error, 'Failed to show Huawei Share notification');
                        this._showFallback(plan);
                        return;
                    }
                    if (this._destroyed) {
                        this._closeNotification(id);
                        return;
                    }
                    this._notifications.set(id, {handlers});
                });
        } catch (error) {
            logIssue(error, 'Failed to show Huawei Share notification');
            this._showFallback(plan);
        }
    }

    _onActionInvoked(id, action) {
        const entry = this._notifications.get(id);
        if (!entry)
            return;
        this._notifications.delete(id);
        const handler = entry.handlers.get(action);
        if (!handler)
            return;
        try {
            handler();
        } catch (error) {
            logIssue(error, 'Failed to handle Huawei Share notification action');
        }
    }

    _showFallback(plan) {
        if (!this._fallbackNotify)
            return;
        const text = plan.body ? plan.title + ' · ' + plan.body : plan.title;
        try {
            this._fallbackNotify(_('华为分享'), text);
        } catch (error) {
            logIssue(error, 'Failed to show fallback notification');
        }
    }

    _perform(kind, plan) {
        if (this._destroyed)
            return;
        if (this._beforeOpen) {
            try {
                this._beforeOpen();
            } catch (_error) {
            }
        }
        if (kind === 'file' && plan.paths.length === 1)
            this._openFile(plan.paths[0], plan);
        else
            this._openFolder(plan.paths, plan.folder);
    }

    _exists(file) {
        try {
            return file.query_exists(null);
        } catch (_error) {
            return false;
        }
    }

    _existsPath(path) {
        return Boolean(path) && this._exists(Gio.File.new_for_path(path));
    }

    _launchContext() {
        try {
            if (typeof global !== 'undefined' && typeof global.create_app_launch_context === 'function')
                return global.create_app_launch_context(0, -1);
        } catch (_error) {
        }
        return null;
    }

    _openFile(path, plan) {
        const file = Gio.File.new_for_path(path);
        if (!this._exists(file)) {
            this._openFolder([], plan.folder);
            return;
        }
        try {
            const launched = Gio.AppInfo.launch_default_for_uri(file.get_uri(), this._launchContext());
            if (launched === false)
                throw new Error('no default application');
        } catch (error) {
            logIssue(error, 'Failed to open received file');
            if (plan.folder)
                this._openFolder([], plan.folder);
            else
                this._notifyProblem(_('没有可用的默认应用'));
        }
    }

    _openFolder(paths, fallbackFolder) {
        const existing = paths.filter(path => this._existsPath(path));
        let folder = fallbackFolder || '';
        if (existing.length) {
            try {
                folder = GLib.path_get_dirname(existing[0]);
            } catch (_error) {
            }
        }
        if (existing.length) {
            // Nautilus opens a separate tab for every URI given to ShowItems, so
            // pass one file to open its folder once. All files from one receive
            // are published into the same folder.
            const uris = [Gio.File.new_for_path(existing[0]).get_uri()];
            if (this._connection) {
                try {
                    this._connection.call(
                        FILE_MANAGER_BUS, FILE_MANAGER_PATH, FILE_MANAGER_INTERFACE, 'ShowItems',
                        new GLib.Variant('(ass)', [uris, '']),
                        null, Gio.DBusCallFlags.NONE, 5000, null,
                        (connection, result) => {
                            try {
                                connection.call_finish(result);
                            } catch (error) {
                                logIssue(error, 'Failed to show files in file manager');
                                if (this._destroyed)
                                    return;
                                if (folder && this._existsPath(folder))
                                    this._openFolderUri(folder);
                                else
                                    this._notifyProblem(_('打开文件夹失败：') + (error.message || error));
                            }
                        });
                    return;
                } catch (error) {
                    logIssue(error, 'Failed to show files in file manager');
                }
            }
        }
        if (folder && this._existsPath(folder)) {
            this._openFolderUri(folder);
            return;
        }
        this._notifyProblem(_('文件已不存在'));
    }

    _openFolderUri(folder) {
        try {
            const uri = Gio.File.new_for_path(folder).get_uri();
            const launched = Gio.AppInfo.launch_default_for_uri(uri, this._launchContext());
            if (launched === false)
                throw new Error('no default file manager');
        } catch (error) {
            logIssue(error, 'Failed to open folder');
            this._notifyProblem(_('打开文件夹失败：') + (error.message || error));
        }
    }

    _notifyProblem(message) {
        if (this._fallbackNotify) {
            try {
                this._fallbackNotify(_('华为分享'), message);
                return;
            } catch (error) {
                logIssue(error, 'Failed to show error notification');
            }
        }
        logIssue(new Error(message), 'Huawei Share');
    }

    _closeNotification(id) {
        if (!this._connection)
            return;
        try {
            this._connection.call(
                NOTIFICATIONS_BUS, NOTIFICATIONS_PATH, NOTIFICATIONS_BUS, 'CloseNotification',
                new GLib.Variant('(u)', [id]),
                null, Gio.DBusCallFlags.NONE, 1000, null,
                (connection, result) => {
                    try {
                        connection.call_finish(result);
                    } catch (_error) {
                    }
                });
        } catch (_error) {
        }
    }

    destroy() {
        if (this._destroyed)
            return;
        this._destroyed = true;
        if (this._connection) {
            if (this._actionSignalId)
                this._connection.signal_unsubscribe(this._actionSignalId);
            if (this._closedSignalId)
                this._connection.signal_unsubscribe(this._closedSignalId);
            for (const id of this._notifications.keys())
                this._closeNotification(id);
        }
        this._actionSignalId = 0;
        this._closedSignalId = 0;
        this._notifications.clear();
    }
}
