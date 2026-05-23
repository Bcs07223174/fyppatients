import React, { useState, useRef, useEffect } from 'react';
import { Send, User, Bot, Loader2, ArrowRightCircle, AlertCircle, Stethoscope, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { cn } from '../lib/utils';
import { auth, db } from '../lib/firebase';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ai, SYSTEM_INSTRUCTION } from '../lib/gemini';

interface Message {
  role: 'user' | 'model';
  content: string;
}

interface ChatProps {
  onRecommend: (specialty: string) => void;
}

export default function Chat({ onRecommend }: ChatProps) {
  const initialMessage: Message = { 
    role: 'model', 
    content: "Hello, I am medicare, your professional Health Triage Assistant. I can help you find the right doctor specialist based on your symptoms. May I know your age?" 
  };
  
  const [messages, setMessages] = useState<Message[]>([initialMessage]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [recommendedSpecialty, setRecommendedSpecialty] = useState<string | null>(null);
  const [isEmergency, setIsEmergency] = useState(false);
  const [readyToShowDoctors, setReadyToShowDoctors] = useState(false);
  const [disclaimer, setDisclaimer] = useState<string | null>(null);
  
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleReset = () => {
    setMessages([initialMessage]);
    setRecommendedSpecialty(null);
    setIsEmergency(false);
    setReadyToShowDoctors(false);
    setDisclaimer(null);
    setInput('');
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg = input.trim();
    setInput('');
    
    // Add user message to state
    const newMessages: Message[] = [...messages, { role: 'user', content: userMsg }];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      // Use Gemini 3 Flash Preview as default model
      const contents = newMessages.map(m => ({
        role: m.role,
        parts: [{ text: m.content }]
      }));

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: contents as any,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: "application/json"
        }
      });
      
      const responseText = response.text || "{}";
      let data;
      try {
        const cleaned = responseText.replace(/```json|```/g, '').trim();
        data = JSON.parse(cleaned);
      } catch (e) {
        console.error("JSON Parse Error:", responseText);
        data = { reply_to_user: responseText };
      }
      
      const botReply = data.reply_to_user || data.next_question || (typeof data === 'string' ? data : "I couldn't process that. Please try again.");
      const updatedMessages: Message[] = [...newMessages, { role: 'model', content: botReply }];
      setMessages(updatedMessages);
      
      setRecommendedSpecialty(data.recommended_specialty || null);
      setIsEmergency(!!data.emergency);
      setReadyToShowDoctors(!!data.ready_to_show_doctors);
      setDisclaimer(data.disclaimer || null);

      // Save to chatHistory in Firestore if logged in
      if (auth.currentUser) {
        await addDoc(collection(db, 'chatHistory'), {
          patientId: auth.currentUser.uid,
          messages: updatedMessages,
          recommendedSpecialty: data.recommended_specialty || null,
          secondarySpecialty: data.secondary_specialty || null,
          isEmergency: data.emergency || false,
          collectedInfo: data.collected_info || {},
          readyToShowDoctors: data.ready_to_show_doctors || false,
          createdAt: serverTimestamp()
        });
      }
    } catch (error: any) {
      console.error("AI Error:", error);
      setMessages(prev => [...prev, { role: 'model', content: `**Error:** I'm sorry, I encountered a technical issue. ${error.message || "Please check your connection."}` }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)] sm:h-[calc(100vh-8rem)]">
      <header className="mb-4 sm:mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-doctor-text mb-1">Health Triage Assistant</h1>
          <p className="text-doctor-muted text-xs sm:text-sm font-medium">Professional guidance to the right specialist.</p>
        </div>
        <button 
          onClick={handleReset}
          className="flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 text-[10px] sm:text-xs font-bold text-doctor-muted hover:text-doctor-sky hover:bg-doctor-sky-light rounded-xl transition-all border border-doctor-border sm:border-none"
        >
          <RefreshCw className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          New Chat
        </button>
      </header>

      <div className="flex-1 bg-white rounded-3xl sm:rounded-[40px] border border-doctor-border shadow-soft flex flex-col overflow-hidden">
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6 sm:space-y-8 scroll-smooth scrollbar-hide">
          <AnimatePresence initial={false}>
            {messages.map((m, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "flex gap-3 sm:gap-4",
                  m.role === 'user' ? "flex-row-reverse" : "flex-row"
                )}
              >
                <div className={cn(
                  "w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 border",
                  m.role === 'user' ? "bg-doctor-sky text-white border-doctor-sky shadow-md" : "bg-doctor-sidebar text-doctor-sky border-doctor-border"
                )}>
                  {m.role === 'user' ? <User className="w-4 h-4 sm:w-5 sm:h-5" /> : <Bot className="w-4 h-4 sm:w-5 sm:h-5" />}
                </div>
                <div className={cn(
                  "max-w-[85%] sm:max-w-[80%] rounded-2xl sm:rounded-[24px] p-4 sm:p-5 text-xs sm:text-sm leading-relaxed shadow-sm",
                  m.role === 'user' 
                    ? "bg-doctor-sky text-white rounded-tr-none font-medium" 
                    : "bg-doctor-sky-light text-doctor-text border border-sky-100 rounded-tl-none font-medium"
                )}>
                  <div className="markdown-body">
                    <ReactMarkdown>{m.content}</ReactMarkdown>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          
          {isLoading && (
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-xl bg-doctor-sidebar border border-doctor-border text-doctor-sky flex items-center justify-center animate-pulse">
                <Bot className="w-5 h-5" />
              </div>
              <div className="bg-doctor-sky-light border border-sky-100 rounded-[24px] rounded-tl-none p-5 flex items-center gap-3 shadow-sm">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 bg-doctor-sky rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                  <span className="w-1.5 h-1.5 bg-doctor-sky rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                  <span className="w-1.5 h-1.5 bg-doctor-sky rounded-full animate-bounce"></span>
                </div>
                <span className="text-[10px] text-doctor-sky font-bold uppercase tracking-widest">Medical Analysis...</span>
              </div>
            </div>
          )}

          {isEmergency && (
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-rose-50 border border-rose-200 p-6 rounded-3xl flex items-start gap-4 shadow-sm">
              <AlertCircle className="w-6 h-6 text-rose-600 flex-shrink-0" />
              <div>
                <h4 className="text-rose-900 font-bold mb-1">Emergency Protocol Activated</h4>
                <p className="text-rose-700 text-xs leading-relaxed">Your reported symptoms indicate a high-priority emergency. Please seek immediate medical attention at the nearest emergency room.</p>
              </div>
            </motion.div>
          )}

          {recommendedSpecialty && readyToShowDoctors && !isLoading && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-doctor-sky-light border border-doctor-sky/20 p-6 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-6 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-doctor-sky shadow-sm border border-doctor-sky/10">
                  <Stethoscope className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-doctor-text font-bold mb-0.5">Triage Recommendation</h4>
                  <p className="text-doctor-muted text-xs">Based on your information, we recommend seeing a <strong>{recommendedSpecialty}</strong>.</p>
                </div>
              </div>
              <button 
                onClick={() => onRecommend(recommendedSpecialty)}
                className="w-full sm:w-auto px-6 py-3 bg-doctor-sky text-white rounded-xl text-xs font-bold hover:bg-doctor-sky-dark transition-all flex items-center justify-center gap-2 shadow-lg shadow-doctor-sky/20"
              >
                Book Appointment
                <ArrowRightCircle className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </div>

        <div className="p-4 sm:p-8 border-t border-doctor-border bg-doctor-sidebar/30">
          <div className="relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Tell me symptoms..."
              className="w-full bg-white border border-doctor-border rounded-xl sm:rounded-2xl py-3 sm:py-4 pl-4 sm:pl-6 pr-12 sm:pr-16 text-xs sm:text-sm focus:ring-4 focus:ring-doctor-sky/10 focus:border-doctor-sky transition-all outline-none text-doctor-text placeholder:text-doctor-muted/50"
            />
            <button
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-10 sm:h-10 bg-doctor-sky text-white rounded-lg sm:rounded-xl flex items-center justify-center hover:bg-doctor-sky-dark transition-all shadow-lg shadow-sky-100 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
          <p className="text-[8px] sm:text-[9px] text-center text-doctor-muted mt-3 sm:mt-5 uppercase tracking-[0.2em] font-bold">
            {disclaimer || "Health triage guidance ONLY • Consult a doctor"}
          </p>
        </div>
      </div>
    </div>
  );
}
