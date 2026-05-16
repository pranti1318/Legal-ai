import React from "react";
import { motion } from "framer-motion";
import "./About.css";
import {
  Brain,
  Scale,
  Shield,
  Zap,
  Users,
  Target,
  Award,
  Sparkles,
  CheckCircle,
  ArrowRight,
  Cpu,
  Lock,
  TrendingUp,
  Globe,
  Heart,
  Lightbulb,
} from "lucide-react";
import "./About.css";

const About = () => {
  const features = [
    {
      icon: <Brain size={32} />,
      title: "AI That Actually Helps",
      description:
        "Our AI doesn't just scan documents - it understands context, spots red flags, and explains things like a friend would. No robot speak.",
      color: "#667eea",
    },
    {
      icon: <Shield size={32} />,
      title: "Your Privacy Matters",
      description:
        "We encrypt everything. Your documents are yours alone. We don't sell data, we don't share it, and we definitely don't read it for fun.",
      color: "#4ade80",
    },
    {
      icon: <Zap size={32} />,
      title: "Fast When You Need It",
      description:
        "Got a contract to sign tomorrow? Upload it now and get answers in minutes, not days. Because legal deadlines don't wait.",
      color: "#f59e0b",
    },
    {
      icon: <Users size={32} />,
      title: "Real Lawyers, Real Help",
      description:
        "When AI isn't enough, talk to actual lawyers who've been practicing for years. They speak human, not just legal.",
      color: "#ec4899",
    },
  ];

  const stats = [
    { value: "50K+", label: "Documents Reviewed", icon: <Scale size={24} /> },
    { value: "1000+", label: "Lawyers on Platform", icon: <Users size={24} /> },
    { value: "95%", label: "Find It Helpful", icon: <Target size={24} /> },
    { value: "24/7", label: "AI Available", icon: <Zap size={24} /> },
  ];

  const values = [
    {
      icon: <Lightbulb size={28} />,
      title: "Keep It Simple",
      description:
        "Legal stuff is complicated enough. We make it simple, clear, and actually useful.",
    },
    {
      icon: <Heart size={28} />,
      title: "We Actually Care",
      description:
        "Legal problems are stressful. We get it. That's why we built something that actually helps.",
    },
    {
      icon: <Lock size={28} />,
      title: "Trust First",
      description:
        "Your documents are private. Your data is secure. No exceptions, no excuses.",
    },
    {
      icon: <TrendingUp size={28} />,
      title: "Always Improving",
      description:
        "We listen to feedback and make things better. Because good enough isn't good enough.",
    },
  ];

  const timeline = [
    {
      year: "2024",
      title: "Platform Launch",
      description:
        "LegalAI goes live, revolutionizing legal document analysis in India.",
    },
    {
      year: "2025",
      title: "AI Enhancement",
      description:
        "Integrated ChatGPT-4 for advanced natural language understanding.",
    },
    {
      year: "2026",
      title: "Nationwide Expansion",
      description:
        "Partnered with 1000+ lawyers across all major Indian cities.",
    },
    {
      year: "Future",
      title: "Global Vision",
      description:
        "Expanding to international markets with multilingual support.",
    },
  ];

  return (
    <div className="about-page">
      {/* Hero Section */}
      <section className="about-hero">
        <div className="hero-background">
          <div className="gradient-orb orb-1"></div>
          <div className="gradient-orb orb-2"></div>
          <div className="gradient-orb orb-3"></div>
        </div>

        <div className="about-container">
          <motion.div
            className="hero-card"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75 }}
          >
            {/* Left — text panel */}
            <div className="hero-left">
              <div className="hero-badge">
                <Sparkles size={15} />
                <span>About LegalAI</span>
              </div>

              <h1 className="hero-title">
                Making Legal Help
                <br />
                <span className="gradient-text">Accessible For Everyone</span>
              </h1>

              <p className="hero-description">
                We started LegalAI because we've all been there — staring at a
                contract, wondering if we're about to make a huge mistake. Legal
                help shouldn't cost a fortune or require a law degree. So we
                built something that actually helps real people with real legal
                questions.
              </p>

              <div className="hero-cta-row">
                <a href="/analyze" className="btn btn-primary">
                  Try It Free <ArrowRight size={16} />
                </a>
                <a href="/lawyers" className="btn btn-outline">
                  Find a Lawyer
                </a>
              </div>
            </div>

            {/* Right — stats panel */}
            <div className="hero-right">
              <div className="hero-stats-label">
                <TrendingUp size={14} />
                <span>Platform at a glance</span>
              </div>
              <div className="hero-stats">
                {stats.map((stat, index) => (
                  <motion.div
                    key={index}
                    className="stat-item"
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3 + index * 0.1 }}
                  >
                    <div className="stat-icon">{stat.icon}</div>
                    <div className="stat-value">{stat.value}</div>
                    <div className="stat-label">{stat.label}</div>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Mission Section */}
      <section className="mission-section">
        <div className="about-container">
          <motion.div
            className="section-header"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2>Our Mission</h2>
            <p>
              Making legal help something everyone can actually afford and
              understand
            </p>
          </motion.div>

          <div className="mission-content">
            <motion.div
              className="mission-card primary"
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <div className="mission-icon">
                <Globe size={48} />
              </div>
              <h3>For Everyone</h3>
              <p>
                Legal help costs too much. Period. We're changing that by using
                AI to do the heavy lifting, so you only pay for what you
                actually need - human expertise when it matters.
              </p>
            </motion.div>

            <motion.div
              className="mission-card secondary"
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <div className="mission-icon">
                <Cpu size={48} />
              </div>
              <h3>Smart Technology</h3>
              <p>
                We use AI that actually works. Not the buzzword kind - the kind
                that reads your rental agreement and tells you about that
                sketchy clause on page 7 that you almost missed.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="features-section">
        <div className="about-container">
          <motion.div
            className="section-header"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2>Why Choose LegalAI?</h2>
            <p>Because legal help should be helpful, not confusing</p>
          </motion.div>

          <div className="features-grid">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                className="feature-card"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05 }}
                whileHover={{ y: -10 }}
              >
                <div
                  className="feature-icon"
                  style={{
                    background: `linear-gradient(135deg, ${feature.color}, ${feature.color}dd)`,
                  }}
                >
                  {feature.icon}
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section className="values-section">
        <div className="about-container">
          <motion.div
            className="section-header"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2>Our Core Values</h2>
            <p>The principles that guide everything we do</p>
          </motion.div>

          <div className="values-grid">
            {values.map((value, index) => (
              <motion.div
                key={index}
                className="value-card"
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05 }}
              >
                <div className="value-icon">{value.icon}</div>
                <h3>{value.title}</h3>
                <p>{value.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline Section */}
      <section className="timeline-section">
        <div className="about-container">
          <motion.div
            className="section-header"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2>Our Journey</h2>
            <p>Building the future of legal technology</p>
          </motion.div>

          <div className="timeline">
            {timeline.map((item, index) => (
              <motion.div
                key={index}
                className="timeline-item"
                initial={{ opacity: 0, x: index % 2 === 0 ? -30 : 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.2 }}
              >
                <div className="timeline-marker">
                  <div className="timeline-dot"></div>
                </div>
                <div className="timeline-content">
                  <div className="timeline-year">{item.year}</div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Technology Section */}
      <section className="tech-section">
        <div className="about-container">
          <motion.div
            className="tech-content"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="tech-info">
              <h2>Powered by Advanced AI</h2>
              <p className="tech-description">
                Our platform leverages the latest in artificial intelligence and
                natural language processing to understand and analyze legal
                documents with unprecedented accuracy.
              </p>

              <div className="tech-features">
                <div className="tech-feature">
                  <CheckCircle size={20} />
                  <span>
                    ChatGPT-4 Integration for natural language understanding
                  </span>
                </div>
                <div className="tech-feature">
                  <CheckCircle size={20} />
                  <span>
                    Machine Learning models trained on millions of legal
                    documents
                  </span>
                </div>
                <div className="tech-feature">
                  <CheckCircle size={20} />
                  <span>
                    Real-time Socket.IO for instant notifications and updates
                  </span>
                </div>
                <div className="tech-feature">
                  <CheckCircle size={20} />
                  <span>Secure cloud infrastructure with 99.9% uptime</span>
                </div>
              </div>
            </div>

            <div className="tech-visual">
              <div className="tech-circle circle-1">
                <Brain size={40} />
              </div>
              <div className="tech-circle circle-2">
                <Cpu size={32} />
              </div>
              <div className="tech-circle circle-3">
                <Zap size={28} />
              </div>
              <div className="tech-circle circle-4">
                <Shield size={24} />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta-section">
        <div className="about-container">
          <motion.div
            className="cta-content"
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
          >
            <Award size={48} className="cta-icon" />
            <h2>Ready to Stop Worrying About Legal Documents?</h2>
            <p>
              Join thousands who've already found clarity and the right legal
              help
            </p>
            <div className="cta-buttons">
              <a href="/analyze" className="btn btn-primary btn-lg">
                Try It Free
                <ArrowRight size={20} />
              </a>
              <a href="/lawyers" className="btn btn-secondary btn-lg">
                Find a Lawyer
              </a>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
};

export default About;
