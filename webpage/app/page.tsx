"use client";

import { useState } from "react";

interface Medicine {
  medicine_name: string;
  dosage: string;
  instructions_translated: string;
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Medicine[]>([]);
  const [predictedDisease, setPredictedDisease] = useState<string>("");
  const [error, setError] = useState("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFile(e.target.files[0]);
    }
  };

  const handleAnalyze = async () => {
    if (!file) return;

    setLoading(true);
    setError("");
    setResults([]);
    setPredictedDisease("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (res.ok) {
        // Handle new response format { medicines: [], predicted_disease: "" }
        if (data.medicines) {
          setResults(data.medicines);
          setPredictedDisease(data.predicted_disease || "");
        } else {
          // Fallback for old format (array)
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
    utterance.lang = "gu-IN"; // Gujarati
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8 font-sans">
      <main className="max-w-md mx-auto bg-white rounded-xl shadow-md overflow-hidden md:max-w-2xl p-6">
        <h1 className="text-3xl font-bold text-center text-blue-600 mb-6">
          BhashaMed 💊
        </h1>
        <p className="text-center text-gray-500 mb-8">
          Upload a prescription to translate it into Gujarati.
        </p>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Upload Prescription
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="block w-full text-sm text-gray-500
              file:mr-4 file:py-2 file:px-4
              file:rounded-full file:border-0
              file:text-sm file:font-semibold
              file:bg-blue-50 file:text-blue-700
              hover:file:bg-blue-100"
          />
        </div>

        <button
          onClick={handleAnalyze}
          disabled={!file || loading}
          className={`w-full py-3 px-4 rounded-lg text-white font-bold transition-colors ${
            !file || loading
              ? "bg-gray-400 cursor-not-allowed"
              : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {loading ? "Analyzing..." : "Analyze Prescription"}
        </button>

        {error && (
          <div className="mt-4 p-4 bg-red-50 text-red-700 rounded-lg">
            {error}
          </div>
        )}

        {results.length > 0 && (
          <div className="mt-8">
            {/* Disease Prediction Card */}
            {predictedDisease && (
              <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <h2 className="text-lg font-bold text-blue-800 mb-2">Likely Diagnosis</h2>
                <p className="text-blue-900">{predictedDisease}</p>
              </div>
            )}

            <h2 className="text-xl font-semibold mb-4 text-gray-800">Results</h2>
            <div className="space-y-4">
              {results.map((med, index) => (
                <div
                  key={index}
                  className="border border-gray-200 rounded-lg p-4 bg-gray-50"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-bold text-lg text-gray-900">
                        {med.medicine_name}
                      </h3>
                      <p className="text-sm text-gray-600">{med.dosage}</p>
                      <p className="mt-2 text-green-700 font-medium">
                        {med.instructions_translated}
                      </p>
                    </div>
                    <button
                      onClick={() => playAudio(med.instructions_translated)}
                      className="ml-4 p-2 bg-green-100 text-green-600 rounded-full hover:bg-green-200"
                      title="Play Audio"
                    >
                      🔊
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
