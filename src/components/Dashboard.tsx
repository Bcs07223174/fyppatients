import React, { useState, useEffect } from 'react';
import { collection, getDocs, addDoc, query, limit, getDoc, doc, where, orderBy } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { 
  Heart, 
  Droplets, 
  Moon, 
  Activity,
  PlusCircle,
  Loader2,
  Calendar,
  AlertCircle,
  Sparkles,
  Zap,
  Info,
  Stethoscope,
  Smile,
  Eye,
  Bone,
  Brain,
  ChevronRight,
  Star
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { getHealthInsights, HealthInsight } from '../services/geminiService';

const SPECIALTIES = [
  { id: 'Cardiologist', name: 'Cardiology', icon: Heart, color: 'text-rose-500', bg: 'bg-rose-50' },
  { id: 'Dermatologist', name: 'Dermatology', icon: Sparkles, color: 'text-doctor-sky', bg: 'bg-doctor-sky-light' },
  { id: 'Pediatrician', name: 'Pediatrics', icon: Smile, color: 'text-amber-500', bg: 'bg-amber-50' },
  { id: 'Neurologist', name: 'Neurology', icon: Brain, color: 'text-purple-500', bg: 'bg-purple-50' },
  { id: 'Orthopedic', name: 'Orthopedics', icon: Bone, color: 'text-blue-500', bg: 'bg-blue-50' },
  { id: 'General Physician', name: 'General', icon: Stethoscope, color: 'text-emerald-500', bg: 'bg-emerald-50' },
];

const SAMPLE_DOCTORS = [
  { id: '1', name: "Dr. Sarah Thompson", specialization: "Cardiologist", doctor_fee: 2500, experience: "12 years", education: "MD, Cardiology", clinicName: "Heart Heritage", clinicId: "CLINIC-HEART", location: "Downtown", availableSlots: ["09:00 AM", "11:00 AM", "02:00 PM"], rating: 4.9, isActive: true, photoUrl: "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&q=80&w=200" },
  { id: '2', name: "Dr. James Wilson", specialization: "Dermatologist", doctor_fee: 1800, experience: "8 years", education: "MD, Dermatology", clinicName: "Skin & Care", clinicId: "CLINIC-SKIN", location: "Uptown", availableSlots: ["10:00 AM", "12:00 PM", "04:00 PM"], rating: 4.7, isActive: true, photoUrl: "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=200" },
  { id: '3', name: "Dr. Maria Garcia", specialization: "Pediatrician", doctor_fee: 1500, experience: "10 years", education: "MD, Pediatrics", clinicName: "Kids First", clinicId: "CLINIC-KIDS", location: "Suburbia", availableSlots: ["08:30 AM", "01:30 PM", "05:30 PM"], rating: 4.8, isActive: true, photoUrl: "https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&q=80&w=200" },
];

function MetricCard({ 
  label, 
  value, 
  unit, 
  trend, 
  status,
  color,
  bgColor
}: { 
  label: string, 
  value: string, 
  unit: string, 
  trend: string, 
  status: string,
  color: string,
  bgColor: string
}) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white p-6 rounded-[32px] border border-doctor-border shadow-sm flex flex-col min-h-[180px]"
    >
      <div className="flex justify-between items-start mb-6">
        <span className={cn("px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider", color, bgColor)}>
          {label}
        </span>
        <span className="text-[10px] text-doctor-muted font-medium uppercase tracking-tighter">{status}</span>
      </div>
      <div className="flex items-baseline gap-1 mb-1">
        <span className="text-3xl font-bold text-doctor-text">{value}</span>
        <span className="text-lg font-medium text-doctor-muted ml-1">{unit}</span>
      </div>
      <p className="text-xs text-doctor-muted font-medium mt-auto">{trend}</p>
    </motion.div>
  );
}

interface DashboardProps {
  onSpecialtySelect?: (specialty: string) => void;
  onDoctorSelect?: (doc: any) => void;
  user: any;
}

export default function Dashboard({ onSpecialtySelect, onDoctorSelect, user }: DashboardProps) {
  const [seeding, setSeeding] = useState(false);
  const [hasDoctors, setHasDoctors] = useState(true);
  const [userData, setUserData] = useState<any>(null);
  const [upcomingAppointments, setUpcomingAppointments] = useState<any[]>([]);
  const [recordCount, setRecordCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [insights, setInsights] = useState<HealthInsight[]>([]);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      if (!auth.currentUser) return;
      
      const cachedUser = localStorage.getItem(`profile_${auth.currentUser.uid}`);
      if (cachedUser) setUserData(JSON.parse(cachedUser));

      setLoading(true);
      try {
        const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (userDoc.exists()) {
          const uData = userDoc.data();
          setUserData(uData);
          localStorage.setItem(`profile_${auth.currentUser.uid}`, JSON.stringify(uData));
        }

        const qDoc = query(collection(db, 'doctors'), limit(1));
        const snapDoc = await getDocs(qDoc);
        setHasDoctors(!snapDoc.empty);

        // Fetch from "appointments"
        const qApt = query(
          collection(db, 'appointments'),
          where('patientId', '==', auth.currentUser.uid)
        );
        const snapApt = await getDocs(qApt);
        
        const combined = snapApt.docs.map(d => ({ id: d.id, ...d.data() }))
         .filter((a: any) => a.status === 'pending' || a.status === 'confirmed')
         .sort((a: any, b: any) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime())
         .slice(0, 2);

        setUpcomingAppointments(combined);

        const qRecs = query(
          collection(db, 'medicalRecords'),
          where('patientId', '==', auth.currentUser.uid)
        );
        const snapRecs = await getDocs(qRecs);
        setRecordCount(snapRecs.size);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const seedDoctors = async () => {
    setSeeding(true);
    try {
      for (const d of SAMPLE_DOCTORS) {
        await addDoc(collection(db, 'doctors'), d);
      }
      setHasDoctors(true);
      console.log("Medical registry initialized with demo data.");
    } catch (e: any) {
      console.error("Initialization failed: " + e.message);
    } finally {
      setSeeding(false);
    }
  };

  const generateInsights = async () => {
    setAnalyzing(true);
    try {
      const result = await getHealthInsights({
        appointments: upcomingAppointments.length,
        records: recordCount,
        heartRate: 64,
        hydration: 1.4
      });
      setInsights(result);
    } catch (e) {
      console.error(e);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-10 pb-12">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-doctor-text mb-1">
            {user ? `Hi, ${userData?.fullName?.split(' ')[0] || 'User'}` : 'Welcome to mHealth'}
          </h1>
          <p className="text-doctor-muted text-xs sm:text-sm font-medium">Monitoring your metrics in real-time. Everything looks normal.</p>
        </div>
        {!hasDoctors && (
          <button 
            onClick={seedDoctors}
            disabled={seeding}
            className="flex items-center gap-2 px-6 py-2.5 bg-doctor-sky text-white rounded-xl text-xs font-bold hover:bg-doctor-sky-dark transition-all disabled:opacity-50"
          >
            {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <PlusCircle className="w-4 h-4" />}
            Initialize Registry
          </button>
        )}
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
        <MetricCard 
          label="Active Care" 
          value={upcomingAppointments.length.toString()} 
          unit="Appts" 
          trend="Upcoming consultations" 
          status="Tracked"
          color="text-doctor-sky" 
          bgColor="bg-doctor-sky-light"
        />
        <MetricCard 
          label="Health Records" 
          value={recordCount.toString()} 
          unit="Files" 
          trend="Secure clinical history" 
          status="Vaulted"
          color="text-emerald-600" 
          bgColor="bg-emerald-50"
        />
        <MetricCard 
          label="Heart Rate" 
          value="64" 
          unit="bpm" 
          trend="Steady resting pulse" 
          status="Strong"
          color="text-doctor-sky" 
          bgColor="bg-doctor-sky-light"
        />
        <MetricCard 
          label="Hydration" 
          value="1.4" 
          unit="L" 
          trend="60% of target" 
          status="Maintaining"
          color="text-doctor-sky" 
          bgColor="bg-doctor-sky-light"
        />
      </div>

      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-doctor-text">Quick Find Specialist</h3>
          <button 
            onClick={() => onSpecialtySelect?.('All')}
            className="text-xs font-bold text-doctor-sky hover:underline uppercase tracking-tight flex items-center gap-1"
          >
            View All <ChevronRight className="w-3 h-3" />
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {SPECIALTIES.map((spec) => (
            <motion.button
              key={spec.id}
              whileHover={{ y: -4 }}
              onClick={() => onSpecialtySelect?.(spec.id)}
              className="flex flex-col items-center bg-white p-6 rounded-[32px] border border-doctor-border shadow-sm hover:border-doctor-sky/30 transition-all text-center"
            >
              <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-4", spec.bg, spec.color)}>
                <spec.icon className="w-6 h-6" />
              </div>
              <span className="text-xs font-bold text-doctor-text">{spec.name}</span>
            </motion.button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 bg-white rounded-[40px] p-10 border border-doctor-border shadow-sm flex flex-col justify-center min-h-[400px] relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-doctor-sky/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl group-hover:bg-doctor-sky/10 transition-colors" />
          
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-8">
              <div className="bg-doctor-sky-light text-doctor-sky px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest w-fit flex items-center gap-2">
                <Sparkles className="w-3 h-3" />
                Gemini Health Bio-Intelligence
              </div>
              {insights.length > 0 && (
                <button 
                  onClick={generateInsights}
                  className="text-[10px] font-bold text-doctor-sky hover:underline uppercase tracking-tight flex items-center gap-1"
                >
                  <Zap className="w-3 h-3" />
                  Refresh Analysis
                </button>
              )}
            </div>

            <AnimatePresence mode="wait">
              {analyzing ? (
                <motion.div 
                  key="analyzing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center py-12"
                >
                  <div className="relative w-24 h-24 mb-6">
                    <div className="absolute inset-0 border-4 border-doctor-sky/10 rounded-full" />
                    <div className="absolute inset-0 border-4 border-t-doctor-sky rounded-full animate-spin" />
                    <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 text-doctor-sky animate-pulse" />
                  </div>
                  <h4 className="text-xl font-bold text-doctor-text animate-pulse">Analyzing Clinical Patterns...</h4>
                  <p className="text-xs text-doctor-muted mt-2 uppercase tracking-widest font-bold">Querying Gemini Neural Engines</p>
                </motion.div>
              ) : insights.length > 0 ? (
                <motion.div 
                  key="insights"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-6"
                >
                  <h3 className="text-3xl font-bold text-doctor-text">mHealth Insight Engine</h3>
                  <div className="grid grid-cols-1 gap-4">
                    {insights.map((insight, idx) => (
                      <div key={idx} className={cn(
                        "p-5 rounded-2xl border flex gap-4 transition-all hover:translate-x-1",
                        insight.type === 'warning' ? "bg-amber-50 border-amber-100 shadow-sm shadow-amber-100/50" :
                        insight.type === 'success' ? "bg-emerald-50 border-emerald-100 shadow-sm shadow-emerald-100/50" :
                        "bg-doctor-sidebar border-doctor-border shadow-sm"
                      )}>
                        <div className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border",
                          insight.type === 'warning' ? "bg-white text-amber-500 border-amber-200 shadow-sm" :
                          insight.type === 'success' ? "bg-white text-emerald-500 border-emerald-200 shadow-sm" :
                          "bg-white text-doctor-sky border-doctor-border shadow-sm"
                        )}>
                          {insight.type === 'warning' ? <AlertCircle className="w-5 h-5" /> : 
                           insight.type === 'success' ? <Activity className="w-5 h-5" /> : 
                           <Info className="w-5 h-5" />}
                        </div>
                        <div>
                          <h5 className="font-bold text-sm text-doctor-text mb-0.5">{insight.title}</h5>
                          <p className="text-xs text-doctor-muted leading-relaxed font-medium">
                            {insight.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <motion.div 
                  key="cta"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="py-10"
                >
                  <h3 className="text-3xl font-bold text-doctor-text mb-6">Patient Genome Insight</h3>
                  <p className="text-doctor-muted leading-relaxed mb-10 max-w-lg text-lg">
                    Connect your clinical data with our Google Gemini-powered engine to receive advanced health summaries and preventative care strategies.
                  </p>
                  <div className="flex gap-4">
                    <button 
                      onClick={generateInsights}
                      className="px-8 py-3 bg-doctor-sky text-white rounded-2xl text-sm font-bold hover:bg-doctor-sky-dark transition-all shadow-lg shadow-sky-100 flex items-center gap-2"
                    >
                      <Sparkles className="w-4 h-4" />
                      Generate Analysis
                    </button>
                    <button className="px-8 py-3 bg-white border border-doctor-border text-doctor-muted rounded-2xl text-sm font-bold hover:bg-doctor-sidebar transition-all uppercase tracking-widest text-[10px]">Registry Guide</button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-doctor-text">Recommended for You</h3>
            <button 
              onClick={() => onSpecialtySelect?.('All')}
              className="text-xs font-bold text-doctor-sky hover:underline uppercase tracking-tight flex items-center gap-1"
            >
              Find More <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {SAMPLE_DOCTORS.map((doc) => (
              <motion.div 
                key={doc.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                whileHover={{ y: -8 }}
                className="bg-white p-6 rounded-[32px] border border-doctor-border shadow-sm hover:shadow-xl transition-all cursor-pointer group"
                onClick={() => onDoctorSelect?.(doc)}
              >
                <div className="relative mb-6">
                  <img 
                    src={doc.photoUrl} 
                    alt={doc.name} 
                    className="w-full aspect-square object-cover rounded-2xl border-2 border-doctor-sky/10"
                  />
                  <div className="absolute top-2 right-2 bg-white/90 backdrop-blur-md px-2 py-1 rounded-lg flex items-center gap-1 shadow-sm">
                    <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                    <span className="text-[10px] font-bold text-doctor-text">{doc.rating}</span>
                  </div>
                </div>
                <h4 className="font-bold text-doctor-text text-sm mb-1 line-clamp-1 group-hover:text-doctor-sky transition-colors">{doc.name}</h4>
                <p className="text-[10px] font-bold text-doctor-sky uppercase tracking-widest mb-4">{doc.specialization}</p>
                <div className="flex items-center justify-between mt-auto">
                  <p className="text-[10px] font-bold text-doctor-muted font-mono">PKR {doc.doctor_fee}</p>
                  <div className="w-6 h-6 rounded-full bg-doctor-sky-light flex items-center justify-center text-doctor-sky group-hover:bg-doctor-sky group-hover:text-white transition-colors">
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 bg-doctor-sidebar rounded-[40px] p-10 border border-doctor-border flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-bold text-doctor-text">Clinical Feed</h3>
            <Calendar className="w-5 h-5 text-doctor-muted" />
          </div>
          <div className="space-y-6 flex-1">
            {upcomingAppointments.length > 0 ? (
              upcomingAppointments.map((apt) => (
                <div key={apt.id} className="flex items-center gap-5 group">
                  <div className="w-12 h-12 rounded-2xl bg-white border border-doctor-border flex items-center justify-center font-bold text-doctor-sky text-base group-hover:bg-doctor-sky group-hover:text-white transition-all shadow-sm">
                    {apt.appointmentDate.split('-')[2]}
                  </div>
                  <div>
                    <p className="font-bold text-doctor-text">Dr. {apt.doctorName.split(' ').pop()}</p>
                    <p className="text-[10px] text-doctor-muted font-bold uppercase tracking-widest">
                      {apt.specialization || apt.specialty} • {apt.appointmentTime}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-6">
                <p className="text-xs text-doctor-muted italic">No upcoming appointments.</p>
              </div>
            )}
          </div>
          <p className="mt-8 p-4 bg-white border border-doctor-border rounded-2xl text-[10px] text-doctor-muted font-medium italic">
            Check your clinical history for more details.
          </p>
        </div>
      </div>
    </div>
  );
}
