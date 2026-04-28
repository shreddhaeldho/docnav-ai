/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Stethoscope, 
  Search, 
  MapPin, 
  AlertTriangle, 
  ChevronRight, 
  Activity, 
  HeartPulse, 
  PhoneCall, 
  Info,
  Loader2,
  ExternalLink,
  Navigation,
  Globe
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";

// --- Types ---
interface Analysis {
  urgency: 'Low' | 'Medium' | 'High' | 'Emergency';
  specialist: string;
  advice: string;
  confidence: string;
  nextSteps: string[];
}

interface Place {
  name: string;
  vicinity?: string;
  formatted_address?: string;
  rating?: number;
  place_id: string;
}

// --- Components ---

const Navbar = () => (
  <nav className="flex items-center justify-between px-6 py-4 bg-white/80 backdrop-blur-md sticky top-0 z-50 border-bottom border-gray-100">
    <div className="flex items-center gap-2">
      <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
        <Stethoscope className="text-white w-5 h-5" />
      </div>
      <span className="font-bold text-xl tracking-tight text-gray-900">DocNav AI</span>
    </div>
    <div className="flex items-center gap-4">
      <button className="text-sm font-medium text-gray-600 hover:text-blue-600 transition-colors">How it works</button>
      <button className="px-4 py-2 bg-blue-600 text-white rounded-full text-sm font-semibold hover:bg-blue-700 transition-all shadow-sm">Get Help</button>
    </div>
  </nav>
);

const Footer = () => (
  <footer className="bg-gray-50 border-t border-gray-200 pt-16 pb-8 px-6">
    <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-12">
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Stethoscope className="text-blue-600 w-6 h-6" />
          <span className="font-bold text-xl text-gray-900">DocNav AI</span>
        </div>
        <p className="text-gray-500 text-sm leading-relaxed">
          AI-powered guidance to help you navigate your symptoms and find the right care, instantly.
        </p>
      </div>
      <div>
        <h4 className="font-semibold text-gray-900 mb-4 text-sm uppercase tracking-wider">Resources</h4>
        <ul className="space-y-3 text-sm text-gray-500 font-medium">
          <li className="hover:text-blue-600 cursor-pointer">Find Specialists</li>
          <li className="hover:text-blue-600 cursor-pointer">Online Consultation</li>
          <li className="hover:text-blue-600 cursor-pointer">Emergency Guide</li>
        </ul>
      </div>
      <div className="bg-blue-50 p-6 rounded-2xl border border-blue-100">
        <h4 className="font-bold text-blue-900 mb-2 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          Medical Disclaimer
        </h4>
        <p className="text-blue-800/80 text-xs leading-relaxed">
          This application is for guidance only and does not provide medical diagnoses. In case of a life-threatening emergency, call your local emergency number immediately.
        </p>
      </div>
    </div>
    <div className="max-w-6xl mx-auto mt-12 pt-8 border-t border-gray-200 text-center text-gray-400 text-xs">
      &copy; {new Date().getFullYear()} DocNav AI. All rights reserved.
    </div>
  </footer>
);

export default function App() {
  const [view, setView] = useState<'home' | 'input' | 'results'>('home');
  const [symptoms, setSymptoms] = useState('');
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [locationName, setLocationName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const analyzeSymptoms = async () => {
    if (!symptoms.trim()) return;
    setLoading(true);
    setError(null);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze these symptoms: "${symptoms}". Provide a professional guidance response in JSON format.
        Strictly follow this structure:
        {
          "urgency": "Low" | "Medium" | "High" | "Emergency",
          "specialist": "Name of medical specialist type recommended",
          "advice": "General advice in simple language",
          "confidence": "Analysis confidence level",
          "nextSteps": ["Step 1", "Step 2"]
        }
        IMPORTANT: This is NOT a medical diagnosis. Include safety warnings if symptoms indicate emergency.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              urgency: { type: Type.STRING },
              specialist: { type: Type.STRING },
              advice: { type: Type.STRING },
              confidence: { type: Type.STRING },
              nextSteps: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ['urgency', 'specialist', 'advice', 'confidence', 'nextSteps']
          }
        }
      });

      const data = JSON.parse(response.text);
      setAnalysis(data);
      
      // Fetch nearby clinics
      fetchNearbyClinics();
      setView('results');
    } catch (err: any) {
      console.error(err);
      setError("AI Analysis failed. Please try describing your symptoms again.");
    } finally {
      setLoading(false);
    }
  };

  const fetchNearbyClinics = async () => {
    try {
      // Try geolocation first
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(async (position) => {
          const { latitude, longitude } = position.coords;
          const res = await fetch(`/api/nearby?lat=${latitude}&lng=${longitude}`);
          const data = await res.json();
          setPlaces(data.results || []);
        }, async () => {
          // Fallback to text location if geolocation fails
          if (locationName) {
            const res = await fetch(`/api/nearby?location=${encodeURIComponent(locationName)}`);
            const data = await res.json();
            setPlaces(data.results || []);
          }
        });
      }
    } catch (err) {
      console.error("Failed to fetch nearby places", err);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans selection:bg-blue-100">
      <Navbar />

      <main className="flex-grow">
        <AnimatePresence mode="wait">
          {view === 'home' && (
            <motion.section 
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-6xl mx-auto px-6 pt-20 pb-32 text-center"
            >
              <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 px-4 py-2 rounded-full text-sm font-semibold mb-8">
                <HeartPulse className="w-4 h-4" />
                Emergency Guidance for Everyone
              </div>
              <h1 className="text-5xl md:text-7xl font-bold text-gray-900 mb-8 tracking-tight leading-tight">
                Not sure which <span className="text-blue-600 italic">doctor</span> <br className="hidden md:block" /> you need?
              </h1>
              <p className="text-xl text-gray-500 max-w-2xl mx-auto mb-12 leading-relaxed">
                Describe your symptoms in plain language. DocNav AI analyzes the urgency and connects you with the right specialists and nearby clinics.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <button 
                  onClick={() => setView('input')}
                  className="w-full sm:w-auto px-8 py-4 bg-blue-600 text-white rounded-2xl font-bold text-lg hover:bg-blue-700 hover:shadow-xl transition-all flex items-center justify-center gap-2"
                >
                  Start Analysis
                  <ChevronRight className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-4 p-4 border border-gray-200 rounded-2xl bg-white shadow-sm">
                  <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                    <PhoneCall className="text-green-600 w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs text-gray-400 font-semibold uppercase">Emergency?</p>
                    <p className="text-sm font-bold text-gray-900">Call Emergency Services</p>
                  </div>
                </div>
              </div>

              {/* Stats/Trust */}
              <div className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-8">
                {[
                  { icon: Activity, title: "Real-time Analysis", desc: "Instant specialist recommendation based on your description." },
                  { icon: MapPin, title: "Local Presence", desc: "Locate the nearest clinics and hospitals in your current area." },
                  { icon: Globe, title: "Online Consult", desc: "Suggested platforms for immediate remote medical advice." }
                ].map((item, i) => (
                  <div key={i} className="p-8 bg-white rounded-3xl border border-gray-100 shadow-sm text-left hover:border-blue-200 transition-colors">
                    <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center mb-6">
                      <item.icon className="text-blue-600 w-6 h-6" />
                    </div>
                    <h3 className="font-bold text-gray-900 mb-2">{item.title}</h3>
                    <p className="text-gray-500 text-sm">{item.desc}</p>
                  </div>
                ))}
              </div>
            </motion.section>
          )}

          {view === 'input' && (
            <motion.section 
              key="input"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-3xl mx-auto px-6 py-12"
            >
              <button 
                onClick={() => setView('home')}
                className="text-gray-400 hover:text-gray-600 flex items-center gap-2 mb-8 transition-colors"
              >
                &larr; Back to Home
              </button>

              <div className="bg-white rounded-[32px] p-8 md:p-12 shadow-2xl shadow-blue-900/5 border border-gray-100">
                <div className="mb-10">
                  <h2 className="text-3xl font-bold text-gray-900 mb-4 tracking-tight">How are you feeling?</h2>
                  <p className="text-gray-500">Provide details about your symptoms, duration, and any discomfort you're experiencing.</p>
                </div>

                <div className="space-y-8">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wide">Symptoms Description</label>
                    <textarea 
                      className="w-full h-48 p-6 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-blue-100 focus:border-blue-400 transition-all resize-none text-gray-700 leading-relaxed"
                      placeholder="E.g., I've had a sharp pain in my lower abdomen for the past 2 hours and feel slightly nauseous..."
                      value={symptoms}
                      onChange={(e) => setSymptoms(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wide">Your Location (Optional)</label>
                    <div className="relative">
                      <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                      <input 
                        type="text" 
                        className="w-full pl-12 pr-6 py-4 bg-gray-50 border border-gray-200 rounded-2xl focus:ring-4 focus:ring-blue-100 focus:border-blue-400 transition-all"
                        placeholder="City or Neighborhood"
                        value={locationName}
                        onChange={(e) => setLocationName(e.target.value)}
                      />
                    </div>
                    <p className="text-xs text-gray-400 mt-2 italic px-1">We use this to find clinics nearby. Or allow browser location access.</p>
                  </div>

                  {error && (
                    <div className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-sm font-medium">
                      <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                      {error}
                    </div>
                  )}

                  <button 
                    disabled={loading || !symptoms.trim()}
                    onClick={analyzeSymptoms}
                    className="w-full py-5 bg-blue-600 text-white rounded-2xl font-bold text-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 shadow-lg shadow-blue-200 transition-all active:scale-[98%]"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-6 h-6 animate-spin" />
                        Analyzing Symptoms...
                      </>
                    ) : (
                      <>
                        <Search className="w-6 h-6" />
                        Get Guidance
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.section>
          )}

          {view === 'results' && analysis && (
            <motion.section 
              key="results"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="max-w-6xl mx-auto px-6 py-12 pb-24"
            >
              <div className="flex flex-col md:flex-row gap-8">
                {/* Result Column */}
                <div className="flex-1 space-y-8">
                  <div className="bg-white rounded-[32px] p-8 md:p-12 shadow-xl border border-gray-100 relative overflow-hidden">
                    <div className={`absolute top-0 right-0 w-32 h-32 -mr-16 -mt-16 rounded-full blur-3xl opacity-20 ${
                      analysis.urgency === 'Emergency' ? 'bg-red-500' : 
                      analysis.urgency === 'High' ? 'bg-orange-500' : 'bg-green-500'
                    }`} />
                    
                    <div className="flex items-center justify-between mb-10">
                      <div>
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Analysis Results</p>
                        <h2 className="text-4xl font-bold text-gray-900 tracking-tight">Specialist Guidance</h2>
                      </div>
                      <div className={`px-5 py-2 rounded-full text-sm font-black uppercase tracking-tighter shadow-sm border ${
                        analysis.urgency === 'Emergency' ? 'bg-red-100 text-red-700 border-red-200 animate-pulse' : 
                        analysis.urgency === 'High' ? 'bg-orange-100 text-orange-700 border-orange-200' : 
                        'bg-blue-100 text-blue-700 border-blue-200'
                      }`}>
                        {analysis.urgency} Urgency
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
                      <div className="p-6 bg-blue-50 rounded-3xl border border-blue-100">
                        <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center mb-4 text-white shadow-md">
                          <Stethoscope className="w-6 h-6" />
                        </div>
                        <h3 className="text-sm font-bold text-blue-900 mb-1 uppercase">Recommended Specialist</h3>
                        <p className="text-2xl font-black text-gray-900">{analysis.specialist}</p>
                      </div>
                      <div className="p-6 bg-gray-50 rounded-3xl border border-gray-100">
                        <div className="w-10 h-10 bg-gray-900 rounded-xl flex items-center justify-center mb-4 text-white shadow-md">
                          <Activity className="w-6 h-6" />
                        </div>
                        <h3 className="text-sm font-bold text-gray-500 mb-1 uppercase tracking-tight">Engine Confidence</h3>
                        <p className="text-2xl font-black text-gray-900">{analysis.confidence}</p>
                      </div>
                    </div>

                    <div className="space-y-8">
                      <div>
                        <h4 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                          <Info className="w-5 h-5 text-blue-500" />
                          Advisor's Note
                        </h4>
                        <p className="text-gray-600 leading-relaxed text-lg font-medium p-6 bg-gray-50 rounded-2xl border border-gray-100 italic">
                          "{analysis.advice}"
                        </p>
                      </div>

                      <div>
                        <h4 className="font-bold text-gray-900 mb-4">Recommended Next Steps</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {analysis.nextSteps.map((step, i) => (
                            <div key={i} className="flex items-start gap-3 p-4 bg-white border border-gray-200 rounded-2xl shadow-sm">
                              <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0">{i + 1}</span>
                              <p className="text-sm text-gray-700 font-medium">{step}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 p-8 bg-blue-600 rounded-[32px] text-white shadow-xl shadow-blue-200 overflow-hidden relative group">
                    <Globe className="absolute -right-4 -bottom-4 w-48 h-48 opacity-10 group-hover:scale-110 transition-transform duration-700" />
                    <div className="relative z-10 flex flex-col md:flex-row items-center gap-6 w-full">
                      <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shrink-0">
                        <PhoneCall className="w-8 h-8" />
                      </div>
                      <div className="text-center md:text-left flex-grow">
                        <h3 className="text-xl font-bold mb-1">Need immediate talk?</h3>
                        <p className="text-blue-100 text-sm">Consult with a certified general physician online right now.</p>
                      </div>
                      <button className="px-8 py-4 bg-white text-blue-600 rounded-2xl font-bold whitespace-nowrap hover:bg-gray-100 transition-colors shadow-lg">
                        Consult Online
                      </button>
                    </div>
                  </div>
                </div>

                {/* Sidebar Column: Nearby Places */}
                <div className="w-full md:w-96 space-y-6">
                  <div className="bg-white rounded-[32px] p-8 shadow-lg border border-gray-100 h-full">
                    <div className="flex items-center justify-between mb-8">
                      <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                        <MapPin className="text-red-500 w-5 h-5" />
                        Nearby Care
                      </h3>
                      <button onClick={fetchNearbyClinics} className="text-xs font-bold text-blue-600 p-2 hover:bg-blue-50 rounded-lg transition-colors">Refresh</button>
                    </div>

                    <div className="space-y-4">
                      {places.length > 0 ? (
                        places.slice(0, 5).map((place) => (
                          <div key={place.place_id} className="p-5 bg-gray-50 border border-gray-100 rounded-2xl hover:border-blue-300 transition-all group flex flex-col gap-2">
                            <div className="flex justify-between items-start">
                              <h4 className="font-bold text-gray-900 text-sm">{place.name}</h4>
                            </div>
                            <p className="text-xs text-gray-500 leading-relaxed">{place.vicinity || place.formatted_address}</p>
                            <a 
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name)}&query_place_id=${place.place_id}`}
                              target="_blank" 
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 mt-2 text-blue-600 text-[10px] font-black uppercase tracking-widest hover:underline"
                            >
                              <Navigation className="w-3 h-3" />
                              Get Directions
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-12">
                          <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-dashed border-gray-200">
                            <Navigation className="text-gray-300 w-8 h-8" />
                          </div>
                          <p className="text-sm text-gray-400 font-medium">No clinics found nearby.<br/>Enable location to see results.</p>
                        </div>
                      )}
                    </div>

                    <button 
                      onClick={() => setView('input')}
                      className="w-full mt-8 py-4 border-2 border-gray-100 rounded-2xl text-gray-500 font-bold hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
                    >
                      New Analysis
                    </button>
                  </div>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      <Footer />
    </div>
  );
}
