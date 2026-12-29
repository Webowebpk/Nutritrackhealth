import React, { useState } from 'react';
import { X, Sparkles, Mic, MicOff, Utensils, Check, Plus, AlertCircle, RefreshCw, Trash2, ArrowRight } from 'lucide-react';
import { MealCategory, MealEntry } from '../types';
import { triggerHaptic } from '../utils/bluetooth';

interface MealLoggerProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveMeal: (meal: MealEntry) => void;
}

const PRESET_IDEAS = [
  '2 boiled eggs with 1 slice whole wheat bread & green tea',
  '1 plate chicken biryani with cucumber raita',
  '1 bowl cooked oatmeal with 1 sliced banana & walnuts',
  'Grilled salmon fillet 150g with broccoli & brown rice',
  'Paneer/Tofu salad bowl with quinoa & olive oil dressing',
  'Greek yogurt 150g with wild blueberries & honey',
];

export const MealLogger: React.FC<MealLoggerProps> = ({ isOpen, onClose, onSaveMeal }) => {
  const [mealText, setMealText] = useState('');
  const [category, setCategory] = useState<MealCategory>('lunch');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  // Speech-to-Text for Android
  const toggleSpeechRecognition = () => {
    triggerHaptic('light');
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Speech recognition is not supported on this browser. Try Chrome on Android.');
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setMealText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setIsListening(false);
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch (e) {
      console.error('Speech recognition error', e);
      setIsListening(false);
    }
  };

  const handleAnalyze = async () => {
    if (!mealText.trim()) {
      setErrorMsg('Please describe what you ate first.');
      return;
    }
    setErrorMsg(null);
    setIsAnalyzing(true);
    triggerHaptic('medium');

    try {
      const res = await fetch('/api/analyze-meal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mealText,
          mealType: category,
        }),
      });

      if (!res.ok) throw new Error('Analysis request failed');
      const data = await res.json();
      setAnalysisResult(data);
      triggerHaptic('success');
    } catch (err: any) {
      console.error(err);
      setErrorMsg('Failed to analyze meal. Please check network connection.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleConfirmAdd = () => {
    if (!analysisResult) return;
    triggerHaptic('success');

    const now = new Date();
    const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newMeal: MealEntry = {
      id: `meal-${Date.now()}`,
      timestamp: now.toISOString(),
      timeString,
      category,
      rawText: mealText,
      mealName: analysisResult.mealName || mealText,
      totalCalories: analysisResult.totalCalories,
      protein: analysisResult.protein,
      carbs: analysisResult.carbs,
      fat: analysisResult.fat,
      fiber: analysisResult.fiber || 0,
      items: (analysisResult.items || []).map((it: any, idx: number) => ({
        id: `item-${idx}`,
        name: it.name,
        portion: it.portion,
        calories: it.calories,
        protein: it.protein,
        carbs: it.carbs,
        fat: it.fat,
        fiber: it.fiber,
      })),
      healthTip: analysisResult.healthTip,
      glycemicIndex: analysisResult.glycemicIndex,
    };

    onSaveMeal(newMeal);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-800 p-5 sm:p-6 shadow-2xl text-slate-100 my-6 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 font-bold shadow-md shadow-emerald-500/20">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Log Today&apos;s Eating</h3>
              <p className="text-xs text-slate-400">Describe what you ate in natural language</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Meal Category Selector */}
        <div className="mt-4">
          <label className="block text-slate-400 font-medium text-xs mb-1.5">Meal Slot</label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {(
              [
                ['breakfast', 'Breakfast'],
                ['morning_snack', 'Snack 1'],
                ['lunch', 'Lunch'],
                ['evening_snack', 'Snack 2'],
                ['dinner', 'Dinner'],
                ['late_snack', 'Late'],
              ] as [MealCategory, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setCategory(key);
                }}
                className={`py-1.5 px-2 rounded-xl text-center text-xs font-semibold transition ${
                  category === key
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Text Area & Voice Input */}
        <div className="mt-4">
          <div className="flex justify-between items-center mb-1.5">
            <label className="text-slate-300 font-medium text-xs">What did you eat?</label>
            <button
              onClick={toggleSpeechRecognition}
              className={`flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border transition ${
                isListening
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
              }`}
            >
              {isListening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
              <span>{isListening ? 'Listening...' : 'Voice Dictate'}</span>
            </button>
          </div>

          <div className="relative">
            <textarea
              rows={3}
              value={mealText}
              onChange={(e) => setMealText(e.target.value)}
              placeholder="e.g. 2 scrambled eggs with 1 slice sourdough toast, 1 tsp butter, and 1 cup black coffee"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950/80 border border-slate-700 text-white text-xs sm:text-sm placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Preset quick ideas */}
          <div className="mt-2">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider block mb-1">Quick Suggestions:</span>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_IDEAS.slice(0, 4).map((idea, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setMealText(idea);
                  }}
                  className="text-[11px] bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 px-2 py-1 rounded-lg border border-slate-700/60 truncate max-w-[240px] text-left transition"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 flex items-center gap-2 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Calculate Button */}
        <div className="mt-4">
          <button
            onClick={handleAnalyze}
            disabled={isAnalyzing || !mealText.trim()}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 font-bold text-slate-950 text-xs sm:text-sm shadow-lg shadow-emerald-500/20 hover:brightness-110 active:scale-95 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isAnalyzing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>AI Calculating Calories & Nutrients...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Calculate Calories & Breakdown</span>
              </>
            )}
          </button>
        </div>

        {/* AI Calculation Results Box */}
        {analysisResult && (
          <div className="mt-5 p-4 rounded-2xl bg-slate-950 border border-emerald-500/40 shadow-xl space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div>
                <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">Analysis Result</span>
                <h4 className="text-sm font-bold text-white">{analysisResult.mealName}</h4>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black text-white font-mono">{analysisResult.totalCalories}</span>
                <span className="text-xs text-slate-400 ml-1">kcal</span>
              </div>
            </div>

            {/* Macros pill */}
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Protein</span>
                <span className="font-bold text-sky-400">{Math.round(analysisResult.protein)}g</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Carbs</span>
                <span className="font-bold text-amber-400">{Math.round(analysisResult.carbs)}g</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Fat</span>
                <span className="font-bold text-rose-400">{Math.round(analysisResult.fat)}g</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Fiber</span>
                <span className="font-bold text-emerald-400">{Math.round(analysisResult.fiber || 0)}g</span>
              </div>
            </div>

            {/* Food items breakdown */}
            {analysisResult.items && analysisResult.items.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] text-slate-400 font-semibold block">Recognized Items:</span>
                {analysisResult.items.map((item: any, i: number) => (
                  <div key={i} className="flex justify-between items-center text-xs p-1.5 rounded-lg bg-slate-900/60">
                    <span className="text-slate-200">
                      {item.name} <span className="text-slate-500">({item.portion})</span>
                    </span>
                    <span className="font-mono text-emerald-300 font-semibold">{item.calories} kcal</span>
                  </div>
                ))}
              </div>
            )}

            {/* Health tip */}
            {analysisResult.healthTip && (
              <p className="text-[11px] text-slate-300 italic p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                💡 {analysisResult.healthTip}
              </p>
            )}

            {/* Confirm button */}
            <button
              onClick={handleConfirmAdd}
              className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500 font-bold text-slate-950 text-xs sm:text-sm hover:bg-emerald-400 active:scale-95 transition"
            >
              <Check className="w-4 h-4" />
              <span>Add to Today&apos;s Food Diary</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
