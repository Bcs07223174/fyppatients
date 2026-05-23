import React, { useState } from 'react';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { cn } from '../lib/utils';
import { LogIn, UserPlus, LogOut, Loader2 } from 'lucide-react';

interface AuthProps {
  onAuthSuccess: () => void;
}

export default function Auth({ onAuthSuccess }: AuthProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('male');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await sendPasswordResetEmail(auth, email);
      setResetSent(true);
      setShowForgot(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          fullName,
          email,
          phone,
          age: Number(age),
          gender,
          role: 'patient',
          createdAt: new Date().toISOString()
        });
      }
      onAuthSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-doctor-bg p-6">
      <div className="w-full max-w-md bg-white rounded-[32px] border border-doctor-border p-10 shadow-xl shadow-sky-50">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-doctor-text mb-2">
            {showForgot ? 'Reset Password' : (isLogin ? 'Welcome Back' : 'Join mHealth')}
          </h1>
          <p className="text-doctor-muted">
            {showForgot 
              ? 'Enter your email to receive a reset link' 
              : (isLogin ? 'Sign in to access your health records' : 'Create an account to start your health journey')}
          </p>
        </div>

        {showForgot ? (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-doctor-muted mb-2">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-doctor-sidebar border border-doctor-border rounded-xl py-3 px-4 focus:ring-2 focus:ring-doctor-sky/20 transition-all outline-none"
              />
            </div>
            {error && <p className="text-red-500 text-xs font-medium bg-red-50 p-3 rounded-lg">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-doctor-sky text-white py-4 rounded-xl font-bold hover:bg-doctor-sky-dark transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Send Reset Link'}
            </button>
            <button 
              type="button"
              onClick={() => setShowForgot(false)}
              className="w-full text-doctor-muted text-xs font-bold hover:text-doctor-sky transition-colors"
            >
              Back to Login
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
            <>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-doctor-muted mb-1 ml-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-doctor-sidebar border border-doctor-border rounded-xl py-2.5 px-4 focus:ring-2 focus:ring-doctor-sky/20 transition-all outline-none text-sm font-medium"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-doctor-muted mb-1 ml-1">Age</label>
                  <input
                    type="number"
                    required
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full bg-doctor-sidebar border border-doctor-border rounded-xl py-2.5 px-4 focus:ring-2 focus:ring-doctor-sky/20 transition-all outline-none text-sm font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-widest text-doctor-muted mb-1 ml-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full bg-doctor-sidebar border border-doctor-border rounded-xl py-2.5 px-4 focus:ring-2 focus:ring-doctor-sky/20 transition-all outline-none text-sm font-medium appearance-none"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-doctor-muted mb-1 ml-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-doctor-sidebar border border-doctor-border rounded-xl py-2.5 px-4 focus:ring-2 focus:ring-doctor-sky/20 transition-all outline-none text-sm font-medium"
                />
              </div>
            </>
          )}
          <div>
            <label className="block text-xs font-bold uppercase tracking-widest text-doctor-muted mb-2">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-doctor-sidebar border border-doctor-border rounded-xl py-3 px-4 focus:ring-2 focus:ring-doctor-sky/20 transition-all outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-widest text-doctor-muted mb-2">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-doctor-sidebar border border-doctor-border rounded-xl py-3 px-4 focus:ring-2 focus:ring-doctor-sky/20 transition-all outline-none"
            />
          </div>

          {isLogin && (
            <div className="text-right">
              <button 
                type="button"
                onClick={() => setShowForgot(true)}
                className="text-xs font-bold text-doctor-sky hover:underline"
              >
                Forgot Password?
              </button>
            </div>
          )}

          {error && <p className="text-red-500 text-xs font-medium bg-red-50 p-3 rounded-lg">{error}</p>}
          {resetSent && <p className="text-emerald-600 text-xs font-medium bg-emerald-50 p-3 rounded-lg">Password reset email sent! Check your inbox.</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-doctor-sky text-white py-4 rounded-xl font-bold hover:bg-doctor-sky-dark transition-all disabled:opacity-50 shadow-lg shadow-sky-100 flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : (isLogin ? <LogIn className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />)}
            {isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>
        )}

        <div className="mt-8 text-center text-sm">
          <p className="text-doctor-muted">
            {isLogin ? "Don't have an account?" : "Already have an account?"}
            <button
              onClick={() => setIsLogin(!isLogin)}
              className="ml-2 text-doctor-sky font-bold hover:underline"
            >
              {isLogin ? 'Register' : 'Login'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
