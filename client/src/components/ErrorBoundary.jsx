import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

export class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { 
            hasError: false, 
            error: null,
            errorInfo: null 
        };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error('[ErrorBoundary] Caught error:', error, errorInfo);
        this.setState({ errorInfo });
        
        toast.error('Something went wrong. Please try again.', {
            duration: 4000,
            id: 'error-boundary'
        });
    }

    handleReload = () => {
        this.setState({ hasError: false, error: null, errorInfo: null });
        window.location.reload();
    };

    handleReset = () => {
        this.setState({ hasError: false, error: null, errorInfo: null });
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="error-boundary-container">
                    <div className="error-boundary-content">
                        <AlertTriangle size={48} className="error-icon" />
                        <h2>Something went wrong</h2>
                        <p className="error-message">
                            {this.state.error?.message || 'An unexpected error occurred'}
                        </p>
                        {process.env.NODE_ENV === 'development' && this.state.errorInfo && (
                            <details className="error-details">
                                <summary>Error Details</summary>
                                <pre>{this.state.error?.stack}</pre>
                            </details>
                        )}
                        <div className="error-actions">
                            <button 
                                className="btn btn-secondary"
                                onClick={this.handleReset}
                            >
                                <RefreshCw size={16} />
                                Try Again
                            </button>
                            <button 
                                className="btn btn-primary"
                                onClick={this.handleReload}
                            >
                                Reload Page
                            </button>
                        </div>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export const withErrorBoundary = (Component, fallback) => {
    return function WrappedComponent(props) {
        return (
            <ErrorBoundary fallback={fallback}>
                <Component {...props} />
            </ErrorBoundary>
        );
    };
};

export const ErrorBoundaryProvider = ({ children }) => {
    return (
        <ErrorBoundary>
            {children}
        </ErrorBoundary>
    );
};

export default ErrorBoundary;