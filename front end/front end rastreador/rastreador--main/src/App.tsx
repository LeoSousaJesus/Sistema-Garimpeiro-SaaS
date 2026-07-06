/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Hero } from './components/Hero';
import { DashboardPreview } from './components/DashboardPreview';
import { Features } from './components/Features';
import { LiveToast } from './components/LiveToast';
import { Pricing } from './components/Pricing';
import { OnboardingForm } from './components/OnboardingForm';
import { AdminDashboard } from './components/AdminDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { motion, useScroll, useTransform } from 'motion/react';
import { Toaster } from 'sonner';

export default function App() {
  const { scrollY } = useScroll();
  const [currentPage, setCurrentPage] = useState('landing');

  // Simple URL-based routing
  useEffect(() => {
    const path = window.location.pathname;
    if (path === '/painel' || path === '/painel/') {
      setCurrentPage('admin');
    } else {
      setCurrentPage('landing');
    }

    // Listen for popstate (back/forward)
    const handlePopState = () => {
      const newPath = window.location.pathname;
      setCurrentPage(newPath === '/painel' || newPath === '/painel/' ? 'admin' : 'landing');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  
  // Scroll-jacking depth effect
  const heroScale = useTransform(scrollY, [0, 400], [1, 0.85]);
  const heroOpacity = useTransform(scrollY, [0, 300], [1, 0]);
  const heroY = useTransform(scrollY, [0, 400], [0, 100]);

  // If on /painel, render the admin dashboard
  if (currentPage === 'admin') {
    return (
      <ErrorBoundary>
        <AdminDashboard />
        <Toaster theme="dark" position="top-right" />
      </ErrorBoundary>
    );
  }

  // Default: Landing page (funil de conversão)
  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-950 text-slate-50 selection:bg-purple-500/30 font-sans">
         <div className="fixed inset-0 z-0 pointer-events-none">
            <div className="absolute top-[-20%] left-[-10%] w-[40%] h-[40%] bg-blue-900/30 blur-[120px] rounded-full" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[30%] h-[30%] bg-purple-900/30 blur-[100px] rounded-full" />
         </div>
         
         <motion.div 
           className="relative z-10 w-full"
           style={{ scale: heroScale, opacity: heroOpacity, y: heroY }}
         >
           <Hero />
         </motion.div>

         <div className="relative z-20">
           <DashboardPreview />
           <Features />
           <Pricing />
           <OnboardingForm />
         </div>

         <LiveToast />
      </div>
    </ErrorBoundary>
  );
}
