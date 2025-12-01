"use client";

import { useState, useRef } from "react";

interface Medicine {
  medicine_name: string;
  dosage: string;
  instructions_translated: string;
}

interface CouncilMemberResult {
  name: string;
  output: string | null;
  error: string | null;
}

interface DiseasePrediction {
  likely_disease: string;
  reasoning: string;
}

const LANGUAGES = [
  { code: "Gujarati", label: "Gujarati (ગુજરાતી)" },
  { code: "Hindi", label: "Hindi (हिंदी)" },
  { code: "Marathi", label: "Marathi (मराठी)" },
  { code: "Tamil", label: "Tamil (தமிழ்)" },
  { code: "Telugu", label: "Telugu (తెలుగు)" },
  { code: "Kannada", label: "Kannada (ಕನ್ನಡ)" },
  { code: "Bengali", label: "Bengali (বাংলা)" },
  { code: "Malayalam", label: "Malayalam (മലയാളം)" },
  { code: "English", label: "English" },
];

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Medicine[]>([]);
  const [predictedDisease, setPredictedDisease] = useState<DiseasePrediction | null>(null);
  const [councilAnalysis, setCouncilAnalysis] = useState<CouncilMemberResult[]>([]);
  const [error, setError] = useState("");
  const [language, setLanguage] = useState("Gujarati");
  const [showWorking, setShowWorking] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleAnalyze = async () => {
    if (!file) return;

    setLoading(true);
    setError("");
    setResults([]);
    setPredictedDisease(null);
    setCouncilAnalysis([]);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("language", language);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (res.ok) {
        if (data.medicines) {
          setResults(data.medicines);
          setPredictedDisease(data.predicted_disease || null);
          setCouncilAnalysis(data.council_analysis || []);
        } else {
          setResults(Array.isArray(data) ? data : []);
        }
      } else {
        setError(data.error || "Something went wrong");
      }
    } catch (err) {
      setError("Failed to connect to server");
    } finally {
      setLoading(false);
    }
  };

  const playAudio = (text: string) => {
    const utterance = new SpeechSynthesisUtterance(text);
    // Map language selection to BCP 47 tags roughly
    const langMap:Record<string, string> = {
        "Gujarati": "gu-IN",
        "Hindi": "hi-IN",
        "Marathi": "mr-IN",
        "Tamil": "ta-IN",
        "Telugu": "te-IN",
        "Kannada": "kn-IN",
        "Bengali": "bn-IN",
        "Malayalam": "ml-IN",
        "English": "en-US"
    };
    utterance.lang = langMap[language] || "en-US";
    window.speechSynthesis.speak(utterance);
  };

  const toggleTheme = () => {
    setIsDarkMode(!isDarkMode);
  };

  return (
    <div className={`min-h-screen font-sans transition-colors duration-300 ${isDarkMode ? 'bg-slate-900 text-white' : 'bg-gradient-to-br from-teal-50 via-white to-blue-50 text-gray-800'}`}>

      {/* Navbar */}
      <nav className={`sticky top-0 z-50 backdrop-blur-md border-b ${isDarkMode ? 'bg-slate-900/80 border-slate-700' : 'bg-white/70 border-gray-100'}`}>
        <div className="container mx-auto px-4 py-3 flex justify-between items-center max-w-6xl">
            <div className="flex items-center space-x-2">
                <div className="p-2 rounded-full bg-gradient-to-tr from-teal-400 to-blue-500 text-white">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                </div>
                <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-teal-500 to-blue-600">
                    BhashaMed
                </h1>
            </div>

            <div className="flex items-center space-x-4">
                 <div className="relative group">
                    <select
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className={`appearance-none cursor-pointer pl-4 pr-10 py-2 rounded-full border focus:outline-none focus:ring-2 transition-all ${isDarkMode ? 'bg-slate-800 border-slate-600 text-white focus:ring-teal-500' : 'bg-white border-gray-200 text-gray-700 focus:ring-teal-200'}`}
                    >
                        {LANGUAGES.map(lang => (
                            <option key={lang.code} value={lang.code}>{lang.label}</option>
                        ))}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-500">
                         <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                    </div>
                 </div>

                 <button onClick={toggleTheme} className={`p-2 rounded-full transition-colors ${isDarkMode ? 'bg-slate-800 text-yellow-400 hover:bg-slate-700' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                    {isDarkMode ? (
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
                        </svg>
                    ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
                        </svg>
                    )}
                 </button>
            </div>
        </div>
      </nav>

      <main className="container mx-auto px-4 py-12 max-w-5xl">

        {/* Hero Section */}
        <div className="text-center mb-16 space-y-4">
          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight">
            Understand Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-500 to-blue-600">Prescription</span>
          </h1>
          <p className={`text-xl max-w-2xl mx-auto ${isDarkMode ? 'text-slate-400' : 'text-gray-600'}`}>
            Upload an image, get instant details, and listen to instructions in your regional language. Powered by a Council of AI Agents.
          </p>
        </div>

        {/* Upload & Action Card */}
        <div className={`rounded-3xl shadow-xl overflow-hidden border transition-colors duration-300 mb-12 ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-100'}`}>
          <div className="p-8 md:p-12">

            {/* Upload Area */}
            <div
              className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300 ease-in-out cursor-pointer group
                ${file
                    ? (isDarkMode ? 'border-teal-500 bg-teal-900/20' : 'border-teal-500 bg-teal-50')
                    : (isDarkMode ? 'border-slate-600 hover:border-teal-500 hover:bg-slate-700' : 'border-gray-300 hover:border-teal-400 hover:bg-gray-50')}`}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                ref={fileInputRef}
              />

              <div className="flex flex-col items-center justify-center space-y-4">
                {file ? (
                  <>
                     <div className={`w-20 h-20 rounded-full flex items-center justify-center ${isDarkMode ? 'bg-teal-900 text-teal-400' : 'bg-teal-100 text-teal-600'}`}>
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-10 h-10">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                        </svg>
                     </div>
                    <div>
                      <p className={`text-xl font-semibold ${isDarkMode ? 'text-white' : 'text-gray-700'}`}>{file.name}</p>
                      <p className="text-sm text-teal-500 mt-2">Click or Drop to change file</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-2 transition-transform group-hover:scale-110 ${isDarkMode ? 'bg-slate-700 text-blue-400' : 'bg-blue-50 text-blue-500'}`}>
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-10 h-10">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                      </svg>
                    </div>
                    <div>
                      <p className={`text-xl font-medium ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>Drag & Drop or Click to Upload</p>
                      <p className={`text-sm mt-2 ${isDarkMode ? 'text-slate-500' : 'text-gray-500'}`}>Supports JPG, PNG, WEBP</p>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Analyze Button */}
            <div className="mt-8">
              <button
                onClick={handleAnalyze}
                disabled={!file || loading}
                className={`w-full py-4 px-6 rounded-xl text-white font-bold text-xl shadow-lg transition-all duration-300 transform
                  ${!file || loading
                    ? "bg-gray-400 cursor-not-allowed opacity-70"
                    : "bg-gradient-to-r from-teal-500 to-blue-600 hover:from-teal-600 hover:to-blue-700 hover:-translate-y-1 hover:shadow-2xl"
                  }`}
              >
                {loading ? (
                  <span className="flex items-center justify-center space-x-2">
                    <svg className="animate-spin h-6 w-6 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Consulting AI Council...</span>
                  </span>
                ) : (
                  "Analyze Prescription"
                )}
              </button>
            </div>

            {/* Error Message */}
            {error && (
              <div className="mt-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                {error}
              </div>
            )}
          </div>
        </div>

        {/* Results Section */}
        {results.length > 0 && (
          <div className="space-y-10 animate-fade-in-up">

            {/* Predicted Disease Card */}
            {predictedDisease && (
              <div className="bg-gradient-to-br from-blue-600 to-indigo-800 rounded-2xl shadow-xl p-8 text-white relative overflow-hidden">
                <div className="absolute top-0 right-0 -mt-10 -mr-10 w-40 h-40 bg-white opacity-10 rounded-full blur-2xl"></div>
                <div className="relative z-10">
                    <div className="flex items-center space-x-3 mb-4">
                        <div className="bg-white/20 p-2 rounded-lg">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 text-blue-100">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m3.75 9v6m3-3H9m1.5-12H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                            </svg>
                        </div>
                        <h2 className="text-lg font-bold text-blue-100 tracking-wider uppercase">Likely Diagnosis</h2>
                    </div>
                    <h3 className="text-4xl font-extrabold mb-3">{predictedDisease.likely_disease}</h3>
                    <p className="text-lg text-blue-100 leading-relaxed max-w-3xl border-l-4 border-blue-400 pl-4 bg-blue-900/20 py-2 pr-2 rounded-r-lg">
                        {predictedDisease.reasoning}
                    </p>
                </div>
              </div>
            )}

            {/* Medicines Grid */}
            <div>
              <div className="flex items-center mb-6">
                 <div className={`p-2 rounded-lg mr-3 ${isDarkMode ? 'bg-teal-900 text-teal-400' : 'bg-teal-100 text-teal-600'}`}>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6a7.5 7.5 0 1 0 7.5 7.5h-7.5V6Z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5H21A7.5 7.5 0 0 0 13.5 3v7.5Z" />
                    </svg>
                 </div>
                 <h2 className={`text-3xl font-bold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
                    Prescribed Medicines
                 </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {results.map((med, index) => (
                  <div
                    key={index}
                    className={`rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 relative overflow-hidden group border
                        ${isDarkMode ? 'bg-slate-800 border-slate-700 hover:border-teal-500' : 'bg-white border-gray-100 hover:border-teal-300'}`}
                  >
                    <div className={`absolute top-0 right-0 w-24 h-24 rounded-bl-full -mr-10 -mt-10 z-0 transition-colors ${isDarkMode ? 'bg-teal-900/30 group-hover:bg-teal-800/50' : 'bg-teal-50 group-hover:bg-teal-100'}`}></div>

                    <div className="relative z-10">
                      <div className="flex justify-between items-start mb-4">
                        <h3 className={`font-bold text-xl group-hover:text-teal-500 transition-colors ${isDarkMode ? 'text-slate-100' : 'text-gray-900'}`}>
                          {med.medicine_name}
                        </h3>
                        <button
                          onClick={() => playAudio(med.instructions_translated)}
                          className={`p-2 rounded-full shadow-sm border transition-colors ${isDarkMode ? 'bg-slate-700 border-slate-600 text-teal-400 hover:bg-slate-600' : 'bg-white border-gray-200 text-teal-600 hover:bg-teal-50'}`}
                          title="Play Audio Instructions"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 0 1 0 12.728M16.463 8.288a5.25 5.25 0 0 1 0 7.424M6.75 8.25l4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" />
                          </svg>
                        </button>
                      </div>

                      <div className="space-y-4">
                        <div className={`flex items-center text-sm ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>
                           <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 mr-2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                           </svg>
                           <span className="font-medium bg-gray-100 dark:bg-slate-700 px-2 py-0.5 rounded text-xs uppercase tracking-wide">Dosage</span>
                           <span className="ml-2 font-semibold text-base">{med.dosage}</span>
                        </div>

                        <div className={`pt-3 border-t ${isDarkMode ? 'border-slate-700' : 'border-gray-100'}`}>
                          <p className={`text-xs font-bold uppercase tracking-wider mb-2 ${isDarkMode ? 'text-slate-500' : 'text-gray-400'}`}>INSTRUCTIONS ({language.toUpperCase()})</p>
                          <p className={`text-lg font-medium leading-relaxed ${isDarkMode ? 'text-teal-300' : 'text-teal-800'}`}>
                            {med.instructions_translated}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Show Working Section */}
            <div className="pt-8 border-t border-gray-200 dark:border-slate-700">
                <button
                    onClick={() => setShowWorking(!showWorking)}
                    className={`flex items-center space-x-2 text-sm font-semibold transition-colors ${isDarkMode ? 'text-slate-400 hover:text-white' : 'text-gray-500 hover:text-gray-800'}`}
                >
                    <span>{showWorking ? "Hide Agent Working" : "Show Agent Working"}</span>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={`w-4 h-4 transition-transform ${showWorking ? 'rotate-180' : ''}`}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                    </svg>
                </button>

                {showWorking && (
                    <div className="mt-6 grid grid-cols-1 gap-6">
                        {councilAnalysis.map((member, idx) => (
                            <div key={idx} className={`rounded-xl border p-5 overflow-x-auto ${isDarkMode ? 'bg-slate-800 border-slate-600' : 'bg-gray-50 border-gray-200'}`}>
                                <h4 className={`text-sm font-bold uppercase mb-2 ${isDarkMode ? 'text-teal-400' : 'text-teal-600'}`}>{member.name}</h4>
                                {member.error ? (
                                    <p className="text-red-500 text-sm font-mono">{member.error}</p>
                                ) : (
                                    <pre className={`text-xs font-mono whitespace-pre-wrap ${isDarkMode ? 'text-slate-300' : 'text-gray-700'}`}>
                                        {member.output}
                                    </pre>
                                )}
                            </div>
                        ))}
                        {councilAnalysis.length === 0 && (
                            <p className="text-gray-500 italic">No agent data available.</p>
                        )}
                    </div>
                )}
            </div>

          </div>
        )}
      </main>
    </div>
  );
}
