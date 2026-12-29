import React from 'react';
import { Play, CheckCircle2, X, Sparkles, Download } from 'lucide-react';
import { ANDROID_APK_URL } from './PWAInstallButton';

export const AndroidGuideModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 shadow-2xl text-slate-100 my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-500/25">
              <Play className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-1.5">
                Google Play Store Deployment
                <span className="text-[10px] uppercase tracking-wider font-extrabold bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/30">
                  Android TWA
                </span>
              </h3>
              <p className="text-xs text-slate-400">How to package and publish this app as a native Android APK / AAB</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs text-slate-300">
          <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="flex-1 space-y-2.5">
              <div>
                <p className="font-semibold text-emerald-300 text-sm">PWA &amp; Trusted Web Activity (TWA) Ready</p>
                <p className="text-slate-300 mt-1 leading-relaxed">
                  Direct Android APK is live! Download it below or install directly from your browser.
                </p>
              </div>
              <a
                href={ANDROID_APK_URL}
                download="NutriTrack.apk"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download NutriTrack.apk (v1.0.0)</span>
              </a>
            </div>
          </div>

          <div>
            <h4 className="font-bold text-white text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-slate-800 text-emerald-400 inline-flex items-center justify-center text-[11px] font-mono">1</span>
              One-Click Packaging (PWABuilder)
            </h4>
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
              <p>1. Go to <strong className="text-white">PWABuilder.com</strong> (by Microsoft & Google Play team).</p>
              <p>2. Paste your live deployment URL.</p>
              <p>3. Click <strong className="text-emerald-400">Package for Google Play</strong> & download your signed <code className="bg-slate-800 text-amber-300 px-1 py-0.5 rounded text-[11px]">.aab</code> (Android App Bundle).</p>
            </div>
          </div>

          <div>
            <h4 className="font-bold text-white text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-slate-800 text-emerald-400 inline-flex items-center justify-center text-[11px] font-mono">2</span>
              Command Line (Google Bubblewrap CLI)
            </h4>
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 font-mono text-[11px] text-slate-300 space-y-1 overflow-x-auto">
              <div className="text-slate-500"># Install Google's official TWA CLI</div>
              <div className="text-emerald-400">npm install -g @bubblewrap/cli</div>
              <div className="text-slate-500 mt-2"># Initialize project with your URL</div>
              <div className="text-emerald-400">bubblewrap init --manifest=https://YOUR_URL/manifest.webmanifest</div>
              <div className="text-slate-500 mt-2"># Build signed Android App Bundle</div>
              <div className="text-emerald-400">bubblewrap build</div>
            </div>
          </div>

          <div>
            <h4 className="font-bold text-white text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-slate-800 text-emerald-400 inline-flex items-center justify-center text-[11px] font-mono">3</span>
              Google Play Console Upload
            </h4>
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5">
              <div className="flex items-center gap-2 text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Upload generated <code>app-release-bundle.aab</code> under Production / Testing</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Set store listing graphics, health & fitness category, and privacy policy</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Publish to billions of Android devices globally!</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-500 font-bold text-slate-950 hover:bg-emerald-400 transition"
          >
            Got It, Close Guide
          </button>
        </div>
      </div>
    </div>
  );
};
