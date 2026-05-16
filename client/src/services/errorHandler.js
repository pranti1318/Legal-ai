class ErrorHandler {
    constructor() {
        this.errorListeners = [];
        this.connectionStatus = 'connected';
        this.retryQueue = [];
        this.maxRetries = 3;
        this.baseDelay = 1000;
    }

    setConnectionStatus(status) {
        const prev = this.connectionStatus;
        this.connectionStatus = status;
        this.emit('connectionChange', { prev, current: status });
    }

    onError(error, context = {}) {
        const errorInfo = {
            id: Date.now(),
            message: error.message || 'Unknown error',
            code: error.code || 'UNKNOWN_ERROR',
            status: error.response?.status,
            context,
            timestamp: new Date().toISOString(),
            recoverable: this.isRecoverable(error)
        };

        console.error('[ErrorHandler]', errorInfo);
        this.emit('error', errorInfo);
        return errorInfo;
    }

    isRecoverable(error) {
        if (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT') return true;
        if (error.response?.status >= 500) return true;
        if (error.response?.status === 429) return true;
        return false;
    }

    async retry(fn, context = {}, retries = this.maxRetries) {
        for (let i = 0; i < retries; i++) {
            try {
                return await fn();
            } catch (error) {
                const errorInfo = this.onError(error, context);
                
                if (!errorInfo.recoverable || i === retries - 1) {
                    throw error;
                }

                const delay = this.baseDelay * Math.pow(2, i);
                console.log(`[Retry] Attempt ${i + 1} failed, retrying in ${delay}ms...`);
                await this.sleep(delay);
            }
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    subscribe(listener) {
        this.errorListeners.push(listener);
        return () => {
            this.errorListeners = this.errorListeners.filter(l => l !== listener);
        };
    }

    emit(event, data) {
        this.errorListeners.forEach(listener => listener(event, data));
    }

    createErrorBoundary(Component) {
        return class ErrorBoundary extends React.Component {
            constructor(props) {
                super(props);
                this.state = { hasError: false, error: null };
            }

            static getDerivedStateFromError(error) {
                return { hasError: true, error };
            }

            componentDidCatch(error, errorInfo) {
                errorHandler.onError(error, { component: Component.name, errorInfo });
            }

            render() {
                if (this.state.hasError) {
                    return (
                        <div className="error-boundary-fallback">
                            <AlertTriangle size={48} />
                            <h3>Something went wrong</h3>
                            <p>{this.state.error?.message}</p>
                            <button onClick={() => this.setState({ hasError: false, error: null })}>
                                Try Again
                            </button>
                        </div>
                    );
                }
                return <Component {...this.props} />;
            }
        };
    }
}

export const errorHandler = new ErrorHandler();
export default errorHandler;