import React, { useState, useEffect } from 'react';
import { collection, query, where, orderBy, onSnapshot, updateDoc, doc, limit } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { Bell, Check, Clock, Calendar, Shield, X, BellOff, MessageSquare } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'appointment' | 'system' | 'security';
  read: boolean;
  createdAt: any;
}

export default function Notifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const unreadCount = notifications.filter(n => !n.read).length;

  useEffect(() => {
    if (!auth.currentUser) return;

    // Load from cache
    const cached = localStorage.getItem(`notifications_${auth.currentUser.uid}`);
    if (cached) {
      try {
        setNotifications(JSON.parse(cached));
      } catch (e) {
        console.error("Notifications cache error:", e);
      }
    }

    // Remove orderBy to avoid missing index error. We'll sort on the client.
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', auth.currentUser.uid),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Notification[];

      // Client-side sort
      const sorted = fetched.sort((a, b) => {
        const timeA = a.createdAt?.seconds || (a.createdAt instanceof Date ? a.createdAt.getTime() / 1000 : 0);
        const timeB = b.createdAt?.seconds || (b.createdAt instanceof Date ? b.createdAt.getTime() / 1000 : 0);
        return timeB - timeA;
      });

      const sliced = sorted.slice(0, 20);
      setNotifications(sliced);
      localStorage.setItem(`notifications_${auth.currentUser?.uid}`, JSON.stringify(sliced));
    }, (error) => {
      console.error("Notification listener error:", error);
    });

    return () => unsubscribe();
  }, []);

  const markAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (err) {
      console.error("Error marking read:", err);
    }
  };

  const markAllRead = async () => {
    const unread = notifications.filter(n => !n.read);
    try {
      await Promise.all(unread.map(n => markAsRead(n.id)));
    } catch (err) {
      console.error("Error marking all read:", err);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'appointment': return <Calendar className="w-4 h-4" />;
      case 'security': return <Shield className="w-4 h-4" />;
      case 'system': return <Bell className="w-4 h-4" />;
      default: return <Bell className="w-4 h-4" />;
    }
  };

  const getColor = (type: string) => {
    switch (type) {
      case 'appointment': return 'text-doctor-sky bg-doctor-sky/10 border-doctor-sky/20';
      case 'security': return 'text-rose-500 bg-rose-50 border-rose-100';
      default: return 'text-doctor-muted bg-doctor-sidebar border-doctor-border';
    }
  };

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-3 bg-white rounded-2xl border border-doctor-border shadow-sm hover:border-doctor-sky transition-all group"
      >
        <Bell className={cn("w-6 h-6 text-doctor-muted transition-colors", unreadCount > 0 && "text-doctor-sky")} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white shadow-sm animate-bounce">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div 
              className="fixed inset-0 z-40" 
              onClick={() => setIsOpen(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute right-0 mt-4 w-96 bg-white rounded-[32px] border border-doctor-border shadow-2xl z-50 overflow-hidden"
            >
              <div className="p-6 border-b border-doctor-border flex items-center justify-between bg-doctor-sidebar/30">
                <div className="flex items-center gap-3">
                  <h3 className="font-bold text-doctor-text">Live Notifications</h3>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 bg-doctor-sky/10 text-doctor-sky text-[10px] font-bold rounded-md uppercase">
                      New
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button 
                    onClick={markAllRead}
                    className="text-[10px] font-bold text-doctor-sky hover:underline uppercase tracking-tight"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-[450px] overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="p-12 text-center">
                    <BellOff className="w-10 h-10 text-doctor-muted/20 mx-auto mb-4" />
                    <p className="text-doctor-muted text-sm font-medium">Quiet for now</p>
                    <p className="text-[10px] text-doctor-muted/60 mt-1 uppercase tracking-widest">No activity reported</p>
                  </div>
                ) : (
                  <div className="divide-y divide-doctor-border/50">
                    {notifications.map((notification) => (
                      <div 
                        key={notification.id} 
                        className={cn(
                          "p-5 transition-colors relative group",
                          !notification.read ? "bg-doctor-sky/[0.02]" : "hover:bg-doctor-sidebar/30"
                        )}
                      >
                        <div className="flex gap-4">
                          <div className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center border shrink-0",
                            getColor(notification.type)
                          )}>
                            {getIcon(notification.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <h4 className={cn("text-sm font-bold text-doctor-text truncate", !notification.read && "text-doctor-sky")}>
                                {notification.title}
                              </h4>
                              {!notification.read && (
                                <button 
                                  onClick={() => markAsRead(notification.id)}
                                  className="p-1 hover:bg-doctor-sky/10 rounded-lg text-doctor-sky opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <p className="text-xs text-doctor-muted leading-relaxed line-clamp-2">
                              {notification.message}
                            </p>
                            <div className="flex items-center gap-2 mt-3 opacity-60">
                              <Clock className="w-3 h-3" />
                              <span className="text-[9px] font-bold uppercase tracking-wider">
                                {notification.createdAt?.toDate ? new Date(notification.createdAt.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 bg-doctor-sidebar/30 border-t border-doctor-border text-center">
                <button className="text-[10px] font-bold text-doctor-muted uppercase tracking-widest hover:text-doctor-sky transition-colors">
                  System Guard Active
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
