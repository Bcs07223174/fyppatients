import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy, doc, updateDoc } from 'firebase/firestore';
import { ref, update } from 'firebase/database';
import { auth, db, rtdb } from '../lib/firebase';
import { 
  Calendar, 
  Clock, 
  User, 
  Stethoscope, 
  ChevronRight, 
  Activity, 
  AlertCircle, 
  QrCode,
  CheckCircle2,
  XCircle,
  MoreVertical,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { QRCodeCanvas } from 'qrcode.react';

export default function History() {
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'active' | 'past'>('active');
  const [selectedApt, setSelectedApt] = useState<any | null>(null);
  const [aptToCancel, setAptToCancel] = useState<any | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    // Load from Cache
    const cached = localStorage.getItem(`appointments_${auth.currentUser?.uid}`);
    if (cached) {
      try {
        setAppointments(JSON.parse(cached));
        setLoading(false);
      } catch (e) {
        console.error("Cache corrupted:", e);
      }
    }

    const fetchAppointments = async () => {
      if (!auth.currentUser) return;
      setLoading(true);
      try {
        const path = 'appointments';
        const q = query(
          collection(db, path),
          where('patientId', '==', auth.currentUser.uid)
        );
        
        const snap = await getDocs(q);
        
        const fetched = snap.docs.map(doc => ({
          id: doc.id, 
          ...doc.data(), 
          _collection: 'appointments' 
        })).sort((a: any, b: any) => {
          const aTime = a.createdAt?.seconds || 0;
          const bTime = b.createdAt?.seconds || 0;
          return bTime - aTime;
        });

        setAppointments(fetched);
        localStorage.setItem(`appointments_${auth.currentUser?.uid}`, JSON.stringify(fetched));
      } catch (err) {
        console.error("Error fetching appointments:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchAppointments();
  }, []);

  const handleCancel = async () => {
    if (!aptToCancel) return;
    setCancelling(true);
    try {
      const collectionName = 'appointments';
      await updateDoc(doc(db, collectionName, aptToCancel.id), { status: 'cancelled' });
      
      // Sync to RTDB
      try {
        await update(ref(rtdb, `appointments/${aptToCancel.id}`), { status: 'cancelled' });
      } catch (rtdErr) {
        console.error("RTDB Update Error:", rtdErr);
      }

      const updated = appointments.map(a => a.id === aptToCancel.id ? { ...a, status: 'cancelled' } : a);
      setAppointments(updated);
      localStorage.setItem(`appointments_${auth.currentUser?.uid}`, JSON.stringify(updated));
      setAptToCancel(null);
    } catch (err) {
      console.error("Error cancelling:", err);
    } finally {
      setCancelling(false);
    }
  };

  const activeApts = appointments.filter(a => a.status === 'confirmed' || a.status === 'pending');
  const pastApts = appointments.filter(a => a.status === 'completed' || a.status === 'cancelled');

  const displayApts = activeTab === 'active' ? activeApts : pastApts;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'bg-emerald-50 text-emerald-600 border-emerald-100';
      case 'completed': return 'bg-sky-50 text-sky-600 border-sky-100';
      case 'cancelled': return 'bg-rose-50 text-rose-600 border-rose-100';
      default: return 'bg-amber-50 text-amber-600 border-amber-100';
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 pb-20">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-doctor-text mb-2">Appointments</h1>
          <p className="text-doctor-muted text-xs sm:text-sm">Manage your upcoming visits and clinical consultations.</p>
        </div>
        
        <div className="flex bg-white p-1 rounded-2xl border border-doctor-border shadow-sm w-fit">
          <button 
            onClick={() => setActiveTab('active')}
            className={cn(
              "px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all",
              activeTab === 'active' ? "bg-doctor-sky text-white shadow-md shadow-sky-100" : "text-doctor-muted hover:text-doctor-sky"
            )}
          >
            Active
          </button>
          <button 
            onClick={() => setActiveTab('past')}
            className={cn(
              "px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all",
              activeTab === 'past' ? "bg-doctor-sky text-white shadow-md shadow-sky-100" : "text-doctor-muted hover:text-doctor-sky"
            )}
          >
            History
          </button>
        </div>
      </header>

      {loading ? (
        <div className="space-y-4">
          {[1,2,3].map(i => <div key={i} className="h-32 bg-white rounded-[40px] border border-doctor-border animate-pulse" />)}
        </div>
      ) : displayApts.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-[48px] border border-dashed border-doctor-border">
          <Calendar className="w-12 h-12 text-doctor-border mx-auto mb-6" />
          <h3 className="text-xl font-bold text-doctor-text mb-2">No {activeTab} appointments</h3>
          <p className="text-doctor-muted">Your booking list is currently empty for this category.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {displayApts.map((apt) => (
            <motion.div
              layout
              key={apt.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-3xl sm:rounded-[40px] border border-doctor-border p-5 sm:p-8 shadow-sm hover:shadow-xl transition-all group relative overflow-hidden"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-8">
                <div className="flex items-center gap-4 sm:gap-6">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 bg-doctor-sidebar rounded-2xl sm:rounded-3xl flex items-center justify-center text-doctor-sky border border-doctor-border group-hover:bg-doctor-sky group-hover:text-white transition-all shadow-inner relative shrink-0">
                    <Stethoscope className="w-8 h-8 sm:w-10 sm:h-10" />
                    {apt.status === 'confirmed' && (
                      <div className="absolute -top-2 -right-2 w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center text-white border-2 border-white shadow-sm">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </div>
                    )}
                    {apt.status === 'completed' && (
                      <div className="absolute inset-0 bg-doctor-text/10 rounded-3xl flex items-center justify-center backdrop-blur-[1px]">
                         <div className="border-2 border-doctor-text rotate-12 px-1 py-0.5 rounded text-[8px] font-black uppercase text-doctor-text bg-white/80">USED</div>
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2">
                      <h3 className="font-bold text-xl sm:text-2xl text-doctor-text">Dr. {apt.doctorName}</h3>
                      <span className={cn(
                        "px-3 sm:px-4 py-0.5 sm:py-1 rounded-full text-[8px] sm:text-[10px] font-bold uppercase tracking-widest border",
                        getStatusColor(apt.status)
                      )}>
                        {apt.status}
                      </span>
                    </div>
                    <p className="text-doctor-sky font-bold text-[10px] sm:text-xs uppercase tracking-[0.2em] mb-3 sm:mb-4">{apt.specialization || apt.specialty}</p>
                    <div className="flex flex-wrap items-center gap-3 sm:gap-6 text-xs sm:text-sm font-medium text-doctor-muted">
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-doctor-sky" />
                        {new Date(apt.appointmentDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                      </div>
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-doctor-sky" />
                        {apt.appointmentTime}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  {(apt.status === 'confirmed' || apt.status === 'pending') && (
                    <div className="hidden sm:block p-3 bg-doctor-sidebar rounded-2xl border border-doctor-border shadow-inner opacity-80 group-hover:opacity-100 transition-opacity">
                      <QRCodeCanvas 
                        value={apt.appointmentKey || apt.id}
                        size={60}
                        level="H"
                        includeMargin={false}
                        className="rounded-lg"
                      />
                    </div>
                  )}
                  <div className="flex flex-col gap-2">
                    <button 
                      onClick={() => setSelectedApt(apt)}
                      disabled={apt.status === 'completed'}
                      className={cn(
                        "px-6 py-3 rounded-2xl font-bold text-sm transition-all",
                        apt.status === 'completed' 
                          ? "bg-doctor-sidebar text-doctor-muted cursor-not-allowed border border-doctor-border"
                          : "bg-doctor-sky text-white shadow-lg shadow-sky-100 hover:bg-doctor-sky-dark"
                      )}
                    >
                      {apt.status === 'completed' ? 'Checked In' : 'Management'}
                    </button>
                    {(apt.status === 'pending' || apt.status === 'confirmed') && (
                      <button 
                        onClick={() => setAptToCancel(apt)}
                        className="px-6 py-3 text-rose-500 font-bold text-sm hover:bg-rose-50 rounded-2xl transition-all"
                      >
                        Cancel Visit
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {apt.symptoms && (
                <div className="mt-8 pt-6 border-t border-doctor-border/50 flex items-start gap-3">
                  <div className="p-2 bg-amber-50 rounded-xl text-amber-500">
                    <AlertCircle className="w-4 h-4" />
                  </div>
                  <p className="text-sm text-doctor-muted italic leading-relaxed">
                    Note: "{apt.symptoms}"
                  </p>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Appointment Detail Modal */}
      <AnimatePresence>
        {selectedApt && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-doctor-text/20 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-lg rounded-[40px] sm:rounded-[48px] overflow-hidden shadow-2xl relative max-h-[90vh] overflow-y-auto"
            >
              <div className="p-6 sm:p-12 text-center">
                <div className="bg-doctor-sidebar rounded-[32px] sm:rounded-[40px] p-6 sm:p-8 border border-doctor-border inline-block mb-6 sm:mb-8 shadow-inner relative group isolate">
                  <QRCodeCanvas 
                    value={selectedApt.appointmentKey || selectedApt.id}
                    size={200}
                    level="H"
                    includeMargin={false}
                    className="rounded-[24px] sm:rounded-[32px]"
                  />
                  <div className="absolute -bottom-2 -right-2 bg-emerald-500 text-white p-2 sm:p-3 rounded-full shadow-lg border-2 sm:border-4 border-white">
                    <QrCode className="w-4 h-4 sm:w-6 sm:h-6" />
                  </div>
                </div>

                <h3 className="text-2xl font-bold text-doctor-text mb-2">Check-in Pass</h3>
                <p className="text-doctor-muted text-sm px-10 mb-10 leading-relaxed">
                  Present this QR code at <span className="text-doctor-sky font-bold">mHealth Reception</span> for instant check-in.
                </p>

                <div className="grid grid-cols-2 gap-4 mb-10 text-left">
                  <div className="p-4 bg-doctor-sidebar rounded-2xl border border-doctor-border">
                    <p className="text-[10px] font-bold text-doctor-muted uppercase tracking-widest mb-1">Clinic ID</p>
                    <p className="text-sm font-bold text-doctor-text truncate">{selectedApt.clinicId || 'Not set'}</p>
                  </div>
                  <div className="p-4 bg-doctor-sidebar rounded-2xl border border-doctor-border">
                    <p className="text-[10px] font-bold text-doctor-muted uppercase tracking-widest mb-1">Appointment ID</p>
                    <p className="text-[10px] font-bold text-doctor-text truncate">{selectedApt.appointmentId || selectedApt.id}</p>
                  </div>
                  <div className="p-4 bg-doctor-sidebar rounded-2xl border border-doctor-border">
                    <p className="text-[10px] font-bold text-doctor-muted uppercase tracking-widest mb-1">Appointment Key</p>
                    <p className="text-lg font-bold text-doctor-text font-mono">{selectedApt.appointmentKey || selectedApt.id.slice(-6).toUpperCase()}</p>
                  </div>
                  <div className="p-4 bg-doctor-sidebar rounded-2xl border border-doctor-border">
                    <p className="text-[10px] font-bold text-doctor-muted uppercase tracking-widest mb-1">Time</p>
                    <p className="text-lg font-bold text-doctor-text">{selectedApt.appointmentTime}</p>
                  </div>
                </div>

                <button 
                  onClick={() => setSelectedApt(null)}
                  className="w-full bg-doctor-sidebar border border-doctor-border py-4 rounded-2xl font-bold text-doctor-text hover:bg-doctor-border transition-all"
                >
                  Close Pass
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Cancellation Confirmation Modal */}
      <AnimatePresence>
        {aptToCancel && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-900/40 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white w-full max-w-md rounded-[32px] sm:rounded-[40px] p-8 sm:p-10 shadow-2xl relative"
            >
              <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-500 mb-6 mx-auto">
                <XCircle className="w-8 h-8" />
              </div>
              
              <h3 className="text-xl font-bold text-doctor-text text-center mb-2">Cancel Appointment?</h3>
              <p className="text-center text-doctor-muted text-sm mb-8 leading-relaxed">
                Are you sure you want to cancel your visit with <span className="text-doctor-text font-bold">Dr. {aptToCancel.doctorName}</span>? This action cannot be undone.
              </p>
              
              <div className="flex flex-col gap-3">
                <button
                  disabled={cancelling}
                  onClick={handleCancel}
                  className="w-full py-4 bg-rose-600 text-white rounded-2xl font-bold hover:bg-rose-700 transition-all shadow-lg shadow-rose-100 flex items-center justify-center gap-2"
                >
                  {cancelling ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Confirm Cancellation"
                  )}
                </button>
                <button
                  disabled={cancelling}
                  onClick={() => setAptToCancel(null)}
                  className="w-full py-4 bg-doctor-sidebar text-doctor-text rounded-2xl font-bold hover:bg-doctor-border transition-all border border-doctor-border"
                >
                  Keep Appointment
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
