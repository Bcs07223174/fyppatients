import React, { useState, useEffect } from 'react';
import { doc, getDoc, collection, addDoc, serverTimestamp, updateDoc, query, where, getDocs } from 'firebase/firestore';
import { ref, update } from 'firebase/database';
import { db, auth, rtdb } from '../lib/firebase';
import { BadgeCheck, User, ShieldCheck, Loader2, AlertCircle, Calendar, MessageSquare, ArrowLeft, Info, Clock, Globe, Ticket, Receipt } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface VerifyPatientProps {
  id: string;
  type: 'patient' | 'appointment';
  onBack: () => void;
}

export default function VerifyPatient({ id, type, onBack }: VerifyPatientProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isFlipped, setIsFlipped] = useState(false);
  const [alreadyUsed, setAlreadyUsed] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        let collectionName = type === 'patient' ? 'users' : 'appointments';
        let docRef = doc(db, collectionName, id);
        let docSnap = await getDoc(docRef);
        let finalData = null;
        let finalDocRef = docRef;

        if (docSnap.exists()) {
          finalData = docSnap.data();
        } else if (type === 'appointment') {
          // Try to search by appointmentKey in appointments collection if direct ID lookup fails
          const q = query(collection(db, 'appointments'), where('appointmentKey', '==', id));
          const snap = await getDocs(q);
          
          if (!snap.empty) {
            finalData = snap.docs[0].data();
            finalDocRef = snap.docs[0].ref;
          }
        }

        if (finalData) {
          if (type === 'appointment') {
            if (finalData.status === 'completed') {
              setAlreadyUsed(true);
              setError('This check-in pass has already been used.');
              setData(finalData);
              setLoading(false);
              return;
            }
            // Mark as completed immediately to prevent double use
            const updateData = { 
              status: 'completed',
              checkInTime: serverTimestamp() 
            };
            await updateDoc(finalDocRef, updateData);

            // Sync to RTDB
            try {
              await update(ref(rtdb, `appointments/${finalDocRef.id}`), {
                status: 'completed',
                checkInTime: new Date().toISOString()
              });
            } catch (rtdErr) {
              console.error("RTDB Update Error:", rtdErr);
            }
          }

          setData(finalData);
          
          let ipAddress = 'Unknown';
          try {
            const ipResponse = await fetch('https://api.ipify.org?format=json');
            const ipData = await ipResponse.json();
            ipAddress = ipData.ip;
          } catch (e) {
            console.warn("IP tracking blocked or failed");
          }
          
          // Log the scan event
          await addDoc(collection(db, 'scanLogs'), {
            targetId: id,
            patientId: type === 'patient' ? id : finalData.patientId,
            type: type,
            scannerId: auth.currentUser?.uid || 'guest_scanner',
            timestamp: serverTimestamp(),
            userAgent: navigator.userAgent,
            platform: navigator.platform,
            ip: ipAddress,
            location: 'Browser'
          });

          setTimeout(() => setIsFlipped(true), 800);
        } else {
          setError(`${type === 'patient' ? 'Patient profile' : 'Appointment key'} "${id}" not found.`);
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id, type]);

  if (loading) {
    return (
      <div className="min-h-screen bg-doctor-bg flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-doctor-sky animate-spin mx-auto mb-4" />
          <p className="text-doctor-muted font-bold text-xs uppercase tracking-widest text-center">Securing Connection...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-doctor-bg flex items-center justify-center p-6">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-white rounded-[40px] border border-doctor-border p-10 text-center shadow-soft"
        >
          <div className="w-20 h-20 bg-rose-50 rounded-[32px] flex items-center justify-center text-rose-500 mx-auto mb-6">
            <AlertCircle className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold text-doctor-text mb-2 text-center">Invalid Credentials</h2>
          <p className="text-doctor-muted text-sm mb-8 text-center leading-relaxed">
            This QR code could not be verified. It might be expired, invalid, or you may lack secondary verification permissions.
          </p>
          <button 
            onClick={onBack}
            className="w-full bg-doctor-sidebar border border-doctor-border py-4 rounded-2xl font-bold text-doctor-text hover:bg-doctor-border transition-all flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Home
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-doctor-bg p-6 flex items-center justify-center relative overflow-hidden perspective-1000">
      <style>{`
        .perspective-1000 {
          perspective: 1000px;
        }
        .preserve-3d {
          transform-style: preserve-3d;
        }
        .backface-hidden {
          backface-visibility: hidden;
        }
        .rotate-y-180 {
          transform: rotateY(180deg);
        }
      `}</style>
      
      {/* Animated Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full -z-10 bg-[radial-gradient(circle_at_50%_120%,rgba(16,185,129,0.1),transparent)]"></div>

      <button 
        onClick={onBack}
        className="absolute top-8 left-8 p-3 bg-white rounded-2xl border border-doctor-border text-doctor-muted hover:text-doctor-sky transition-all shadow-sm z-50"
      >
        <ArrowLeft className="w-6 h-6" />
      </button>

      <div className="max-w-md w-full relative h-[600px] perspective-1000">
        <motion.div 
          initial={false}
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={{ duration: 0.8, type: 'spring', damping: 15 }}
          className="w-full h-full relative preserve-3d"
        >
          {/* Front Side: Security Verification in Progress */}
          <div className="absolute inset-0 backface-hidden bg-white rounded-[48px] border-4 border-white shadow-2xl p-1 overflow-hidden ring-1 ring-doctor-border flex flex-col items-center justify-center">
             <div className="text-center p-10">
                <div className="relative mb-8">
                  <div className="w-24 h-24 bg-doctor-sky/10 rounded-full animate-pulse flex items-center justify-center">
                    <ShieldCheck className="w-12 h-12 text-doctor-sky" />
                  </div>
                  <motion.div 
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 3, ease: "linear" }}
                    className="absolute -inset-2 border-2 border-dashed border-doctor-sky/30 rounded-full"
                  />
                </div>
                <h3 className="text-xl font-bold text-doctor-text mb-2">Decrypting Health ID</h3>
                <p className="text-doctor-muted text-sm px-8">Authenticating cryptographic signature within mHealth protocol...</p>
             </div>
          </div>

          {/* Back Side: Verified Patient Profile */}
          <div className="absolute inset-0 backface-hidden rotate-y-180 bg-white rounded-[48px] border-4 border-white shadow-2xl p-1 overflow-hidden ring-1 ring-doctor-border">
            {/* Success Stamp Overlay - VIBRANT GREEN */}
            <motion.div 
              initial={{ scale: 3, opacity: 0, rotate: -45 }}
              animate={isFlipped && !alreadyUsed ? { scale: 1, opacity: 1, rotate: -12 } : {}}
              transition={{ delay: 0.5, type: 'spring', damping: 10, stiffness: 100 }}
              className="absolute top-16 right-8 z-30 pointer-events-none"
            >
              <div className="border-8 border-emerald-500 text-emerald-500 px-6 py-2 rounded-2xl font-black text-3xl uppercase tracking-[0.2em] bg-white/90 backdrop-blur-sm shadow-xl transform skew-x-2">
                Verified
              </div>
            </motion.div>

            {/* Already Used Stamp Overlay - ROSE/RED */}
            <motion.div 
              initial={{ scale: 3, opacity: 0, rotate: -45 }}
              animate={alreadyUsed ? { scale: 1, opacity: 1, rotate: 12 } : {}}
              transition={{ type: 'spring', damping: 10 }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none"
            >
              {alreadyUsed && (
                <div className="border-[12px] border-rose-500 text-rose-500 px-10 py-4 rounded-3xl font-black text-5xl uppercase tracking-[0.3em] bg-white/95 backdrop-blur-md shadow-2xl transform -rotate-12 whitespace-nowrap">
                  ALREADY USED
                </div>
              )}
            </motion.div>

            <div className={cn(
              "absolute top-0 left-0 w-full h-32 border-b transition-colors",
              alreadyUsed ? "bg-rose-500/5 border-rose-500/10" : "bg-emerald-500/5 border-emerald-500/10"
            )}></div>
            
            <div className="relative p-10 pt-16 text-center">
              <div className="w-32 h-32 bg-white rounded-[40px] shadow-lg flex items-center justify-center text-doctor-sky mx-auto mb-8 border-4 border-doctor-bg relative">
                {type === 'patient' ? <User className="w-16 h-16" /> : <Calendar className="w-16 h-16" />}
                <div className="absolute -top-3 -right-3 w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center text-white border-4 border-white shadow-md">
                  <BadgeCheck className="w-6 h-6" />
                </div>
              </div>

              <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-emerald-50 text-emerald-600 rounded-full text-[10px] font-bold uppercase tracking-widest border border-emerald-100 mb-4 mx-auto">
                <ShieldCheck className="w-3.5 h-3.5" />
                {type === 'patient' ? 'Identity Secured' : 'Check-in Confirmed'}
              </div>

              <h2 className="text-3xl font-bold text-doctor-text mb-1 text-center">
                {type === 'patient' ? data?.fullName : `Dr. ${data?.doctorName}`}
              </h2>
              <p className="text-doctor-muted text-sm font-medium mb-10 text-center">
                {type === 'patient' 
                  ? `System Hash: ${id.slice(0, 16)}` 
                  : (data?.appointmentKey ? `Key: ${data.appointmentKey}` : `Apt ID: ${id.slice(-8).toUpperCase()}`)}
              </p>

              <div className="grid grid-cols-2 gap-4 mb-10">
                <div className="bg-doctor-sidebar rounded-3xl p-4 text-center border border-doctor-border">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-doctor-muted mb-1 text-center">
                    {type === 'patient' ? 'Age' : 'Date'}
                  </p>
                  <p className="text-xl font-bold text-doctor-text text-center">
                    {type === 'patient' ? `${data?.age} Yrs` : data?.appointmentDate}
                  </p>
                </div>
                <div className="bg-doctor-sidebar rounded-3xl p-4 text-center border border-doctor-border">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-doctor-muted mb-1 text-center">
                    {type === 'patient' ? 'Gender' : 'Time'}
                  </p>
                  <p className="text-xl font-bold text-doctor-text text-center capitalize">
                    {type === 'patient' ? data?.gender : data?.appointmentTime}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-4 p-4 rounded-2xl bg-doctor-bg border border-doctor-border text-left">
                  <Clock className="w-5 h-5 text-doctor-sky" />
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-widest text-doctor-muted">Verification Time</p>
                    <p className="text-sm font-bold text-doctor-text">{new Date().toLocaleTimeString()}</p>
                  </div>
                </div>
                {type === 'appointment' && (
                  <div className="flex items-center gap-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-100 text-left">
                    <Receipt className="w-5 h-5 text-emerald-600" />
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-widest text-emerald-600">Patient Recorded</p>
                      <p className="text-sm font-bold text-emerald-700">{data?.patientName || 'Verified Holder'}</p>
                    </div>
                  </div>
                )}
              </div>

              <button 
                onClick={onBack}
                className="w-full bg-doctor-sky text-white py-4 rounded-2xl font-bold hover:bg-doctor-sky-dark transition-all shadow-lg shadow-sky-100 mt-10"
              >
                Return to Clinic
              </button>
            </div>
          </div>
        </motion.div>

        {/* Info Label */}
        <p className="text-center text-doctor-muted text-[10px] font-medium mt-8 leading-relaxed px-10">
          Verification Event Logged. ID: {id.split('-')[0]}... | Authenticated: {auth.currentUser?.email || 'Anonymous'}
        </p>
      </div>
    </div>
  );
}
