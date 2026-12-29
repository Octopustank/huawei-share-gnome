// D-Bus client shared by extension.js and prefs.js.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

export const BUS_NAME = 'io.github.octopustank.HuaweiShare';
export const OBJECT_PATH = '/io/github/octopustank/HuaweiShare';
export const INTERFACE = 'io.github.octopustank.HuaweiShare';
export const EXPECTED_API_VERSION = 1;

export class ServiceClient {
    constructor() {
        this._proxy = null;
        this._connection = null;
        this._signalIds = [];
    }

    async start() {
        this._proxy = await new Promise((resolve, reject) => {
            Gio.DBusProxy.new_for_bus(
                Gio.BusType.SESSION,
                Gio.DBusProxyFlags.NONE,
                null,
                BUS_NAME,
                OBJECT_PATH,
                INTERFACE,
                null,
                (_source, result) => {
                    try {
                        resolve(Gio.DBusProxy.new_for_bus_finish(result));
                    } catch (error) {
                        reject(error);
                    }
                });
        });
        this._connection = this._proxy.get_connection();
        return this.getVersion();
    }

    _call(name, payload) {
        if (!this._proxy)
            throw new Error('Huawei Share service is not connected');
        const params = payload === undefined
            ? null
            : new GLib.Variant('(s)', [JSON.stringify(payload)]);
        const result = this._proxy.call_sync(
            name, params, Gio.DBusCallFlags.NONE, 5000, null);
        const values = result.deep_unpack();
        return values.length ? values[0] : null;
    }

    getVersion() {
        return JSON.parse(this._call('GetVersion'));
    }

    getState() {
        return JSON.parse(this._call('GetState'));
    }

    setPresence(mode, seconds) {
        return this._call('SetPresence', {mode, seconds: seconds || 0});
    }

    listTrusted() {
        return JSON.parse(this._call('ListTrusted'));
    }

    removeTrusted(identifier) {
        const result = this._proxy.call_sync(
            'RemoveTrusted', new GLib.Variant('(s)', [identifier]),
            Gio.DBusCallFlags.NONE, 5000, null);
        return result.deep_unpack()[0];
    }

    requestSend(uris) {
        return this._call('RequestSend', uris);
    }

    sendFiles(uris, peerId, requestId, sendAsFile) {
        return this._call('SendFiles', {
            uris, peer_id: peerId, request_id: requestId || null,
            send_as_file: sendAsFile !== undefined ? sendAsFile : false,
        });
    }

    respondApproval(id, action) {
        return this._call('RespondApproval', {id, action});
    }

    subscribe(name, callback) {
        if (!this._connection)
            return;
        const id = this._connection.signal_subscribe(
            BUS_NAME, INTERFACE, name, OBJECT_PATH, null,
            Gio.DBusSignalFlags.NONE,
            (_connection, _sender, _path, _iface, _signal, params) => {
                try {
                    callback(JSON.parse(params.deep_unpack()[0]));
                } catch (_error) {
                }
            });
        this._signalIds.push(id);
    }

    close() {
        if (this._connection) {
            for (const id of this._signalIds)
                this._connection.signal_unsubscribe(id);
            this._signalIds = [];
            this._connection = null;
        }
        this._proxy = null;
    }
}
