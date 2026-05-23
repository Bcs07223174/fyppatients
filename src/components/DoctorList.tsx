import React, { useState, useEffect } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Search, Filter, Star, Clock, MapPin, BadgeCheck, Stethoscope } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

export interface Doctor {
  id: string;
  name: string;
  specialization: string;
  doctor_fee: number;
  experience: string;
  education: string;
  clinicName: string;
  clinicId: string;
  location: string;
  availableSlots: string[];
  rating: number;
  isActive: boolean;
  about?: string;
  qualifications?: string[];
  photoUrl?: string;
}

const SPECIALTIES = [
  "All",
  "General Physician",
  "Cardiologist",
  "Dermatologist",
  "ENT Specialist",
  "Gastroenterologist",
  "Orthopedic",
  "Neurologist",
  "Gynecologist",
  "Pediatrician",
  "Psychiatrist",
  "Dentist"
];

interface DoctorListProps {
  onSelectDoctor: (doctor: Doctor) => void;
  initialSpecialty?: string | null;
}

export default function DoctorList({ onSelectDoctor, initialSpecialty }: DoctorListProps) {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState(initialSpecialty || 'All');
  const [expandedDoctorId, setExpandedDoctorId] = useState<string | null>(null);

  useEffect(() => {
    if (initialSpecialty) {
      setSelectedSpecialty(initialSpecialty);
    }
  }, [initialSpecialty]);

  useEffect(() => {
    // Load from Cache
    const cached = localStorage.getItem('doctors_registry');
    if (cached) {
      try {
        setDoctors(JSON.parse(cached));
        setLoading(false);
      } catch (e) {
        console.error("Cache corrupted:", e);
      }
    }

    const fetchDoctors = async () => {
      setLoading(true);
      try {
        console.log("Attempting to fetch doctors from collection 'doctors' in database:", db.app.options.projectId);
        // Fetching all doctors to be more resilient
        const q = collection(db, 'doctors');
        const snapshot = await getDocs(q);
        console.log("Fetch complete. Found documents:", snapshot.size);
        const list = snapshot.docs.map(doc => {
          const data = doc.data();
          console.log("Processing doctor document:", doc.id, data);
          return { 
            id: doc.id, 
            ...data,
            isActive: data.isActive !== undefined ? data.isActive : true,
            rating: data.rating || 4.5,
            specialization: data.specialization || data.specialty || 'General Physician',
            experience: data.experience || 'Experienced',
            clinicName: data.clinicName || 'Clinic',
            clinicId: data.clinicId || 'CLINIC-' + (data.clinicName?.replace(/\s+/g, '-').toUpperCase() || 'DEFAULT'),
            location: data.location || 'Consultation',
            doctor_fee: Number(data.doctor_fee || data.fee || 1000),
            about: data.about || '',
            qualifications: data.qualifications || [],
            photoUrl: data.photoUrl || ''
          } as Doctor;
        });
        
        const activeOnly = list.filter(d => d.isActive);
        console.log("Final active doctors list:", activeOnly.length);
        setDoctors(activeOnly);
        localStorage.setItem('doctors_registry', JSON.stringify(activeOnly));
      } catch (err) {
        console.error("Critical error fetching doctors:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDoctors();
  }, []);

  const filteredDoctors = doctors.filter(doc => {
    const nameMatch = doc.name.toLowerCase().includes(searchTerm.toLowerCase());
    const specialtyMatch = selectedSpecialty === 'All' || doc.specialization === selectedSpecialty;
    return nameMatch && specialtyMatch;
  });

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-doctor-text mb-2">Find a Specialist</h1>
          <p className="text-doctor-muted">Consult with certified medical professionals in your area.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-4 items-stretch">
          <div className="relative group w-full sm:w-64">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-doctor-muted group-focus-within:text-doctor-sky transition-colors" />
            <input
              type="text"
              placeholder="Search by name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-doctor-border rounded-xl py-2.5 pl-11 pr-4 text-sm focus:ring-2 focus:ring-doctor-sky/10 focus:border-doctor-sky outline-none transition-all"
            />
          </div>
          <div className="relative w-full sm:w-56">
            <Filter className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-doctor-muted" />
            <select
              value={selectedSpecialty}
              onChange={(e) => setSelectedSpecialty(e.target.value)}
              className="w-full bg-white border border-doctor-border rounded-xl py-2.5 pl-11 pr-10 text-sm focus:ring-2 focus:ring-doctor-sky/10 focus:border-doctor-sky outline-none transition-all appearance-none cursor-pointer"
            >
              {SPECIALTIES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {[1,2,3].map(i => (
            <div key={i} className="bg-white rounded-[24px] sm:rounded-[32px] border border-doctor-border p-4 sm:p-6 h-64 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          <AnimatePresence mode="popLayout">
            {filteredDoctors.map((doc) => (
              <motion.div
                layout
                key={doc.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={() => setExpandedDoctorId(expandedDoctorId === doc.id ? null : doc.id)}
                className={cn(
                  "bg-white rounded-[24px] sm:rounded-[32px] border border-doctor-border p-5 sm:p-6 shadow-sm hover:shadow-md transition-all flex flex-col group cursor-pointer",
                  expandedDoctorId === doc.id ? "ring-2 ring-doctor-sky md:col-span-2 lg:col-span-2" : ""
                )}
              >
                <div className="flex justify-between items-start mb-6">
                  {doc.photoUrl ? (
                    <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-doctor-sky/20 group-hover:border-doctor-sky transition-colors duration-300">
                      <img 
                        src={doc.photoUrl} 
                        alt={doc.name} 
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  ) : (
                    <div className="w-14 h-14 bg-doctor-sky-light rounded-2xl flex items-center justify-center text-doctor-sky group-hover:bg-doctor-sky group-hover:text-white transition-colors duration-300">
                      <Stethoscope className="w-7 h-7" />
                    </div>
                  )}
                  <div className="flex items-center gap-1 bg-amber-50 text-amber-600 px-3 py-1 rounded-full text-xs font-bold">
                    <Star className="w-3 h-3 fill-amber-600" />
                    {doc.rating.toFixed(1)}
                  </div>
                </div>

                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-lg text-doctor-text">{doc.name}</h3>
                    <BadgeCheck className="w-4 h-4 text-doctor-sky" />
                  </div>
                  <p className="text-doctor-sky font-bold text-xs uppercase tracking-widest mb-4">{doc.specialization}</p>
                  
                  <div className="space-y-3 mb-6">
                    <div className="flex items-center gap-2 text-doctor-muted text-sm">
                      <Clock className="w-4 h-4" />
                      <span>{doc.experience} Experience</span>
                    </div>
                    <div className="flex items-center gap-2 text-doctor-muted text-sm">
                      <MapPin className="w-4 h-4" />
                      <span>{doc.clinicName}, {doc.location}</span>
                    </div>
                  </div>

                  <AnimatePresence>
                    {expandedDoctorId === doc.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden mb-6 pt-6 border-t border-doctor-border/50 space-y-6"
                      >
                        {doc.about && (
                          <div className="space-y-2">
                            <p className="text-[10px] font-bold text-doctor-sky uppercase tracking-widest">About Doctor</p>
                            <p className="text-sm text-doctor-muted leading-relaxed">{doc.about}</p>
                          </div>
                        )}
                        {doc.qualifications && doc.qualifications.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-[10px] font-bold text-doctor-sky uppercase tracking-widest">Qualifications</p>
                            <div className="flex flex-wrap gap-2">
                              {doc.qualifications.map((q, i) => (
                                <span key={i} className="text-[10px] font-bold text-doctor-text bg-doctor-sidebar px-3 py-1.5 rounded-lg border border-doctor-border/50">
                                  {q}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="pt-6 border-t border-doctor-border/50 flex items-center justify-between mt-auto">
                  <div>
                    <p className="text-[10px] text-doctor-muted uppercase tracking-widest font-bold">Consultation Fee</p>
                    <p className="text-xl font-bold text-doctor-text">PKR {doc.doctor_fee}</p>
                  </div>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectDoctor(doc);
                    }}
                    className="bg-doctor-sky text-white px-6 py-2.5 rounded-xl text-xs font-bold hover:bg-doctor-sky-dark transition-all shadow-lg shadow-sky-100"
                  >
                    Book Now
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {!loading && filteredDoctors.length === 0 && (
        <div className="text-center py-20 bg-doctor-sidebar rounded-[32px] border border-dashed border-doctor-border">
          <p className="text-doctor-muted font-medium mb-4">No doctors found matching your criteria.</p>
          <button 
            onClick={() => { setSearchTerm(''); setSelectedSpecialty('All'); }}
            className="text-doctor-sky font-bold hover:underline"
          >
            Clear all filters
          </button>
        </div>
      )}
    </div>
  );
}
