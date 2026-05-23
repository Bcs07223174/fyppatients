import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './lib/firebase';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Chat from './components/Chat';
import DoctorList, { Doctor } from './components/DoctorList';
import Booking from './components/Booking';
import History from './components/History';
import Auth from './components/Auth';
import Profile from './components/Profile';
import MedicalRecords from './components/MedicalRecords';
import VerifyPatient from './components/VerifyPatient';
import Notifications from './components/Notifications';
import { motion, AnimatePresence } from 'motion/react';
import { Loader2, Search, User, Menu, X } from 'lucide-react';
import { cn } from './lib/utils';

type TabId = 'dashboard' | 'doctors' | 'chat' | 'history' | 'profile' | 'records';

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [initialSpecialty, setInitialSpecialty] = useState<string | null>(null);
  const [verifyId, setVerifyId] = useState<string | null>(null);
  const [verifyType, setVerifyType] = useState<'patient' | 'appointment' | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    // Check for verification param in URL
    const params = new URLSearchParams(window.location.search);
    const verify = params.get('verify');
    const checkin = params.get('checkin');

    if (verify) {
      setVerifyId(verify);
      setVerifyType('patient');
    } else if (checkin) {
      setVerifyId(checkin);
      setVerifyType('appointment');
    }

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setInitializing(false);
    });
    return unsubscribe;
  }, []);

  const handleRecommend = async (specialty: string) => {
    const safeSpecialty = specialty || 'General Physician';
    setInitialSpecialty(safeSpecialty);
    setActiveTab('doctors');

    if (auth.currentUser) {
      try {
        await addDoc(collection(db, 'notifications'), {
          userId: auth.currentUser.uid,
          title: 'Specialist Recommended',
          message: `Our AI Assistant suggests seeing a ${safeSpecialty} based on your symptoms.`,
          type: 'system',
          read: false,
          createdAt: serverTimestamp()
        });
      } catch (err) {
        console.error("Error creating notification:", err);
      }
    }
  };

  const clearVerify = () => {
    setVerifyId(null);
    setVerifyType(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('verify');
    url.searchParams.delete('checkin');
    window.history.replaceState({}, '', url);
  };

  const handleBookingSuccess = () => {
    setSelectedDoctor(null);
    setActiveTab('history');
  };

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-doctor-bg">
        <Loader2 className="w-10 h-10 text-doctor-sky animate-spin" />
      </div>
    );
  }

  if (verifyId && verifyType) {
    return <VerifyPatient id={verifyId} type={verifyType} onBack={clearVerify} />;
  }

  const isTabProtected = (tab: TabId) => ['history', 'profile', 'records'].includes(tab);

  return (
    <div className="flex min-h-screen bg-doctor-bg relative">
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-doctor-text/40 backdrop-blur-sm z-[60] lg:hidden"
          />
        )}
      </AnimatePresence>

      <aside className={cn(
        "fixed inset-y-0 left-0 z-[70] w-72 transform transition-transform duration-300 ease-in-out lg:translate-x-0 bg-white",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <Sidebar 
          user={user}
          activeTab={activeTab} 
          onTabChange={(tab) => {
            setActiveTab(tab);
            setSelectedDoctor(null);
            setInitialSpecialty(null);
          }} 
          onClose={() => setIsSidebarOpen(false)}
        />
      </aside>
      
      <main className="flex-1 lg:ml-72 min-h-screen">
        <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto">
          <header className="flex items-center justify-between gap-4 mb-6 sm:mb-10 bg-white/50 backdrop-blur-md p-3 sm:p-4 rounded-3xl border border-doctor-border shadow-sm">
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setIsSidebarOpen(true)}
                className="lg:hidden p-2 bg-white rounded-xl border border-doctor-border text-doctor-muted hover:text-doctor-sky transition-colors"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="hidden sm:block flex-1 max-w-xs md:max-w-md relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-doctor-muted" />
                <input 
                  type="text" 
                  placeholder="Search..."
                  className="w-full pl-10 sm:pl-12 pr-4 py-2 sm:py-3 bg-white border border-doctor-border rounded-xl sm:rounded-2xl outline-none focus:ring-2 focus:ring-doctor-sky transition-all text-xs sm:text-sm font-medium"
                />
              </div>
            </div>
            
            <div className="flex items-center gap-2 sm:gap-4">
              {user ? (
                <>
                  <Notifications />
                  <button 
                    onClick={() => setActiveTab('profile')}
                    className="flex items-center gap-3 pl-2 pr-4 py-2 bg-white rounded-2xl border border-doctor-border shadow-sm hover:border-doctor-sky transition-all"
                  >
                    <div className="w-9 h-9 bg-doctor-sky/10 rounded-xl flex items-center justify-center text-doctor-sky">
                      <User className="w-5 h-5" />
                    </div>
                    <div className="text-left hidden sm:block">
                      <p className="text-[10px] font-bold text-doctor-muted uppercase tracking-widest leading-none mb-0.5">Patient Profile</p>
                      <p className="text-xs font-bold text-doctor-text leading-none">{user.email?.split('@')[0]}</p>
                    </div>
                  </button>
                </>
              ) : (
                <button 
                  onClick={() => setActiveTab('profile')}
                  className="px-6 py-2.5 bg-doctor-sky text-white rounded-xl font-bold text-sm hover:bg-doctor-sky-dark transition-all shadow-lg shadow-sky-100"
                >
                  Sign In
                </button>
              )}
            </div>
          </header>

          {isTabProtected(activeTab) && !user ? (
            <Auth onAuthSuccess={() => {}} />
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <Dashboard 
                  user={user}
                  onSpecialtySelect={(spec) => {
                    setInitialSpecialty(spec === 'All' ? null : spec);
                    setActiveTab('doctors');
                  }}
                  onDoctorSelect={(doc) => {
                    setSelectedDoctor(doc);
                    setActiveTab('doctors');
                  }}
                />
              )}
              
              {activeTab === 'doctors' && (
                selectedDoctor ? (
                  !user ? (
                    <Auth onAuthSuccess={() => {}} />
                  ) : (
                    <Booking 
                      doctor={selectedDoctor} 
                      onBack={() => setSelectedDoctor(null)} 
                      onSuccess={handleBookingSuccess}
                    />
                  )
                ) : (
                  <DoctorList 
                    initialSpecialty={initialSpecialty}
                    onSelectDoctor={(doc) => setSelectedDoctor(doc)} 
                  />
                )
              )}
              
              {activeTab === 'chat' && <Chat onRecommend={handleRecommend} />}
              
              {activeTab === 'history' && user && <History />}

              {activeTab === 'profile' && user && <Profile />}

              {activeTab === 'records' && user && <MedicalRecords />}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
