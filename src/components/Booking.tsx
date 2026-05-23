import React, { useState, useEffect, useMemo } from 'react';
import { doc, addDoc, collection, serverTimestamp, getDocs, query, where, updateDoc } from 'firebase/firestore';
import { ref, set } from 'firebase/database';
import { auth, db, rtdb } from '../lib/firebase';
import { Doctor } from './DoctorList';
import { Calendar, Clock, ChevronLeft, AlertCircle, CheckCircle2, Loader2, CreditCard, Wallet, QrCode } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { loadStripe } from '@stripe/stripe-js';
import { QRCodeCanvas } from 'qrcode.react';
import {
  CardElement,
  Elements,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY || 'pk_test_51TRx1L8jGnCFR0PPr5nLGW6FadqrYB4rNA6oaLf6bQdpyEBynaFlm3bhE5pWndMYthv37XdvtxFEMaAZ79WOMBB7002QtHtxgK');

interface ScheduleDay {
  dayOfWeek: string;
  morningStart: string;
  morningEnd: string;
  eveningStart: string;
  eveningEnd: string;
  slotduration: string;
  isOffDay: boolean;
}

interface Schedule {
  doctorId: string;
  weeklySchedule: ScheduleDay[];
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface CheckoutFormProps {
  doctor: Doctor;
  bookingData: any;
  onSuccess: () => void;
  onError: (err: string) => void;
  onBookingComplete: (appId: string) => Promise<void>;
  setBookedApt: (apt: any) => void;
}

function CheckoutForm({ doctor, bookingData, onSuccess, onError, onBookingComplete, setBookedApt }: CheckoutFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setProcessing(true);
    try {
      // 1. Create Payment Intent on our server
      const response = await fetch('/api/create-payment-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          amount: doctor.doctor_fee,
          appointmentId: 'temp-' + Date.now() 
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with status ${response.status}`);
      }

      const { clientSecret, error: serverError } = await response.json();
      if (serverError) {
        throw new Error(serverError);
      }

      if (!clientSecret) {
        throw new Error('Did not receive a payment client secret from the server.');
      }

      // 2. Confirm Payment
      const result = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: elements.getElement(CardElement)!,
          billing_details: {
            name: auth.currentUser?.displayName || auth.currentUser?.email || 'Patient',
          },
        },
      });

      if (result.error) {
        onError(result.error.message || 'Payment failed');
      } else if (result.paymentIntent?.status === 'succeeded') {
        const path = 'appointments';
        try {
          // 3. Save Appointment to appointments (Confirmed)
          const appRef = await addDoc(collection(db, path), {
            ...bookingData,
            status: 'confirmed',
            appointmentId: 'PENDING_DOC_ID', // Placeholder
            paymentId: result.paymentIntent.id,
            paymentStatus: 'paid',
            paymentMethod: 'card',
            createdAt: serverTimestamp()
          });

          // Update with real doc ID
          await updateDoc(doc(db, path, appRef.id), {
            appointmentId: appRef.id
          });

          // 4. Sync to Realtime Database
          try {
            await set(ref(rtdb, `appointments/${appRef.id}`), {
              ...bookingData,
              status: 'confirmed',
              appointmentId: appRef.id,
              paymentId: result.paymentIntent.id,
              paymentStatus: 'paid',
              paymentMethod: 'card',
              createdAt: new Date().toISOString()
            });
          } catch (rtdbErr) {
            console.error("RTDB Sync Error:", rtdbErr);
          }

          const fullApt = { id: appRef.id, appointmentId: appRef.id, ...bookingData, status: 'confirmed', paymentMethod: 'card' };
          setBookedApt(fullApt);
          await onBookingComplete(appRef.id);
          onSuccess();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
    } catch (err: any) {
      onError(err.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-doctor-sidebar rounded-3xl border border-doctor-border overflow-hidden">
        <div className="p-4 border-b border-doctor-border flex items-center justify-between bg-white/50">
           <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
              <span className="text-[10px] font-bold text-doctor-muted uppercase tracking-widest">Secure Checkout</span>
           </div>
           <div className="flex gap-1.5">
              <div className="w-8 h-5 bg-white border border-doctor-border rounded flex items-center justify-center grayscale">
                 <div className="w-4 h-2 bg-doctor-sky/10 rounded-sm"></div>
              </div>
              <div className="w-8 h-5 bg-white border border-doctor-border rounded flex items-center justify-center grayscale">
                 <div className="w-4 h-2 bg-doctor-sky/10 rounded-sm"></div>
              </div>
           </div>
        </div>
        <div className="p-6">
          <label className="block text-[10px] font-bold uppercase tracking-widest text-doctor-muted mb-4 opacity-70">Credit or Debit Card</label>
          <div className="p-4 bg-white rounded-xl border border-doctor-border shadow-inner-sm focus-within:ring-2 focus-within:ring-doctor-sky/20 transition-all">
            <CardElement options={{
              style: {
                base: {
                  fontSize: '15px',
                  color: '#0f172a',
                  fontFamily: '"Inter", sans-serif',
                  '::placeholder': { color: '#94a3b8' },
                },
                invalid: {
                  color: '#ef4444',
                }
              },
            }} />
          </div>
          <p className="mt-4 text-[9px] text-doctor-muted text-center italic">
            Encrypted with 256-bit SSL security. Your card data is never stored on our servers.
          </p>
        </div>
      </div>
      
      <button
        type="submit"
        disabled={!stripe || processing}
        className="w-full bg-doctor-sky text-white py-4 rounded-2xl font-bold hover:bg-doctor-sky-dark transition-all disabled:opacity-50 flex items-center justify-center gap-3 shadow-xl shadow-sky-100 relative overflow-hidden group"
      >
        <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
        {processing ? <Loader2 className="w-5 h-5 animate-spin" /> : <CreditCard className="w-5 h-5 relative" />}
        <span className="relative">Pay PKR {doctor.doctor_fee} & Confirm</span>
      </button>
    </form>
  );
}

interface BookingProps {
  doctor: Doctor;
  onBack: () => void;
  onSuccess: () => void;
}

export default function Booking({ doctor, onBack, onSuccess }: BookingProps) {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'manual'>('card');
  const [processingManual, setProcessingManual] = useState(false);
  const [bookedApt, setBookedApt] = useState<any | null>(null);

  const [bookedSlots, setBookedSlots] = useState<string[]>([]);

  useEffect(() => {
    const fetchSchedule = async () => {
      try {
        console.log("Fetching schedule for doctor:", doctor.id);
        const q = query(collection(db, 'doctor_schedules'), where('doctorId', '==', doctor.id));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const data = snap.docs[0].data();
          console.log("Schedule found:", data);
          setSchedule(data as any);
        } else {
          // Fallback check for 'doctor_id' if 'doctorId' fails
          const q2 = query(collection(db, 'doctor_schedules'), where('doctor_id', '==', doctor.id));
          const snap2 = await getDocs(q2);
          if (!snap2.empty) {
            const data2 = snap2.docs[0].data();
            console.log("Schedule found (via doctor_id):", data2);
            setSchedule(data2 as any);
          } else {
            console.log("No specific schedule found for doctor:", doctor.id);
          }
        }
      } catch (err) {
        console.error("Error fetching schedule:", err);
      }
    };
    if (doctor.id) fetchSchedule();
  }, [doctor.id]);

  useEffect(() => {
    if (!selectedDate || !doctor.id) {
      setBookedSlots([]);
      return;
    }

    const fetchBookedSlots = async () => {
      try {
        const q = query(
          collection(db, 'appointments'),
          where('doctorId', '==', doctor.id),
          where('appointmentDate', '==', selectedDate),
          where('status', 'in', ['pending', 'confirmed'])
        );
        const snap = await getDocs(q);
        const slots = snap.docs.map(doc => doc.data().appointmentTime);
        setBookedSlots(slots);
      } catch (err) {
        console.error("Error fetching booked slots:", err);
      }
    };
    fetchBookedSlots();
  }, [selectedDate, doctor.id]);

  const slotsData = useMemo(() => {
    if (!selectedDate || !schedule) return { morning: [], evening: [] };
    
    const days = (schedule as any).days || [];
    
    // 1. Try to match by exact dateOfWeek string (YYYY-MM-DD)
    let dayData = days.find((d: any) => d.dateOfWeek === selectedDate);
    
    // 2. Fallback: Match by dayOfWeek if dateOfWeek doesn't match but we have a day name
    if (!dayData) {
      const dateObj = new Date(selectedDate);
      const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
      dayData = days.find((d: any) => d.dayOfWeek === dayName);
      console.log(`Matching by dayOfWeek: ${dayName}`, dayData);
    }

    if (!dayData || dayData.isOffDay) {
      console.log("No dayData found or it is an off-day", { selectedDate, dayData });
      return { morning: [], evening: [] };
    }

    return {
      morning: dayData.morningSlots || [],
      evening: dayData.eveningSlots || [],
      dayName: dayData.dayOfWeek
    };
  }, [selectedDate, schedule]);

  const [step, setStep] = useState<'info' | 'payment'>('info');

  const appointmentKey = useMemo(() => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }, []);

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStep('payment');
    setShowCheckout(true);
  };

  const bookingData = useMemo(() => ({
    patientId: auth.currentUser?.uid || 'anonymous',
    patientName: auth.currentUser?.email?.split('@')[0] || 'Patient',
    doctorId: doctor.id || 'unknown',
    doctorName: doctor.name || 'Unknown Doctor',
    clinicId: doctor.clinicId || 'unknown_clinic',
    specialty: doctor.specialization || doctor.specialty || 'General',
    fee: doctor.doctor_fee || 0,
    appointmentDate: selectedDate || '',
    appointmentTime: selectedSlot || '',
    symptoms: symptoms || '',
    appointmentKey: appointmentKey,
  }), [auth.currentUser, doctor, selectedDate, selectedSlot, symptoms, appointmentKey]);

  const handleManualBooking = async () => {
    setProcessingManual(true);
    const path = 'appointments';
    try {
      // Both pending and confirmed appointments are now saved in "appointments"
      const appRef = await addDoc(collection(db, path), {
        ...bookingData,
        status: 'pending',
        paymentMethod: 'manual',
        paymentStatus: 'unpaid',
        createdAt: serverTimestamp()
      });

      // Update with the doc ID as appointmentId for consistency
      await updateDoc(doc(db, path, appRef.id), {
        appointmentId: appRef.id
      });

      // Sync to Realtime Database
      try {
        await set(ref(rtdb, `appointments/${appRef.id}`), {
          ...bookingData,
          status: 'pending',
          paymentMethod: 'manual',
          paymentStatus: 'unpaid',
          appointmentId: appRef.id,
          createdAt: new Date().toISOString()
        });
      } catch (rtdbErr) {
        console.error("RTDB Sync Error:", rtdbErr);
      }

      const fullApt = { id: appRef.id, appointmentId: appRef.id, ...bookingData, status: 'pending', paymentMethod: 'manual' };
      setBookedApt(fullApt);
      await handleBookingComplete(appRef.id, 'manual');
      onSuccess();
    } catch (err: any) {
      if (err.message && err.message.includes('authInfo')) {
        setError("Booking failed. Please check your internet or permissions.");
      } else {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    } finally {
      setProcessingManual(false);
    }
  };

  const handleBookingComplete = async (appId: string, method: 'card' | 'manual' = 'card') => {
    // Send Notification
    try {
      await addDoc(collection(db, 'notifications'), {
        userId: auth.currentUser?.uid,
        title: method === 'card' ? 'Appointment Confirmed!' : 'Appointment Pending',
        message: method === 'card' 
          ? `Your appointment with ${doctor.name} on ${selectedDate} at ${selectedSlot} has been confirmed.`
          : `Your booking request for ${doctor.name} on ${selectedDate} at ${selectedSlot} is pending confirmation. Please pay at the clinic.`,
        type: 'appointment',
        appointmentId: appId,
        read: false,
        createdAt: serverTimestamp()
      });
    } catch (nErr) {
      console.error("Failed to send notification:", nErr);
    }
  };

  if (bookedApt) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }} 
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md mx-auto bg-white rounded-[48px] border border-doctor-border shadow-soft overflow-hidden"
      >
        <div className="p-10 text-center">
          <div className="bg-doctor-sidebar rounded-[40px] p-8 border border-doctor-border inline-block mb-8 shadow-inner relative group isolate">
            <QRCodeCanvas 
              value={bookedApt.appointmentKey || bookedApt.id}
              size={180}
              level="H"
              includeMargin={false}
              className="rounded-[32px]"
            />
            <div className="absolute -bottom-2 -right-2 bg-emerald-500 text-white p-3 rounded-full shadow-lg border-4 border-white">
              <QrCode className="w-5 h-5" />
            </div>
          </div>

          <h3 className="text-2xl font-bold text-doctor-text mb-2">Booking Success!</h3>
          <p className="text-doctor-muted text-sm mb-8">
            Your appointment has been {bookedApt.status}. Present this QR pass at the clinic reception for instant check-in.
          </p>

          <div className="grid grid-cols-2 gap-4 mb-8 text-left">
            <div className="p-4 bg-doctor-sidebar rounded-2xl border border-doctor-border">
              <p className="text-[10px] font-bold text-doctor-muted uppercase tracking-widest mb-1">Appointment Key</p>
              <p className="text-lg font-bold text-doctor-text font-mono">{bookedApt.appointmentKey || bookedApt.id.slice(-6).toUpperCase()}</p>
            </div>
            <div className="p-4 bg-doctor-sidebar rounded-2xl border border-doctor-border">
              <p className="text-[10px] font-bold text-doctor-muted uppercase tracking-widest mb-1">Time</p>
              <p className="text-lg font-bold text-doctor-text">{bookedApt.appointmentTime}</p>
            </div>
          </div>

          <div className="bg-doctor-sky-light p-5 rounded-2xl border border-doctor-sky/10 text-left mb-8">
            <p className="text-[10px] font-bold text-doctor-sky uppercase tracking-widest mb-2">Patient Details</p>
            <p className="text-sm font-bold text-doctor-text mb-1">{bookedApt.patientName}</p>
            <p className="text-xs text-doctor-muted">{new Date(bookedApt.appointmentDate).toDateString()}</p>
          </div>

          <button 
            onClick={onBack}
            className="w-full bg-doctor-sky text-white py-4 rounded-2xl font-bold hover:bg-doctor-sky-dark transition-all shadow-lg shadow-sky-100"
          >
            Done
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto pb-12">
      <div className="flex items-center justify-between mb-8">
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-doctor-muted hover:text-doctor-sky transition-colors group"
        >
          <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span className="text-sm font-bold uppercase tracking-widest">Back</span>
        </button>

        <div className="flex items-center gap-3">
          <div className={cn(
            "flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold transition-all",
            step === 'info' ? "bg-doctor-sky text-white shadow-lg shadow-sky-100" : "bg-emerald-500 text-white"
          )}>
            {step === 'info' ? 1 : <CheckCircle2 className="w-4 h-4" />}
          </div>
          <div className="w-8 h-px bg-doctor-border"></div>
          <div className={cn(
            "flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold transition-all",
            step === 'payment' ? "bg-doctor-sky text-white shadow-lg shadow-sky-100" : "bg-doctor-sidebar text-doctor-muted"
          )}>
            2
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl sm:rounded-[40px] border border-doctor-border shadow-soft overflow-hidden">
        <div className="p-6 sm:p-10 border-b border-doctor-border bg-doctor-sidebar/30">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6 text-center sm:text-left">
            {doctor.photoUrl ? (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-[24px] overflow-hidden border-2 border-doctor-sky/20 shadow-lg flex-shrink-0">
                <img 
                  src={doctor.photoUrl} 
                  alt={doctor.name} 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-doctor-sky rounded-2xl sm:rounded-[24px] flex items-center justify-center text-white shadow-lg shadow-sky-100 flex-shrink-0">
                 <span className="text-2xl sm:text-3xl font-bold">{doctor.name.charAt(doctor.name.startsWith('Dr.') ? 4 : 0)}</span>
              </div>
            )}
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-doctor-text mb-1">{doctor.name}</h2>
              <p className="text-doctor-sky font-bold text-[10px] sm:text-xs uppercase tracking-[0.2em] mb-3">{doctor.specialization || doctor.specialty}</p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 sm:gap-4">
                {doctor.education && <span className="text-[10px] sm:text-xs font-medium text-doctor-muted bg-white border border-doctor-border px-2 sm:px-3 py-0.5 sm:py-1 rounded-full">{doctor.education}</span>}
                <span className="text-[10px] sm:text-xs font-medium text-doctor-muted bg-white border border-doctor-border px-2 sm:px-3 py-0.5 sm:py-1 rounded-full">{doctor.clinicName}</span>
              </div>
            </div>
          </div>
          
          {(doctor.about || (doctor.qualifications && doctor.qualifications.length > 0) || schedule) && step === 'info' && (
            <div className="mt-6 sm:mt-8 space-y-4 sm:space-y-6 pt-6 border-t border-doctor-border">
              {doctor.about && (
                <div className="space-y-2">
                  <p className="text-[10px] font-bold text-doctor-sky uppercase tracking-widest">About Doctor</p>
                  <p className="text-xs sm:text-sm text-doctor-muted leading-relaxed">{doctor.about}</p>
                </div>
              )}
              {schedule && ((schedule as any).updatedAt || (schedule as any).createdAt) && (
                <div className="flex flex-col gap-2 pt-2">
                  {(schedule as any).updatedAt && (
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                      <p className="text-[9px] font-bold text-doctor-muted uppercase tracking-widest">
                        Schedule Last Updated: {new Date((schedule as any).updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                  )}
                  {(schedule as any).createdAt && (
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-doctor-sky/40"></div>
                      <p className="text-[9px] font-bold text-doctor-muted uppercase tracking-widest">
                        Created: {new Date((schedule as any).createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  )}
                  {(schedule as any).totalSlots && (
                    <p className="text-[9px] font-bold text-doctor-sky uppercase tracking-widest ml-3.5">
                      Total Capacity: {(schedule as any).totalSlots} slots/week
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-6 sm:p-10">
          {step === 'info' ? (
            <form onSubmit={handleContinue} className="space-y-6 sm:space-y-8">
              <div className="grid grid-cols-1 gap-6 sm:gap-8">
                <div className="space-y-2 sm:space-y-3">
                  <label className="flex items-center gap-2 text-[10px] sm:text-xs font-bold uppercase tracking-widest text-doctor-muted">
                    <Calendar className="w-3 h-3" />
                    Select Date
                  </label>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().split('T')[0]}
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full bg-doctor-sidebar border border-doctor-border rounded-xl py-2.5 sm:py-3 px-4 focus:ring-2 focus:ring-doctor-sky/20 transition-all outline-none text-sm"
                  />
                </div>

                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-[10px] sm:text-xs font-bold uppercase tracking-widest text-doctor-muted">
                    <Clock className="w-3 h-3" />
                    Available Slots
                  </label>
                  
                  {(!slotsData.morning.length && !slotsData.evening.length) ? (
                    <div className="py-10 text-center bg-doctor-sidebar rounded-3xl border border-doctor-border border-dashed">
                      <Clock className="w-8 h-8 text-doctor-muted/30 mx-auto mb-3" />
                      <p className="text-sm font-bold text-doctor-text mb-1">No slots available</p>
                      <p className="text-xs text-doctor-muted max-w-[200px] mx-auto">The doctor hasn't defined an active schedule for this day.</p>
                      <div className="mt-4 flex flex-col items-center gap-1">
                        <span className="text-[10px] font-bold text-doctor-sky uppercase tracking-widest bg-white border border-doctor-border px-3 py-1 rounded-full">
                          {selectedDate || 'Pick a date'}
                        </span>
                        {selectedDate && (
                          <span className="text-[9px] text-doctor-muted uppercase font-bold">
                            {new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long' })}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {slotsData.morning.length > 0 && (
                        <div className="space-y-3">
                          <p className="text-[10px] font-bold text-doctor-sky uppercase tracking-widest flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-doctor-sky"></span>
                            Morning Slots
                          </p>
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {slotsData.morning.map(slot => {
                              const isBooked = bookedSlots.includes(slot);
                              return (
                                <button
                                  key={slot}
                                  type="button"
                                  disabled={isBooked}
                                  onClick={() => setSelectedSlot(slot)}
                                  className={cn(
                                    "py-2.5 rounded-xl text-xs font-bold transition-all border relative",
                                    selectedSlot === slot 
                                      ? "bg-doctor-sky text-white border-doctor-sky shadow-md shadow-sky-100" 
                                      : isBooked
                                        ? "bg-doctor-sidebar text-doctor-muted border-doctor-border cursor-not-allowed opacity-60"
                                        : "bg-white text-doctor-text border-doctor-border hover:border-doctor-sky/50"
                                  )}
                                >
                                  {isBooked ? (
                                    <span className="flex flex-col items-center">
                                      <span className="line-through">{slot}</span>
                                      <span className="text-[8px] uppercase tracking-tighter">Booked</span>
                                    </span>
                                  ) : slot}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {slotsData.evening.length > 0 && (
                        <div className="space-y-3">
                          <p className="text-[10px] font-bold text-doctor-amber uppercase tracking-widest flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-doctor-amber"></span>
                            Evening Slots
                          </p>
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {slotsData.evening.map(slot => {
                              const isBooked = bookedSlots.includes(slot);
                              return (
                                <button
                                  key={slot}
                                  type="button"
                                  disabled={isBooked}
                                  onClick={() => setSelectedSlot(slot)}
                                  className={cn(
                                    "py-2.5 rounded-xl text-xs font-bold transition-all border relative",
                                    selectedSlot === slot 
                                      ? "bg-doctor-sky text-white border-doctor-sky shadow-md shadow-sky-100" 
                                      : isBooked
                                        ? "bg-doctor-sidebar text-doctor-muted border-doctor-border cursor-not-allowed opacity-60"
                                        : "bg-white text-doctor-text border-doctor-border hover:border-doctor-sky/50"
                                  )}
                                >
                                  {isBooked ? (
                                    <span className="flex flex-col items-center">
                                      <span className="line-through">{slot}</span>
                                      <span className="text-[8px] uppercase tracking-tighter">Booked</span>
                                    </span>
                                  ) : slot}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-bold uppercase tracking-widest text-doctor-muted">Describe Symptoms</label>
                <textarea
                  required
                  rows={4}
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  placeholder="Briefly explain what you are feeling..."
                  className="w-full bg-doctor-sidebar border border-doctor-border rounded-2xl py-4 px-4 focus:ring-2 focus:ring-doctor-sky/20 transition-all outline-none text-sm resize-none"
                />
              </div>

              <div className="bg-doctor-sky-light p-4 sm:p-6 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-center sm:text-left">
                  <p className="text-[10px] text-doctor-sky font-bold uppercase tracking-widest mb-1">Consultation Fee</p>
                  <p className="text-xl sm:text-2xl font-bold text-doctor-text">PKR {doctor.doctor_fee}</p>
                </div>
                <div className="flex flex-col items-end">
                   <p className="text-[9px] font-bold text-doctor-muted uppercase mb-1">Pay via Credit Card</p>
                   <div className="flex gap-2">
                      <div className="w-8 h-5 bg-white border border-doctor-border rounded flex items-center justify-center grayscale">
                         <div className="w-4 h-2.5 bg-doctor-sky/20 rounded-sm"></div>
                      </div>
                      <div className="w-8 h-5 bg-white border border-doctor-border rounded flex items-center justify-center grayscale">
                         <div className="w-4 h-2.5 bg-doctor-sky/20 rounded-sm"></div>
                      </div>
                   </div>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 p-4 bg-red-50 text-red-600 rounded-xl text-sm font-medium">
                  <AlertCircle className="w-4 h-4" />
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-doctor-sky text-white py-3.5 sm:py-4 rounded-xl sm:rounded-2xl font-bold hover:bg-doctor-sky-dark transition-all shadow-lg shadow-sky-100 flex items-center justify-center gap-3 text-sm sm:text-base"
              >
                Continue to Payment
              </button>
            </form>
          ) : (
            <div className="space-y-8">
              <div className="flex items-center justify-between p-6 bg-white rounded-3xl border border-doctor-border shadow-sm">
                <div>
                  <h3 className="text-sm font-bold text-doctor-text">Booking Summary</h3>
                  <p className="text-xs text-doctor-muted">{selectedDate} at {selectedSlot}</p>
                </div>
                <button 
                  onClick={() => setStep('info')}
                  className="text-xs font-bold text-doctor-sky hover:underline"
                >
                  Edit Details
                </button>
              </div>

              <div className="space-y-4">
                <p className="text-[10px] font-bold text-doctor-muted uppercase tracking-widest px-1">Choose Payment Method</p>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => setPaymentMethod('card')}
                    className={cn(
                      "p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 group",
                      paymentMethod === 'card' 
                        ? "border-doctor-sky bg-doctor-sky-light/30" 
                        : "border-doctor-border hover:border-doctor-sky/30 bg-white"
                    )}
                  >
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
                      paymentMethod === 'card' ? "bg-doctor-sky text-white" : "bg-doctor-sidebar text-doctor-muted group-hover:text-doctor-sky"
                    )}>
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <span className={cn("text-xs font-bold", paymentMethod === 'card' ? "text-doctor-sky" : "text-doctor-muted")}>Credit Card</span>
                  </button>

                  <button
                    onClick={() => setPaymentMethod('manual')}
                    className={cn(
                      "p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 group",
                      paymentMethod === 'manual' 
                        ? "border-doctor-sky bg-doctor-sky-light/30" 
                        : "border-doctor-border hover:border-doctor-sky/30 bg-white"
                    )}
                  >
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center transition-colors",
                      paymentMethod === 'manual' ? "bg-doctor-sky text-white" : "bg-doctor-sidebar text-doctor-muted group-hover:text-doctor-sky"
                    )}>
                      <Wallet className="w-5 h-5" />
                    </div>
                    <span className={cn("text-xs font-bold", paymentMethod === 'manual' ? "text-doctor-sky" : "text-doctor-muted")}>Pay at Clinic</span>
                  </button>
                </div>
              </div>

              {paymentMethod === 'card' ? (
                <div className="p-1 px-1">
                  <Elements stripe={stripePromise}>
                    <CheckoutForm 
                      doctor={doctor} 
                      bookingData={bookingData}
                      onSuccess={onSuccess}
                      onError={(err) => setError(err)}
                      onBookingComplete={(appId) => handleBookingComplete(appId, 'card')}
                      setBookedApt={setBookedApt}
                    />
                  </Elements>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="p-6 bg-doctor-sidebar rounded-2xl border border-doctor-border border-dashed">
                    <p className="text-sm text-doctor-text font-medium text-center">
                      Your appointment will be marked as <span className="text-doctor-sky font-bold">Pending</span>. You can pay the fee of <span className="font-bold">PKR {doctor.doctor_fee}</span> directly at the reception on your visit.
                    </p>
                  </div>
                  <button
                    onClick={handleManualBooking}
                    disabled={processingManual}
                    className="w-full bg-doctor-sky text-white py-4 rounded-2xl font-bold hover:bg-doctor-sky-dark transition-all disabled:opacity-50 flex items-center justify-center gap-3 shadow-lg shadow-sky-100"
                  >
                    {processingManual ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                    Confirm Pending Appointment
                  </button>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 p-4 bg-red-50 text-red-600 rounded-xl text-sm font-medium">
                  <AlertCircle className="w-4 h-4" />
                  {error}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
