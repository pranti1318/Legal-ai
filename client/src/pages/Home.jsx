import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import './Home.css';
import {
    FileText,
    Search,
    Shield,
    Users,
    CheckCircle,
    ArrowRight,
    Upload,
    Brain,
    MessageSquare,
    Star,
    Zap,
    Lock
} from 'lucide-react';
import './Home.css';

const Home = () => {
    const features = [
        {
            icon: <Upload size={32} />,
            title: 'Upload Your Document',
            description: 'Snap a photo of your contract or upload a PDF. Even that crumpled lease agreement from your drawer works.'
        },
        {
            icon: <Brain size={32} />,
            title: 'Get Instant Clarity',
            description: 'Our AI reads through the legal maze and highlights what actually matters - the risks, the fine print, and the gotchas.'
        },
        {
            icon: <MessageSquare size={32} />,
            title: 'Talk to Real Lawyers',
            description: 'Need human advice? Connect with experienced lawyers who explain things in normal language, not legalese.'
        }
    ];

    const benefits = [
        { icon: <Zap size={24} />, text: 'Instant document analysis' },
        { icon: <Lock size={24} />, text: 'Secure & confidential' },
        { icon: <CheckCircle size={24} />, text: 'Verified lawyers only' },
        { icon: <Star size={24} />, text: 'Ratings & reviews' }
    ];

    const stats = [
        { value: '10K+', label: 'People Helped' },
        { value: '500+', label: 'Trusted Lawyers' },
        { value: '98%', label: 'Would Recommend' },
        { value: '24/7', label: 'AI Always Ready' }
    ];

    return (
        <div className="home-page">
            {/* Hero Section */}
            <section className="hero">
                <div className="hero-bg">
                    <div className="hero-gradient" />
                    <div className="hero-pattern" />
                </div>

                <div className="hero-content">
                    <motion.div
                        className="hero-text"
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8 }}
                    >
                        <span className="hero-badge">
                            <Zap size={16} />
                            AI-Powered Legal Tech
                        </span>

                        <h1>
                            Legal Documents Made Simple with{' '}
                            <span className="text-gradient">Smart AI</span>
                        </h1>

                        <p className="hero-description">
                            Ever stared at a contract and felt lost? We get it. Upload your document 
                            and our AI breaks down the legal jargon into plain English. Then connect 
                            with real lawyers who actually care about your case.
                        </p>

                        <div className="hero-cta">
                            <Link to="/analyze" className="btn btn-primary btn-lg">
                                <Upload size={20} />
                                Analyze Document
                            </Link>
                            <Link to="/lawyers" className="btn btn-outline btn-lg">
                                Find a Lawyer
                                <ArrowRight size={20} />
                            </Link>
                        </div>

                        <div className="hero-benefits">
                            {benefits.map((benefit, index) => (
                                <div key={index} className="benefit-item">
                                    {benefit.icon}
                                    <span>{benefit.text}</span>
                                </div>
                            ))}
                        </div>
                    </motion.div>

                    <motion.div
                        className="hero-visual"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.6, delay: 0.1 }}
                    >
                        <div className="visual-card">
                            <div className="visual-header">
                                <div className="visual-dots">
                                    <span /><span /><span />
                                </div>
                                <span className="visual-title">Document Analysis</span>
                            </div>
                            <div className="visual-content">
                                <div className="analysis-item">
                                    <div className="analysis-icon risk-high">!</div>
                                    <div className="analysis-text">
                                        <strong>Non-Compete Clause</strong>
                                        <span>High risk - 2 year restriction</span>
                                    </div>
                                </div>
                                <div className="analysis-item">
                                    <div className="analysis-icon risk-medium">~</div>
                                    <div className="analysis-text">
                                        <strong>Liability Limitation</strong>
                                        <span>Medium risk - Review recommended</span>
                                    </div>
                                </div>
                                <div className="analysis-item">
                                    <div className="analysis-icon risk-low">✓</div>
                                    <div className="analysis-text">
                                        <strong>Termination Terms</strong>
                                        <span>Low risk - Standard clause</span>
                                    </div>
                                </div>
                                <div className="risk-score">
                                    <div className="score-label">Overall Risk Score</div>
                                    <div className="score-bar">
                                        <div className="score-fill" style={{ width: '45%' }} />
                                    </div>
                                    <div className="score-value">45/100</div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </section>

            {/* Stats Section */}
            <section className="stats-section">
                <div className="container">
                    <div className="stats-grid">
                        {stats.map((stat, index) => (
                            <motion.div
                                key={index}
                                className="stat-item"
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ delay: index * 0.05 }}
                                viewport={{ once: true }}
                            >
                                <div className="stat-value">{stat.value}</div>
                                <div className="stat-label">{stat.label}</div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* How It Works */}
            <section className="how-it-works">
                <div className="container">
                    <motion.div
                        className="section-header"
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                    >
                        <h2>How It Works</h2>
                        <p>Three steps to understanding what you're signing</p>
                    </motion.div>

                    <div className="features-grid">
                        {features.map((feature, index) => (
                            <motion.div
                                key={index}
                                className="feature-card"
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ delay: index * 0.05 }}
                                viewport={{ once: true }}
                            >
                                <div className="feature-number">{index + 1}</div>
                                <div className="feature-icon">{feature.icon}</div>
                                <h3>{feature.title}</h3>
                                <p>{feature.description}</p>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA Section */}
            <section className="cta-section">
                <div className="container">
                    <motion.div
                        className="cta-card"
                        initial={{ opacity: 0, scale: 0.95 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                    >
                        <div className="cta-content">
                            <h2>Stop Guessing What Your Contract Says</h2>
                            <p>
                                Join thousands who've already avoided bad deals and found the right 
                                legal help. Your first document analysis is free.
                            </p>
                            <div className="cta-buttons">
                                <Link to="/register" className="btn btn-primary btn-lg">
                                    Try It Free
                                </Link>
                                <Link to="/about" className="btn btn-secondary btn-lg">
                                    See How It Works
                                </Link>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </section>
        </div>
    );
};

export default Home;
