import React from 'react';
import { Activity, Smartphone, Play, LogOut } from 'lucide-react';
import { UserProfile, WearableDevice } from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import appIcon from '../assets/images/nutritrack_icon_clean.png';

interface HeaderProps {
  profile: UserProfile;
  wearables: WearableDevice[];
  userEmail?: string | null;
  userPhotoUrl?: string | null;
  onSignOut: () => void;
  onOpenProfile: () => void;
  onOpenWearables: () => void;
  onOpenAndroidGuide: () => void;
  isPhoneFrame: boolean;
  onTogglePhoneFrame: () => void;
  bleConnectedName?: string | null;
  bleLiveHeartRate?: number | null;
}

export const Header: React.FC<HeaderProps> = ({
  profile,
  wearables,
  userEmail,
  userPhotoUrl,
  onSignOut,
  onOpenProfile,
  onOpenWearables,
  onOpenAndroidGuide,
  isPhoneFrame,
  onTogglePhoneFrame,
  bleConnectedName,
  bleLiveHeartRate,
}) => {
  const isBleLive = Boolean(bleConnectedName);
  const connectedWearable = wearables.find((w) => w.connected);

  return (
    <header className="sticky top-0 z-40 bg-slate-950/80 backdrop-blur-xl border-b border-slate-800/80 px-4 py-2.5 transition">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
        {/* App Title & Branding */}
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={appIcon}
            alt="NutriTrack app icon"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-xl object-cover shadow-md shadow-emerald-950/40 ring-1 ring-emerald-500/25 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-white">
                Nutri<span className="text-emerald-400">Track</span>
              </span>
              <span className="hidden sm:inline-flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                Android
              </span>
            </div>
            <p className="text-[10px] text-slate-400 truncate max-w-[160px] sm:max-w-[240px]">
              {userEmail ||
                (profile.isConfigured && profile.dailyCalorieBudget > 0
                  ? `${profile.targetWeightLossKg} kg Goal • ${profile.dailyCalorieBudget} kcal`
                  : 'Set your body stats & goal')}
            </p>
          </div>
        </div>

        {/* Center / Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Wearable live chip */}
          <button
            onClick={onOpenWearables}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition ${
              isBleLive
                ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/50'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title={
              isBleLive
                ? `Live connected: ${bleConnectedName}`
                : connectedWearable
                ? `Saved watch: ${connectedWearable.name} (not live via Bluetooth)`
                : 'Pair Watch'
            }
          >
            <Activity className={`w-3.5 h-3.5 ${isBleLive ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
            <span className="hidden sm:inline text-[11px]">
              {isBleLive
                ? bleLiveHeartRate
                  ? `${bleLiveHeartRate} BPM`
                  : 'Watch Live'
                : 'Pair Watch'}
            </span>
          </button>

          {/* Android Play Store packaging info button */}
          <button
            onClick={onOpenAndroidGuide}
            className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-slate-900 border border-slate-800 text-slate-300 hover:text-emerald-400 hover:border-emerald-500/40 transition"
            title="Google Play Store / Android Packaging Guide"
          >
            <Play className="w-3 h-3 fill-current text-emerald-400" />
            <span className="hidden md:inline text-[11px]">Play Store</span>
          </button>

          {/* Device Frame View Toggle (desktop preview) */}
          <button
            onClick={onTogglePhoneFrame}
            className={`hidden lg:flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium border transition ${
              isPhoneFrame
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
            title="Toggle Android Device Frame Simulation"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{isPhoneFrame ? 'Mobile Frame' : 'Full Width'}</span>
          </button>

          {/* PWA Install Button */}
          <PWAInstallButton mini />

          {/* User Profile Button */}
          <button
            onClick={onOpenProfile}
            className="flex items-center gap-1.5 p-1 sm:px-2.5 sm:py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition active:scale-95"
            title="Edit Weight & Calorie Profile"
          >
            {userPhotoUrl ? (
              <img
                src={userPhotoUrl}
                alt={profile.name}
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-full object-cover"
              />
            ) : (
              <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 font-bold text-xs">
                {profile.name.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="text-xs font-medium hidden sm:inline">
              {profile.isConfigured && profile.weightKg > 0 ? `${profile.weightKg} kg` : 'Set Goal'}
            </span>
          </button>

          {/* Sign Out Button */}
          <button
            onClick={onSignOut}
            className="p-1.5 rounded-full bg-slate-900 hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 border border-slate-800 hover:border-rose-500/30 transition"
            title="Sign Out"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
