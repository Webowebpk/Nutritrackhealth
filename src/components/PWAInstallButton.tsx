import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const ANDROID_APK_URL =
  'https://github.com/Webowebpk/Nutritrackhealth/releases/download/1.0/NutriTrack.apk';

export const PWAInstallButton: React.FC<{ className?: string; mini?: boolean }> = ({ className = '', mini = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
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
        className={`flex items-center gap-1.5 rounded-xl font-medium transition active:scale-95 whitespace-nowrap shrink-0 ${
          mini
            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 px-3 py-1.5 text-xs hover:bg-emerald-500/30 min-h-[36px]'
            : 'bg-emerald-500 text-slate-950 px-4 py-2 text-xs font-semibold shadow-md shadow-emerald-950/30 hover:bg-emerald-400 min-h-[40px]'
        } ${className}`}
        title="Install Android App"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl text-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                  <Smartphone className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-white">Install NutriTrack App</h3>
              </div>
              <button
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs text-slate-300">
              {!isIOS && (
                <a
                  href={ANDROID_APK_URL}
                  download="NutriTrack.apk"
                  rel="noopener noreferrer"
                  className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm shadow-md transition"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Android App (.apk)</span>
                </a>
              )}

              {isIOS ? (
                <div className="space-y-2">
                  <p className="text-slate-200 font-medium">To install on iPhone / iPad:</p>
                  <ol className="list-decimal pl-4 space-y-1.5 text-slate-300">
                    <li>Tap the <strong>Share</strong> button in Safari toolbar.</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    <li>Open from your home screen in full screen.</li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <p className="text-slate-200 font-medium">Or install directly via Chrome:</p>
                  <ol className="list-decimal pl-4 space-y-1.5 text-slate-300">
                    <li>Tap the <strong>three dots menu (⋮)</strong> in Chrome.</li>
                    <li>Select <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                    <li>It installs with the NutriTrack icon in full screen.</li>
                  </ol>
                  <p className="text-[11px] text-slate-400 pt-1">
                    If installing the downloaded <strong className="text-slate-300">.apk</strong>, allow &ldquo;Install unknown apps&rdquo; once when Android prompts.
                  </p>
                </div>
              )}
            </div>

            <button
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[42px] rounded-xl bg-slate-800 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};
