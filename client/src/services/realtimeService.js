class RealtimeService {
    constructor() {
        this.connections = new Map();
        this.listeners = new Map();
        this.reconnectAttempts = new Map();
        this.maxReconnectAttempts = 5;
        this.baseReconnectDelay = 1000;
    }

    connect(key, url, options = {}) {
        const { 
            onMessage, 
            onError, 
            onConnect, 
            onDisconnect,
            autoReconnect = true 
        } = options;

        if (this.connections.has(key)) {
            this.disconnect(key);
        }

        let retryCount = 0;
        const connectAttempt = () => {
            try {
                const eventSource = new EventSource(url);
                
                eventSource.onmessage = (event) => {
                    try {
                        const data = JSON.parse(event.data);
                        onMessage?.(data);
                        retryCount = 0;
                    } catch (e) {
                        console.warn(`[RealtimeService] Parse error for ${key}:`, e);
                    }
                };

                eventSource.onerror = (error) => {
                    if (autoReconnect && retryCount < this.maxReconnectAttempts) {
                        retryCount++;
                        const delay = this.baseReconnectDelay * Math.pow(2, retryCount - 1);
                        console.log(`[RealtimeService] ${key} reconnecting in ${delay}ms (${retryCount}/${this.maxReconnectAttempts})`);
                        
                        eventSource.close();
                        setTimeout(connectAttempt, delay);
                    } else {
                        onError?.(error);
                        this.disconnect(key);
                    }
                };

                eventSource.onopen = () => {
                    retryCount = 0;
                    onConnect?.();
                };

                this.connections.set(key, eventSource);
            } catch (error) {
                onError?.(error);
            }
        };

        connectAttempt();
        return () => this.disconnect(key);
    }

    disconnect(key) {
        const connection = this.connections.get(key);
        if (connection) {
            connection.close();
            this.connections.delete(key);
        }
        this.reconnectAttempts.delete(key);
    }

    disconnectAll() {
        this.connections.forEach((conn, key) => {
            conn.close();
        });
        this.connections.clear();
    }

    on(key, event, callback) {
        if (!this.listeners.has(key)) {
            this.listeners.set(key, new Map());
        }
        if (!this.listeners.get(key).has(event)) {
            this.listeners.get(key).set(event, []);
        }
        this.listeners.get(key).get(event).push(callback);
        
        return () => {
            const eventListeners = this.listeners.get(key)?.get(event);
            if (eventListeners) {
                const index = eventListeners.indexOf(callback);
                if (index > -1) eventListeners.splice(index, 1);
            }
        };
    }

    emit(key, event, data) {
        const eventListeners = this.listeners.get(key)?.get(event);
        eventListeners?.forEach(callback => callback(data));
    }

    isConnected(key) {
        const conn = this.connections.get(key);
        return conn?.readyState === EventSource.OPEN;
    }

    getConnectionState(key) {
        const conn = this.connections.get(key);
        if (!conn) return 'disconnected';
        switch (conn.readyState) {
            case EventSource.CONNECTING: return 'connecting';
            case EventSource.OPEN: return 'connected';
            case EventSource.CLOSING: return 'closing';
            case EventSource.CLOSED: return 'disconnected';
            default: return 'unknown';
        }
    }
}

export const realtimeService = new RealtimeService();
export default realtimeService;