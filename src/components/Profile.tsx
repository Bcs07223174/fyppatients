import React, { useState, useEffect } from 'react';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { User, Phone, Mail, Calendar, Loader2, Save, BadgeCheck, Shield } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

export default function Profile() {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form states
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');

  useEffect(() => {
    const fetchProfile = async () => {
      if (!auth.currentUser) return;
      try {
        const docRef = doc(db, 'users', auth.currentUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setProfile(data);
          setFullName(data.fullName || '');
          setPhone(data.phone || '');
          setAge(data.age?.toString() || '');
          setGender(data.gender || 'male');
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const docRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(docRef, {
        fullName,
        phone,
        age: Number(age),
        gender
      });
      setSuccess('Profile updated successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-doctor-sky animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto pb-20">
      <header className="mb-10">
        <h1 className="text-3xl font-bold text-doctor-text mb-2">Patient Profile</h1>
        <p className="text-doctor-muted">Manage your personal information and health preferences.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-[40px] border border-doctor-border p-8 text-center shadow-sm">
            <div className="w-24 h-24 bg-doctor-sky-light rounded-[32px] flex items-center justify-center text-doctor-sky mx-auto mb-6 border border-sky-100 shadow-inner">
              <User className="w-12 h-12" />
            </div>
            <h3 className="text-xl font-bold text-doctor-text mb-1">{profile?.fullName}</h3>
            <p className="text-doctor-sky font-bold text-xs uppercase tracking-widest mb-4">Patient Profile</p>
          </div>

          <div className="bg-doctor-sidebar/30 rounded-[32px] border border-doctor-border p-6 space-y-4">
            <div className="flex items-center gap-3 text-sm text-doctor-muted">
              <Mail className="w-4 h-4" />
              <span>{profile?.email}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-doctor-muted">
              <Phone className="w-4 h-4" />
              <span>{profile?.phone || 'No phone set'}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-doctor-muted">
              <Calendar className="w-4 h-4" />
              <span>Joined {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString() : 'N/A'}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white rounded-[40px] border border-doctor-border p-10 shadow-sm">
            <h3 className="text-xl font-bold text-doctor-text mb-8 flex items-center gap-3">
              <Shield className="w-6 h-6 text-doctor-sky" />
              Personal Information
            </h3>
            
            <form onSubmit={handleUpdate} className="space-y-6">
              <div className="space-y-2">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-doctor-muted ml-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-doctor-sidebar border border-doctor-border rounded-xl py-3 px-4 focus:ring-2 focus:ring-doctor-sky/20 outline-none transition-all font-medium text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-doctor-muted ml-1">Age</label>
                  <input
                    type="number"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full bg-doctor-sidebar border border-doctor-border rounded-xl py-3 px-4 focus:ring-2 focus:ring-doctor-sky/20 outline-none transition-all font-medium text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-doctor-muted ml-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full bg-doctor-sidebar border border-doctor-border rounded-xl py-3 px-4 focus:ring-2 focus:ring-doctor-sky/20 outline-none transition-all font-medium text-sm appearance-none cursor-pointer"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-doctor-muted ml-1">Contact Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-doctor-sidebar border border-doctor-border rounded-xl py-3 px-4 focus:ring-2 focus:ring-doctor-sky/20 outline-none transition-all font-medium text-sm"
                />
              </div>

              {error && <p className="text-rose-500 text-xs font-medium bg-rose-50 p-4 rounded-xl">{error}</p>}
              {success && <p className="text-emerald-600 text-xs font-bold bg-emerald-50 p-4 rounded-xl flex items-center gap-2"><BadgeCheck className="w-4 h-4" /> {success}</p>}

              <button
                type="submit"
                disabled={saving}
                className="w-full bg-doctor-sky text-white py-4 rounded-2xl font-bold hover:bg-doctor-sky-dark transition-all shadow-lg shadow-sky-100 flex items-center justify-center gap-3 disabled:opacity-50 mt-4"
              >
                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                Save Changes
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
