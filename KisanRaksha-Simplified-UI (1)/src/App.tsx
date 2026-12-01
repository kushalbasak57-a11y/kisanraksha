import React from 'react';
import { Sprout } from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AssessmentView } from './components/AssessmentView';
import { AuthScreen } from './components/AuthScreen';
import { BuyerDashboardView } from './components/BuyerDashboardView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { MandiView } from './components/MandiView';
import { MarketplaceView } from './components/MarketplaceView';
import { OnboardingModal } from './components/OnboardingModal';
import { ProfileHistoryView } from './components/ProfileHistoryView';
import { AppProvider, useApp } from './context/AppContext';

function KisanRakshaRouter() {
  const {
    authLoading,
    needsOnboarding,
    role,
    profile,
    buyerProfile,
    adminProfile,
    activeSection,
  } = useApp();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-3 p-6">
        <span className="w-11 h-11 rounded-xl bg-emerald-700 text-white flex items-center justify-center">
          <Sprout className="w-6 h-6" />
        </span>
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
          Loading KisanRaksha...
        </p>
      </div>
    );
  }

  if (needsOnboarding) {
    return <OnboardingModal />;
  }

  if (role === 'buyer' && buyerProfile) {
    return (
      <Layout>
        {activeSection === 'mandi' ? <MandiView /> : <BuyerDashboardView />}
      </Layout>
    );
  }

  if (role === 'admin' && adminProfile) {
    return (
      <Layout>
        <AdminDashboardView />
      </Layout>
    );
  }

  if (role === 'farmer' && profile) {
    return (
      <Layout>
        {activeSection === 'dashboard' && <DashboardView />}
        {activeSection === 'assessment' && <AssessmentView />}
        {activeSection === 'mandi' && <MandiView />}
        {activeSection === 'marketplace' && <MarketplaceView />}
        {activeSection === 'profile' && <ProfileHistoryView />}
      </Layout>
    );
  }

  return <AuthScreen />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <KisanRakshaRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
