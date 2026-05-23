import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, addDoc, serverTimestamp, deleteDoc, doc, orderBy, limit } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { 
  Plus, 
  FileText, 
  Search, 
  Filter, 
  MoreVertical, 
  Trash2, 
  Image as ImageIcon, 
  Loader2, 
  ShieldAlert, 
  Pill, 
  Microscope,
  Upload,
  AlertCircle,
  Stethoscope
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface CustomField {
  label: string;
  value: string;
}

interface Record {
  id: string;
  type: 'Prescription' | 'Laboratory' | 'Scan' | 'Allergy' | 'Vaccination' | 'Other';
  title: string;
  description: string;
  imageUrl?: string;
  medications?: string[];
  allergies?: string[];
  doctorName?: string;
  customFields?: CustomField[];
  date: any;
  createdAt: any;
}

export default function MedicalRecords() {
  const [records, setRecords] = useState<Record[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [adding, setAdding] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('All');

  // Form State
  const [newRecord, setNewRecord] = useState({
    type: 'Prescription',
    title: '',
    description: '',
    doctorName: '',
    medications: '',
    allergies: '',
  });
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [customLabel, setCustomLabel] = useState('');
  const [customValue, setCustomValue] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    // Load from Local Storage first for speed
    const cached = localStorage.getItem(`records_${auth.currentUser?.uid}`);
    if (cached) {
      setRecords(JSON.parse(cached));
      setLoading(false);
    }

    const fetchRecords = async () => {
      if (!auth.currentUser) return;
      try {
        const q = query(
          collection(db, 'medicalRecords'),
          where('patientId', '==', auth.currentUser.uid),
          limit(100)
        );
        const snapshot = await getDocs(q);
        const fetchedRecords = snapshot.docs.map(doc => ({ 
          id: doc.id, 
          ...doc.data() 
        })) as Record[];
        
        // Client-side sort to avoid missing index error
        fetchedRecords.sort((a, b) => {
          const timeA = a.createdAt?.seconds || (a.createdAt instanceof Date ? a.createdAt.getTime() / 1000 : 0);
          const timeB = b.createdAt?.seconds || (b.createdAt instanceof Date ? b.createdAt.getTime() / 1000 : 0);
          return timeB - timeA;
        });

        setRecords(fetchedRecords);
        localStorage.setItem(`records_${auth.currentUser?.uid}`, JSON.stringify(fetchedRecords));
      } catch (err) {
        console.error("Error fetching records:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchRecords();
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;

    setAdding(true);
    try {
      const recordData = {
        patientId: auth.currentUser.uid,
        type: newRecord.type,
        title: newRecord.title,
        description: newRecord.description,
        doctorName: newRecord.doctorName,
        medications: newRecord.medications.split(',').map(m => m.trim()).filter(m => m),
        allergies: newRecord.allergies.split(',').map(a => a.trim()).filter(a => a),
        customFields: customFields,
        imageUrl: previewUrl || null,
        createdAt: serverTimestamp(),
        date: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, 'medicalRecords'), recordData);
      const fullRecord = { id: docRef.id, ...recordData };
      
      const updated = [fullRecord, ...records] as any;
      setRecords(updated);
      localStorage.setItem(`records_${auth.currentUser.uid}`, JSON.stringify(updated));
      
      setShowAddModal(false);
      setNewRecord({
        type: 'Prescription',
        title: '',
        description: '',
        doctorName: '',
        medications: '',
        allergies: '',
      });
      setCustomFields([]);
      setCustomLabel('');
      setCustomValue('');
      setPreviewUrl(null);
      setSelectedFile(null);
    } catch (err) {
      console.error("Error adding record:", err);
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this record?')) return;
    try {
      await deleteDoc(doc(db, 'medicalRecords', id));
      const updated = records.filter(r => r.id !== id);
      setRecords(updated);
      localStorage.setItem(`records_${auth.currentUser?.uid}`, JSON.stringify(updated));
    } catch (err) {
      console.error("Error deleting record:", err);
    }
  };

  const filteredRecords = records.filter(r => {
    const matchesSearch = r.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         r.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = filterType === 'All' || r.type === filterType;
    return matchesSearch && matchesFilter;
  });

  const getRecordIcon = (type: string) => {
    switch (type) {
      case 'Prescription': return <Pill className="w-5 h-5" />;
      case 'Laboratory': return <Microscope className="w-5 h-5" />;
      case 'Scan': return <ImageIcon className="w-5 h-5" />;
      case 'Allergy': return <ShieldAlert className="w-5 h-5" />;
      default: return <FileText className="w-5 h-5" />;
    }
  };

  return (
    <div className="space-y-8 pb-20">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-doctor-text mb-2">Medical Records</h1>
          <p className="text-doctor-muted text-xs sm:text-sm">Securely store and manage your clinical history and documents.</p>
        </div>
        <button 
          onClick={() => setShowAddModal(true)}
          className="bg-doctor-sky text-white px-6 py-3 sm:py-4 rounded-2xl font-bold hover:bg-doctor-sky-dark transition-all shadow-lg shadow-sky-100 flex items-center justify-center gap-2 text-sm"
        >
          <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
          Add New Record
        </button>
      </header>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-doctor-muted" />
          <input 
            type="text"
            placeholder="Search records..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 sm:pl-12 pr-4 py-3 sm:py-4 bg-white border border-doctor-border rounded-xl sm:rounded-2xl focus:ring-2 focus:ring-doctor-sky transition-all outline-none text-doctor-text text-sm font-medium"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-4 md:pb-0 scrollbar-hide">
          {['All', 'Prescription', 'Scan', 'Laboratory', 'Allergy'].map((type) => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={cn(
                "px-4 sm:px-6 py-3 sm:py-4 rounded-xl sm:rounded-2xl font-bold text-xs sm:text-sm border transition-all whitespace-nowrap",
                filterType === type 
                  ? "bg-doctor-sky text-white border-doctor-sky" 
                  : "bg-white text-doctor-muted border-doctor-border hover:border-doctor-sky"
              )}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1,2,3,4].map(i => <div key={i} className="h-64 bg-white rounded-[40px] border border-doctor-border animate-pulse" />)}
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="text-center py-24 bg-white rounded-[48px] border border-dashed border-doctor-border">
          <div className="w-20 h-20 bg-doctor-sidebar rounded-[32px] flex items-center justify-center text-doctor-muted/30 mx-auto mb-6">
            <FileText className="w-10 h-10" />
          </div>
          <h3 className="text-xl font-bold text-doctor-text mb-2">No records found</h3>
          <p className="text-doctor-muted">Start by adding your first prescription or medical scan.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
          {filteredRecords.map((record) => (
            <motion.div
              layout
              key={record.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-[32px] sm:rounded-[40px] border border-doctor-border p-6 sm:p-8 shadow-sm hover:shadow-xl transition-all group relative overflow-hidden"
            >
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "w-14 h-14 rounded-2xl flex items-center justify-center border transition-colors",
                    record.type === 'Prescription' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                    record.type === 'Scan' ? "bg-purple-50 text-purple-600 border-purple-100" :
                    record.type === 'Laboratory' ? "bg-amber-50 text-amber-600 border-amber-100" :
                    "bg-sky-50 text-sky-600 border-sky-100"
                  )}>
                    {getRecordIcon(record.type)}
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-doctor-text line-clamp-1">{record.title}</h3>
                    <p className="text-doctor-muted text-xs font-medium">{record.type} • {new Date(record.date).toLocaleDateString()}</p>
                  </div>
                </div>
                <button 
                  onClick={() => handleDelete(record.id)}
                  className="p-3 text-doctor-muted hover:text-rose-500 transition-colors"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>

              <p className="text-doctor-text text-sm leading-relaxed mb-6 line-clamp-3">
                {record.description}
              </p>

              {record.imageUrl && (
                <div className="aspect-video w-full rounded-2xl overflow-hidden bg-doctor-sidebar border border-doctor-border mb-6">
                  <img src={record.imageUrl} alt={record.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
              )}

              <div className="space-y-4">
                {record.medications && record.medications.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-doctor-muted flex items-center gap-2">
                      <Pill className="w-3 h-3" /> Medications
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {record.medications.map((med, i) => (
                        <span key={i} className="px-3 py-1 bg-doctor-sidebar text-doctor-text text-[10px] font-bold rounded-lg border border-doctor-border">{med}</span>
                      ))}
                    </div>
                  </div>
                )}
                
                {record.allergies && record.allergies.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-rose-500 flex items-center gap-2">
                      <ShieldAlert className="w-3 h-3" /> Allergies Reported
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {record.allergies.map((alg, i) => (
                        <span key={i} className="px-3 py-1 bg-rose-50 text-rose-600 text-[10px] font-bold rounded-lg border border-rose-100">{alg}</span>
                      ))}
                    </div>
                  </div>
                )}

                {record.customFields && record.customFields.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-doctor-border/30">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-doctor-sky flex items-center gap-2">
                      <Plus className="w-3 h-3" /> Custom Attributes / Measurements
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {record.customFields.map((cf, i) => (
                        <div key={i} className="p-2.5 bg-doctor-sidebar border border-doctor-border/40 rounded-xl text-left">
                          <p className="text-[9px] font-bold text-doctor-muted uppercase tracking-wider">{cf.label}</p>
                          <p className="text-xs font-bold text-doctor-text mt-0.5">{cf.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-8 pt-6 border-t border-doctor-border/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-doctor-sky/10 rounded-full flex items-center justify-center text-doctor-sky">
                    <Stethoscope className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold text-doctor-muted uppercase tracking-widest">{record.doctorName || 'Self Reported'}</span>
                </div>
                <button className="text-doctor-sky font-bold text-xs hover:underline flex items-center gap-1">
                  View Full <Plus className="w-3 h-3" />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Add Record Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-doctor-text/20 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-2xl rounded-3xl sm:rounded-[48px] overflow-hidden shadow-2xl relative max-h-[90vh] overflow-y-auto"
            >
              <div className="p-6 sm:p-10">
                <header className="mb-6 sm:mb-8">
                  <h2 className="text-xl sm:text-2xl font-bold text-doctor-text">New Medical Record</h2>
                  <p className="text-doctor-muted text-xs sm:text-sm">Fill in the details to update your secure health profile.</p>
                </header>

                <form onSubmit={handleAddRecord} className="space-y-4 sm:space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-widest font-bold text-doctor-muted ml-1">Record Type</label>
                      <select 
                        required
                        value={newRecord.type}
                        onChange={(e) => setNewRecord({ ...newRecord, type: e.target.value })}
                        className="w-full px-5 py-4 bg-doctor-sidebar border border-doctor-border rounded-2xl outline-none focus:ring-2 focus:ring-doctor-sky font-medium"
                      >
                        <option>Prescription</option>
                        <option>Laboratory</option>
                        <option>Scan</option>
                        <option>Allergy</option>
                        <option>Vaccination</option>
                        <option>Other</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-widest font-bold text-doctor-muted ml-1">Title</label>
                      <input 
                        required
                        type="text"
                        placeholder="e.g. Chest X-Ray, Flu Prescription"
                        value={newRecord.title}
                        onChange={(e) => setNewRecord({ ...newRecord, title: e.target.value })}
                        className="w-full px-5 py-4 bg-doctor-sidebar border border-doctor-border rounded-2xl outline-none focus:ring-2 focus:ring-doctor-sky font-medium"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-widest font-bold text-doctor-muted ml-1">Doctor Name (Optional)</label>
                      <input 
                        type="text"
                        placeholder="Dr. Smith"
                        value={newRecord.doctorName}
                        onChange={(e) => setNewRecord({ ...newRecord, doctorName: e.target.value })}
                        className="w-full px-5 py-4 bg-doctor-sidebar border border-doctor-border rounded-2xl outline-none focus:ring-2 focus:ring-doctor-sky font-medium"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-widest font-bold text-doctor-muted ml-1">Medications (Comma separated)</label>
                      <input 
                        type="text"
                        placeholder="Panadol, Aspirin..."
                        value={newRecord.medications}
                        onChange={(e) => setNewRecord({ ...newRecord, medications: e.target.value })}
                        className="w-full px-5 py-4 bg-doctor-sidebar border border-doctor-border rounded-2xl outline-none focus:ring-2 focus:ring-doctor-sky font-medium"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-doctor-muted ml-1">Clinical Description</label>
                    <textarea 
                      rows={3}
                      placeholder="Add summary, dosage, or clinical remarks..."
                      value={newRecord.description}
                      onChange={(e) => setNewRecord({ ...newRecord, description: e.target.value })}
                      className="w-full px-5 py-4 bg-doctor-sidebar border border-doctor-border rounded-2xl outline-none focus:ring-2 focus:ring-doctor-sky font-medium resize-none"
                    />
                  </div>

                  {/* Custom Fields Section */}
                  <div className="space-y-4 pt-2 border-t border-doctor-border/40">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] uppercase tracking-widest font-bold text-doctor-muted ml-1">Custom Attributes / Measurements (Optional)</label>
                      <span className="text-[10px] text-doctor-sky font-bold">Add dynamic attributes</span>
                    </div>
                    
                    {customFields.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2">
                        {customFields.map((cf, index) => (
                          <div key={index} className="flex items-center justify-between p-3.5 bg-doctor-sidebar border border-doctor-border/60 rounded-xl">
                            <div className="text-left">
                              <p className="text-[10px] font-bold text-doctor-muted uppercase tracking-wider">{cf.label}</p>
                              <p className="text-sm font-bold text-doctor-text">{cf.value}</p>
                            </div>
                            <button 
                              type="button" 
                              onClick={() => setCustomFields(customFields.filter((_, i) => i !== index))}
                              className="p-1 px-2.5 text-rose-500 hover:bg-rose-50 rounded-lg text-xs font-bold transition-all"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-3 items-end bg-doctor-sidebar/50 p-4 rounded-2xl border border-dashed border-doctor-border">
                      <div className="flex-1 space-y-1.5 w-full">
                        <span className="text-[9px] uppercase tracking-wider font-bold text-doctor-muted block">Attribute Name</span>
                        <input 
                          type="text"
                          placeholder="e.g. Blood Pressure, Glucose"
                          value={customLabel}
                          onChange={(e) => setCustomLabel(e.target.value)}
                          className="w-full px-4 py-2 bg-white border border-doctor-border rounded-xl outline-none focus:ring-1 focus:ring-doctor-sky font-medium text-xs text-doctor-text"
                        />
                      </div>
                      <div className="flex-1 space-y-1.5 w-full">
                        <span className="text-[9px] uppercase tracking-wider font-bold text-doctor-muted block">Value</span>
                        <input 
                          type="text"
                          placeholder="e.g. 120/80, 95 mg/dL"
                          value={customValue}
                          onChange={(e) => setCustomValue(e.target.value)}
                          className="w-full px-4 py-2 bg-white border border-doctor-border rounded-xl outline-none focus:ring-1 focus:ring-doctor-sky font-medium text-xs text-doctor-text"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (customLabel.trim() && customValue.trim()) {
                            setCustomFields([...customFields, { label: customLabel.trim(), value: customValue.trim() }]);
                            setCustomLabel('');
                            setCustomValue('');
                          }
                        }}
                        className="px-4 py-2.5 bg-doctor-sky/15 text-doctor-sky rounded-xl font-bold text-xs hover:bg-doctor-sky hover:text-white transition-all w-full sm:w-auto self-stretch whitespace-nowrap"
                      >
                        + Add Attribute
                      </button>
                    </div>
                  </div>

                  {/* Image Upload Area */}
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-widest font-bold text-doctor-muted ml-1">Report / Scan Image</label>
                    <div className="relative group">
                      <input 
                        type="file"
                        accept="image/*"
                        onChange={handleFileSelect}
                        className="hidden"
                        id="record-file"
                      />
                      <label 
                        htmlFor="record-file"
                        className={cn(
                          "w-full h-32 border-2 border-dashed rounded-[32px] flex flex-col items-center justify-center cursor-pointer transition-all gap-2",
                          previewUrl ? "border-doctor-sky bg-doctor-sky/5" : "border-doctor-border bg-doctor-sidebar hover:border-doctor-sky/50"
                        )}
                      >
                        {previewUrl ? (
                          <div className="flex items-center gap-4 px-6 w-full h-full">
                            <img src={previewUrl} className="w-20 h-20 object-cover rounded-xl border border-doctor-sky/20" alt="Preview" />
                            <div className="text-left">
                              <p className="text-xs font-bold text-doctor-sky">Image Selected</p>
                              <p className="text-[10px] text-doctor-muted">Click to change image</p>
                            </div>
                          </div>
                        ) : (
                          <>
                            <Upload className="w-6 h-6 text-doctor-muted group-hover:text-doctor-sky transition-colors" />
                            <p className="text-xs font-bold text-doctor-muted">Click to upload report scan</p>
                          </>
                        )}
                      </label>
                    </div>
                  </div>

                  <div className="flex gap-4 pt-4">
                    <button 
                      type="button"
                      onClick={() => setShowAddModal(false)}
                      className="flex-1 py-4 rounded-2xl font-bold text-doctor-muted hover:bg-doctor-sidebar transition-all border border-doctor-border"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit"
                      disabled={adding}
                      className="flex-[2] bg-doctor-sky text-white py-4 rounded-2xl font-bold hover:bg-doctor-sky-dark transition-all shadow-lg shadow-sky-100 flex items-center justify-center gap-2"
                    >
                      {adding ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          <Plus className="w-5 h-5" />
                          Save Record
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
