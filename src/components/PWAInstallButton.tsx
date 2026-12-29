import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ className?: string; mini?: boolean }> = ({ className = '', mini = false }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // If already installed as standalone PWA, hide
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        onClick={handleClick}
        className={`flex items-center gap-1.5 rounded-full font-medium transition active:scale-95 ${
          mini
            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-1 text-xs hover:bg-emerald-500/30'
            : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 px-3 py-1.5 text-xs font-semibold shadow-md shadow-emerald-500/20 hover:brightness-110'
        } ${className}`}
        title="Install Android App"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl text-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                  <Smartphone className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-white">Install to Android / Device</h3>
              </div>
              <button
                onClick={() => setShowGuide(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-slate-300">
              {isIOS ? (
                <div className="space-y-2">
                  <p className="text-slate-200 font-medium">To install on iPhone / iPad:</p>
                  <ol className="list-decimal pl-4 space-y-1.5 text-slate-300">
                    <li>Tap the <strong>Share</strong> button in Safari toolbar.</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    <li>Enjoy fullscreen offline nutrition tracking!</li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-slate-200 font-medium">To install on Android / Chrome:</p>
                  <ol className="list-decimal pl-4 space-y-1.5 text-slate-300">
                    <li>Tap the <strong>three dots menu (⋮)</strong> in Chrome.</li>
                    <li>Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                    <li>The app will run like a native Android Play Store application.</li>
                  </ol>
                  <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/60 mt-2">
                    <span className="text-[11px] text-emerald-400 font-semibold">Play Store APK Ready:</span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      This app is configured with Web Manifest and Service Worker for instant Google Play packaging via TWA (Trusted Web Activity).
                    </p>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
