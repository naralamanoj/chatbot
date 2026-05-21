import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import { Bot, MessageSquare, Shield, Zap, Sparkles, Terminal, Mic, Database } from 'lucide-react';

export const LandingPage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  // If already authenticated, skip landing page and redirect to dashboard
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.15 }
    }
  };

  const itemVariants = {
    hidden: { y: 30, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: { duration: 0.6, ease: 'easeOut' }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-manoj-darkBg text-gray-900 dark:text-gray-100 selection:bg-emerald-500 selection:text-white overflow-x-hidden">
      {/* Navbar */}
      <header className="sticky top-0 z-50 glass-effect border-b border-gray-200 dark:border-manoj-darkBorder transition-all duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Bot className="text-white" size={20} />
            </div>
            <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-emerald-500 to-emerald-400 bg-clip-text text-transparent">
              Manoj AI
            </span>
          </div>
          <nav className="flex items-center gap-4">
            <Link to="/login" className="text-sm font-semibold hover:text-emerald-500 transition-colors">
              Sign In
            </Link>
            <Link
              to="/signup"
              className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-all shadow-md shadow-emerald-600/10 hover:shadow-emerald-500/20"
            >
              Get Started
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative">
        {/* Glow Spheres */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none -z-10" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-32">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="text-center flex flex-col items-center max-w-4xl mx-auto"
          >
            <motion.div
              variants={itemVariants}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 text-xs font-semibold tracking-wide mb-6"
            >
              <Sparkles size={12} />
              <span>Introducing Manoj AI v1.0</span>
            </motion.div>

            <motion.h1
              variants={itemVariants}
              className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-none mb-6 text-gray-950 dark:text-white"
            >
              The Next-Gen{' '}
              <span className="bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-400 bg-clip-text text-transparent">
                AI Chat Companion
              </span>
            </motion.h1>

            <motion.p
              variants={itemVariants}
              className="text-base sm:text-xl text-gray-600 dark:text-neutral-400 max-w-2xl mb-10 leading-relaxed font-light"
            >
              Experience seamless conversational intelligence with a beautiful, fast ChatGPT-inspired layout. Voice control, real-time typing completion, markdown rendering, and local memory.
            </motion.p>

            <motion.div variants={itemVariants} className="flex flex-col sm:flex-row items-center gap-4">
              <Link
                to="/signup"
                className="w-full sm:w-auto px-8 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-2xl transition-all shadow-lg shadow-emerald-600/20 hover:shadow-emerald-500/30 transform hover:-translate-y-0.5 text-center"
              >
                Start Chatting Free
              </Link>
              <Link
                to="/login"
                className="w-full sm:w-auto px-8 py-4 glass-effect border border-gray-300 dark:border-manoj-darkBorder text-gray-700 dark:text-neutral-300 font-semibold rounded-2xl hover:bg-gray-100 dark:hover:bg-manoj-darkCard transition-all text-center"
              >
                Sign In to Account
              </Link>
            </motion.div>
          </motion.div>
        </div>

        {/* Feature Grid Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-gray-200 dark:border-manoj-darkBorder">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white">
              Packed with Advanced Capabilities
            </h2>
            <p className="mt-4 text-gray-600 dark:text-neutral-400">
              Manoj AI goes beyond basic chatting to deliver a full-featured workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Feature 1 */}
            <div className="p-6 rounded-2xl border border-gray-200 dark:border-manoj-darkBorder bg-white dark:bg-manoj-darkCard hover:border-emerald-500/50 hover:shadow-lg transition-all group">
              <div className="h-12 w-12 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <MessageSquare size={24} />
              </div>
              <h3 className="text-lg font-bold mb-2">Multi-Chat Flow</h3>
              <p className="text-sm text-gray-500 dark:text-neutral-400 leading-relaxed">
                Organize thoughts with pinning, favoriting, and grouping chat streams by date.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="p-6 rounded-2xl border border-gray-200 dark:border-manoj-darkBorder bg-white dark:bg-manoj-darkCard hover:border-emerald-500/50 hover:shadow-lg transition-all group">
              <div className="h-12 w-12 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <Terminal size={24} />
              </div>
              <h3 className="text-lg font-bold mb-2">Rich Code Panel</h3>
              <p className="text-sm text-gray-500 dark:text-neutral-400 leading-relaxed">
                Syntax highlighting in syntax-aware editor-like blocks. Copy codes in one click.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="p-6 rounded-2xl border border-gray-200 dark:border-manoj-darkBorder bg-white dark:bg-manoj-darkCard hover:border-emerald-500/50 hover:shadow-lg transition-all group">
              <div className="h-12 w-12 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <Mic size={24} />
              </div>
              <h3 className="text-lg font-bold mb-2">Voice Synthesis</h3>
              <p className="text-sm text-gray-500 dark:text-neutral-400 leading-relaxed">
                Speak directly using Speech-To-Text or listen to voice outputs using browser synthesis.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="p-6 rounded-2xl border border-gray-200 dark:border-manoj-darkBorder bg-white dark:bg-manoj-darkCard hover:border-emerald-500/50 hover:shadow-lg transition-all group">
              <div className="h-12 w-12 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                <Database size={24} />
              </div>
              <h3 className="text-lg font-bold mb-2">Smart Offline DB</h3>
              <p className="text-sm text-gray-500 dark:text-neutral-400 leading-relaxed">
                Fallback file-system persistence ensures the app runs everywhere without server dependencies.
              </p>
            </div>
          </div>
        </section>

        {/* Pricing / Mode Selector Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 mb-20">
          <div className="p-8 md:p-12 rounded-3xl bg-gradient-to-r from-emerald-900 to-neutral-900 text-white relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-emerald-500/20 rounded-full blur-[100px] pointer-events-none" />
            <div className="relative z-10 max-w-2xl">
              <h2 className="text-3xl font-extrabold mb-4">Production-Ready Architecture</h2>
              <p className="text-neutral-300 mb-8 font-light">
                Built using React, Next-gen Tailwind, Express, and JWT Auth. Seamlessly handles streaming OpenAI tokens or simulated typing fallback. Try it locally or deploy it to Vercel/Render instantly.
              </p>
              <div className="flex flex-wrap gap-4">
                <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-xl border border-white/15">
                  <Shield size={16} className="text-emerald-400" />
                  <span className="text-sm font-semibold">JWT Session Secures</span>
                </div>
                <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-xl border border-white/15">
                  <Zap size={16} className="text-emerald-400" />
                  <span className="text-sm font-semibold">Fast SSE Stream</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 dark:border-manoj-darkBorder bg-white dark:bg-manoj-darkCard py-8 transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-gray-500 dark:text-neutral-400">
            &copy; {new Date().getFullYear()} Manoj AI. Designed for modern productivity. All rights reserved.
          </p>
          <div className="flex items-center gap-6 text-xs text-gray-500 dark:text-neutral-400">
            <a href="#" className="hover:text-emerald-500 transition-colors">Privacy</a>
            <a href="#" className="hover:text-emerald-500 transition-colors">Terms</a>
            <a href="#" className="hover:text-emerald-500 transition-colors">Documentation</a>
          </div>
        </div>
      </footer>
    </div>
  );
};
