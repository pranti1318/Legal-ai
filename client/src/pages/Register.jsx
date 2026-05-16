import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Scale, Mail, Lock, Eye, EyeOff, User, ArrowRight, Check, Building2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import './Auth.css';

const Register = () => {
    const navigate = useNavigate();
    const { register, loading } = useAuth();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [acceptTerms, setAcceptTerms] = useState(false);
    const [role, setRole] = useState('user');
    const [errors, setErrors] = useState({});

    const passwordRequirements = [
        { met: password.length >= 6, text: 'At least 6 characters' },
        { met: /[A-Z]/.test(password), text: 'One uppercase letter' },
        { met: /[0-9]/.test(password), text: 'One number' },
    ];

    const validateForm = () => {
        const newErrors = {};
        
        if (!name || name.trim().length < 2) {
            newErrors.name = 'Please enter your full name';
        }
        
        if (!email) {
            newErrors.email = 'Email is required';
        } else if (!/\S+@\S+\.\S+/.test(email)) {
            newErrors.email = 'Please enter a valid email';
        }
        
        if (!password) {
            newErrors.password = 'Password is required';
        } else if (password.length < 6) {
            newErrors.password = 'Password must be at least 6 characters';
        }
        
        if (password !== confirmPassword) {
            newErrors.confirmPassword = 'Passwords do not match';
        }
        
        if (!acceptTerms) {
            newErrors.terms = 'You must accept the terms and conditions';
        }
        
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!validateForm()) return;
        
        try {
            await register(name, email, password, role);
            if (role === 'lawyer') {
                navigate('/lawyer-dashboard');
            } else {
                navigate('/dashboard');
            }
        } catch (error) {
            // Error already shown via toast in AuthContext
        }
    };

    const allRequirementsMet = passwordRequirements.every(req => req.met);

    return (
        <div className="auth-page">
            <div className="auth-container">
                <div className="auth-card">
                    <div className="auth-header">
                        <Link to="/" className="auth-logo">
                            <Scale />
                        </Link>
                        <h1>Create Account</h1>
                        <p>Join our platform as a user or lawyer</p>
                    </div>

                    <form onSubmit={handleSubmit} className="auth-form" noValidate>
                        <div className="role-section">
                            <span className="role-label">I want to join as</span>
                            <div className="role-selector">
                                <div 
                                    className={`role-option ${role === 'user' ? 'active' : ''}`}
                                    onClick={() => setRole('user')}
                                    role="button"
                                    tabIndex={0}
                                    onKeyPress={(e) => e.key === 'Enter' && setRole('user')}
                                >
                                    <div className="role-particles">
                                        <span className="role-particle"></span>
                                        <span className="role-particle"></span>
                                        <span className="role-particle"></span>
                                        <span className="role-particle"></span>
                                    </div>
                                    <div className="role-check">
                                        <Check size={14} />
                                    </div>
                                    <div className="role-icon">
                                        <User size={28} />
                                    </div>
                                    <div className="role-content">
                                        <span>User</span>
                                        <small>Seek legal help</small>
                                    </div>
                                </div>
                                <div 
                                    className={`role-option ${role === 'lawyer' ? 'active' : ''}`}
                                    onClick={() => setRole('lawyer')}
                                    role="button"
                                    tabIndex={0}
                                    onKeyPress={(e) => e.key === 'Enter' && setRole('lawyer')}
                                >
                                    <div className="role-particles">
                                        <span className="role-particle"></span>
                                        <span className="role-particle"></span>
                                        <span className="role-particle"></span>
                                        <span className="role-particle"></span>
                                    </div>
                                    <div className="role-check">
                                        <Check size={14} />
                                    </div>
                                    <div className="role-icon">
                                        <Building2 size={28} />
                                    </div>
                                    <div className="role-content">
                                        <span>Lawyer</span>
                                        <small>Offer legal services</small>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="form-group">
                            <label htmlFor="name">Full Name</label>
                            <div className={`input-wrapper ${errors.name ? 'error' : ''}`}>
                                <input
                                    type="text"
                                    id="name"
                                    className="form-control"
                                    placeholder="Enter your full name"
                                    value={name}
                                    onChange={(e) => {
                                        setName(e.target.value);
                                        if (errors.name) setErrors({ ...errors, name: '' });
                                    }}
                                    disabled={loading}
                                    autoComplete="name"
                                />
                                <User size={18} className="input-icon" />
                            </div>
                            {errors.name && (
                                <span className="input-error">{errors.name}</span>
                            )}
                        </div>

                        <div className="form-group">
                            <label htmlFor="email">Email Address</label>
                            <div className={`input-wrapper ${errors.email ? 'error' : ''}`}>
                                <input
                                    type="email"
                                    id="email"
                                    className="form-control"
                                    placeholder="Enter your email"
                                    value={email}
                                    onChange={(e) => {
                                        setEmail(e.target.value);
                                        if (errors.email) setErrors({ ...errors, email: '' });
                                    }}
                                    disabled={loading}
                                    autoComplete="email"
                                />
                                <Mail size={18} className="input-icon" />
                            </div>
                            {errors.email && (
                                <span className="input-error">{errors.email}</span>
                            )}
                        </div>

                        <div className="form-group">
                            <label htmlFor="password">Password</label>
                            <div className={`input-wrapper ${errors.password ? 'error' : ''}`}>
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    id="password"
                                    className="form-control"
                                    placeholder="Create a strong password"
                                    value={password}
                                    onChange={(e) => {
                                        setPassword(e.target.value);
                                        if (errors.password) setErrors({ ...errors, password: '' });
                                    }}
                                    disabled={loading}
                                    autoComplete="new-password"
                                />
                                <Lock size={18} className="input-icon" />
                                <button
                                    type="button"
                                    className="password-toggle"
                                    onClick={() => setShowPassword(!showPassword)}
                                    tabIndex={-1}
                                >
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                            {password.length > 0 && (
                                <div style={{ marginTop: '0.75rem' }}>
                                    {passwordRequirements.map((req, idx) => (
                                        <div key={idx} style={{ 
                                            display: 'flex', 
                                            alignItems: 'center', 
                                            gap: '0.5rem',
                                            fontSize: '0.8rem',
                                            color: req.met ? 'var(--success)' : 'var(--text-muted)',
                                            marginBottom: '0.25rem'
                                        }}>
                                            <Check size={14} />
                                            {req.text}
                                        </div>
                                    ))}
                                </div>
                            )}
                            {errors.password && (
                                <span className="input-error">{errors.password}</span>
                            )}
                        </div>

                        <div className="form-group">
                            <label htmlFor="confirmPassword">Confirm Password</label>
                            <div className={`input-wrapper ${errors.confirmPassword ? 'error' : ''}`}>
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    id="confirmPassword"
                                    className="form-control"
                                    placeholder="Confirm your password"
                                    value={confirmPassword}
                                    onChange={(e) => {
                                        setConfirmPassword(e.target.value);
                                        if (errors.confirmPassword) setErrors({ ...errors, confirmPassword: '' });
                                    }}
                                    disabled={loading}
                                    autoComplete="new-password"
                                />
                                <Lock size={18} className="input-icon" />
                            </div>
                            {errors.confirmPassword && (
                                <span className="input-error">{errors.confirmPassword}</span>
                            )}
                        </div>

                        <div className="form-options" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.75rem' }}>
                            <label className={`checkbox-wrapper ${errors.terms ? 'error' : ''}`}>
                                <input
                                    type="checkbox"
                                    checked={acceptTerms}
                                    onChange={(e) => {
                                        setAcceptTerms(e.target.checked);
                                        if (errors.terms) setErrors({ ...errors, terms: '' });
                                    }}
                                    disabled={loading}
                                />
                                <span>
                                    I agree to the{' '}
                                    <Link to="/terms" style={{ color: 'var(--accent-primary)' }}>Terms of Service</Link>
                                    {' '}and{' '}
                                    <Link to="/privacy" style={{ color: 'var(--accent-primary)' }}>Privacy Policy</Link>
                                </span>
                            </label>
                            {errors.terms && (
                                <span className="input-error">{errors.terms}</span>
                            )}
                        </div>

                        <button 
                            type="submit" 
                            className={`btn-auth ${loading ? 'loading' : ''}`}
                            disabled={loading || (password.length > 0 && !allRequirementsMet)}
                        >
                            {loading ? (
                                <>
                                    <span className="spinner"></span>
                                    Creating account...
                                </>
                            ) : (
                                <>
                                    Create {role === 'lawyer' ? 'Lawyer' : 'User'} Account
                                    <ArrowRight size={18} />
                                </>
                            )}
                        </button>
                    </form>

                    <div className="auth-footer">
                        <p>
                            Already have an account?{' '}
                            <Link to="/login">Sign in</Link>
                        </p>
                    </div>
                </div>

                <div className="auth-visual">
                    <div className="visual-content">
                        <h2>{role === 'lawyer' ? 'Join as a Lawyer' : 'Join Our Legal Platform'}</h2>
                        <p>
                            {role === 'lawyer' 
                                ? 'Connect with clients seeking legal help. Manage your consultations and grow your practice.'
                                : 'Get expert legal help from verified lawyers. Upload documents for AI analysis and book consultations.'
                            }
                        </p>
                        <div className="visual-features">
                            {role === 'lawyer' ? (
                                <>
                                    <div className="visual-feature">
                                        <span className="check">✓</span>
                                        Manage consultations
                                    </div>
                                    <div className="visual-feature">
                                        <span className="check">✓</span>
                                        Build your profile
                                    </div>
                                    <div className="visual-feature">
                                        <span className="check">✓</span>
                                        Get verified badge
                                    </div>
                                    <div className="visual-feature">
                                        <span className="check">✓</span>
                                        Earn trust with clients
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="visual-feature">
                                        <span className="check">✓</span>
                                        Free document analysis
                                    </div>
                                    <div className="visual-feature">
                                        <span className="check">✓</span>
                                        Connect with lawyers
                                    </div>
                                    <div className="visual-feature">
                                        <span className="check">✓</span>
                                        Book consultations
                                    </div>
                                    <div className="visual-feature">
                                        <span className="check">✓</span>
                                        Secure & encrypted
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Register;