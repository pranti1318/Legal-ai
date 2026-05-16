import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ErrorBoundaryProvider } from './components/ErrorBoundary';

import Navbar from './components/Navbar';
import Footer from './components/Footer';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Analyze from './pages/Analyze';
import Lawyers from './pages/Lawyers';
import LawyerProfile from './pages/LawyerProfile';
import Dashboard from './pages/Dashboard';
import LawyerDashboard from './pages/LawyerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import About from './pages/About';
import DocumentAgent from './pages/DocumentAgent';
import Documents from './pages/Documents';
import Appointments from './pages/Appointments';
import LawyerAppointments from './pages/LawyerAppointments';
import Booking from './pages/Booking';

import './index.css';

const ProtectedRoute = ({ children, allowedRoles }) => {
    const { isAuthenticated, user, loading } = useAuth();

    if (loading) {
        return (
            <div className="loading-screen" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <div className="spinner" style={{ width: '40px', height: '40px', border: '4px solid #f3f3f3', borderTop: '4px solid #667eea', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                <p>Loading...</p>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user?.role)) {
        // Redirect to the user's correct dashboard based on their role
        const dashboardMap = {
            admin: '/admin-dashboard',
            lawyer: '/lawyer-dashboard',
            user: '/dashboard'
        };
        return <Navigate to={dashboardMap[user.role] || '/dashboard'} replace />;
    }

    return children;
};

const PublicRoute = ({ children }) => {
    const { isAuthenticated, loading } = useAuth();

    if (loading) {
        return (
            <div className="loading-screen" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <div className="spinner" style={{ width: '40px', height: '40px', border: '4px solid #f3f3f3', borderTop: '4px solid #667eea', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
            </div>
        );
    }

    if (isAuthenticated) {
        return <Navigate to="/dashboard" replace />;
    }

    return children;
};

const Layout = ({ children, showFooter = true }) => (
    <>
        <Navbar />
        <main>{children}</main>
        {showFooter && <Footer />}
    </>
);

function AppRoutes() {
    return (
        <Routes>
            <Route
                path="/"
                element={
                    <Layout>
                        <Home />
                    </Layout>
                }
            />

            <Route
                path="/login"
                element={
                    <PublicRoute>
                        <Login />
                    </PublicRoute>
                }
            />

            <Route
                path="/register"
                element={
                    <PublicRoute>
                        <Register />
                    </PublicRoute>
                }
            />

            <Route
                path="/analyze"
                element={
                    <Layout>
                        <Analyze />
                    </Layout>
                }
            />

            <Route
                path="/lawyers"
                element={
                    <Layout>
                        <Lawyers />
                    </Layout>
                }
            />

            <Route
                path="/lawyers/:id"
                element={
                    <Layout>
                        <LawyerProfile />
                    </Layout>
                }
            />

            <Route
                path="/book/:lawyerId"
                element={
                    <ProtectedRoute allowedRoles={['user']}>
                        <Layout showFooter={false}>
                            <Booking />
                        </Layout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/about"
                element={
                    <Layout>
                        <About />
                    </Layout>
                }
            />

            <Route
                path="/dashboard"
                element={
                    <ProtectedRoute allowedRoles={['user']}>
                        <Layout showFooter={false}>
                            <Dashboard />
                        </Layout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/documents"
                element={
                    <ProtectedRoute allowedRoles={['user']}>
                        <Layout showFooter={false}>
                            <Documents />
                        </Layout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/appointments"
                element={
                    <ProtectedRoute allowedRoles={['user']}>
                        <Layout showFooter={false}>
                            <Appointments />
                        </Layout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/lawyer-dashboard"
                element={
                    <ProtectedRoute allowedRoles={['lawyer']}>
                        <Layout showFooter={false}>
                            <LawyerDashboard />
                        </Layout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/lawyer-appointments"
                element={
                    <ProtectedRoute allowedRoles={['lawyer']}>
                        <Layout showFooter={false}>
                            <LawyerAppointments />
                        </Layout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/admin-dashboard"
                element={
                    <ProtectedRoute allowedRoles={['admin']}>
                        <Layout showFooter={false}>
                            <AdminDashboard />
                        </Layout>
                    </ProtectedRoute>
                }
            />

            <Route
                path="/agent/:documentId"
                element={
                    <ProtectedRoute allowedRoles={['user', 'lawyer', 'admin']}>
                        <Layout showFooter={false}>
                            <DocumentAgent />
                        </Layout>
                    </ProtectedRoute>
                }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

function App() {
    return (
        <ErrorBoundaryProvider>
            <Router>
                <ThemeProvider>
                    <AuthProvider>
                        <SocketProvider>
                            <AppRoutes />
                            <Toaster
                                position="top-right"
                                toastOptions={{
                                    duration: 3000,
                                    style: {
                                        background: 'var(--bg-card)',
                                        color: 'var(--text-primary)',
                                        border: '1px solid var(--border-color)',
                                        borderRadius: 'var(--radius-md)',
                                        boxShadow: 'var(--shadow-lg)'
                                    },
                                    success: {
                                        iconTheme: {
                                            primary: 'var(--success)',
                                            secondary: 'white'
                                        }
                                    },
                                    error: {
                                        iconTheme: {
                                            primary: 'var(--danger)',
                                            secondary: 'white'
                                        }
                                    }
                                }}
                            />
                        </SocketProvider>
                    </AuthProvider>
                </ThemeProvider>
            </Router>
        </ErrorBoundaryProvider>
    );
}

export default App;