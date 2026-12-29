import React, { useState } from 'react';
import {
  Mail,
  Lock,
  User as UserIcon,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  LogOut,
  ExternalLink,
  Download,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import firebaseConfig from '../../firebase-applet-config.json';
import { triggerHaptic } from '../utils/bluetooth';
import { ANDROID_APK_URL, PWAInstallButton } from './PWAInstallButton';
import loginBg from '../assets/images/nutritrack_login_bg_1798532941545.jpg';
import appIcon from '../assets/images/nutritrack_icon_clean.png';

function formatAuthError(error: any): string {
  const code = error?.code || '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password. Try again or continue with Google.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Switch to Sign In instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters long.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid Gmail or email address.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a minute before trying again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in your Firebase Console. Use "Continue with Google" right now, or enable Email/Password under Authentication → Sign-in method.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not yet authorized in Firebase Authentication settings.';
  }
  return error?.message || 'Authentication failed. Please try again.';
}

export const AuthScreen: React.FC = () => {
  const {
    user,
    isVerified,
    authLoading,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    sendPasswordReset,
    refreshVerificationStatus,
    signOut,
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showConsoleTip, setShowConsoleTip] = useState(false);

  const handleGoogleLogin = async () => {
    triggerHaptic('medium');
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await signInWithGoogle();
      triggerHaptic('success');
    } catch (err: any) {
      setErrorMsg(formatAuthError(err));
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic('medium');
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      if (mode === 'reset') {
        if (!email.trim()) {
          setErrorMsg('Enter your Gmail / email address to receive a reset link.');
          return;
        }
        await sendPasswordReset(email);
        setInfoMsg(`Password reset email sent to ${email.trim()}. Check your inbox (and spam folder).`);
        return;
      }

      if (mode === 'signup') {
        if (!name.trim()) {
          setErrorMsg('Please enter your name.');
          return;
        }
        await signUpWithEmail(name, email, password);
        triggerHaptic('success');
        setInfoMsg(`Authentication email sent to ${email.trim()}! Open the link in your inbox to verify and unlock your data.`);
      } else {
        await signInWithEmail(email, password);
        triggerHaptic('success');
      }
    } catch (err: any) {
      if (err?.code === 'auth/operation-not-allowed') {
        setShowConsoleTip(true);
      }
      setErrorMsg(formatAuthError(err));
    }
  };

  // Dedicated Email Verification Gate when user signed up with email/password and hasn't clicked link yet
  if (user && !isVerified) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 relative overflow-hidden flex flex-col justify-between">
        {/* Full-bleed nutrition & smartwatch background with CSS gradient fallback */}
        <div className="fixed inset-0 z-0 bg-gradient-to-br from-slate-950 via-emerald-950/35 to-slate-950">
          <img
            src={loginBg}
            alt="Balanced breakfast bowl with avocado, poached egg, berries, water with lime, and a fitness smartwatch"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-left lg:object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/65 to-slate-950/90" />
        </div>

        <div className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-md rounded-3xl bg-slate-950/82 backdrop-blur-xl border border-slate-800/90 p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Mail className="w-7 h-7" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">Verify your email</h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                We sent a verification link to <strong className="text-emerald-300 font-semibold">{user.email}</strong>.
                Open that link in your inbox to unlock your nutrition and watch data.
              </p>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs leading-relaxed">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs leading-relaxed">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>{infoMsg}</span>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                onClick={async () => {
                  setErrorMsg(null);
                  setInfoMsg(null);
                  try {
                    const ok = await refreshVerificationStatus();
                    if (!ok) {
                      setInfoMsg('Email not verified yet. Please click the verification link in your inbox first.');
                    }
                  } catch (err) {
                    setErrorMsg(formatAuthError(err));
                  }
                }}
                disabled={authLoading}
                className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 font-semibold text-slate-950 text-sm flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${authLoading ? 'animate-spin' : ''}`} />
                <span>Continue after verifying</span>
              </button>

              <button
                onClick={async () => {
                  setErrorMsg(null);
                  setInfoMsg(null);
                  try {
                    await resendVerificationEmail();
                    setInfoMsg(`Verification email resent to ${user.email}. Check your inbox and spam folder.`);
                  } catch (err) {
                    setErrorMsg(formatAuthError(err));
                  }
                }}
                disabled={authLoading}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 font-medium text-xs border border-slate-700/80 transition disabled:opacity-50"
              >
                Resend verification email
              </button>

              <button
                onClick={signOut}
                className="w-full min-h-[40px] py-2 text-xs text-slate-300 hover:text-white flex items-center justify-center gap-1.5 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out and use another account</span>
              </button>
            </div>
          </div>
        </div>

        <footer className="relative z-10 px-6 py-4 text-center text-xs text-slate-300/90">
          Developed by <span className="font-semibold text-white">Bilal Mansoor</span>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 relative overflow-hidden flex flex-col">
      {/* Full-bleed nutrition & fitness watch backdrop with gradient fallback */}
      <div className="fixed inset-0 z-0 bg-gradient-to-br from-slate-950 via-emerald-950/35 to-slate-950">
        <img
          src={loginBg}
          alt="Healthy breakfast bowl with avocado, poached egg, spinach, berries, lime water, and a black smartwatch on dark slate"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-left lg:object-center"
        />
        {/* Measured scrims: keep food & watch vibrant on the left while ensuring WCAG AA legibility behind text and form */}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/60 via-slate-950/45 to-slate-950/92" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/25 to-slate-950/45" />
      </div>

      {/* Main Content Grid */}
      <div className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 py-8 lg:py-10 flex flex-col justify-between gap-8">
        {/* Clean single-line brand lockup + install actions */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <img
              src={appIcon}
              alt="NutriTrack app icon"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-cover shadow-lg shadow-emerald-950/50 ring-1 ring-emerald-500/30"
            />
            <span className="text-lg sm:text-xl font-bold tracking-tight text-white">
              Nutri<span className="text-emerald-400">Track</span> Android
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={ANDROID_APK_URL}
              download="NutriTrack.apk"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-900/85 hover:bg-slate-800 text-slate-100 border border-slate-700/80 text-xs font-medium transition whitespace-nowrap shrink-0"
              title="Download NutriTrack Android APK"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Download APK</span>
            </a>
            <PWAInstallButton mini />
          </div>
        </div>

        {/* Two-column desktop hero + auth card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 items-end lg:items-center gap-8 lg:gap-12 my-auto py-4">
          {/* Left Editorial Intro (desktop keeps the bowl & smartwatch open in the frame) */}
          <div className="hidden lg:flex lg:col-span-7 flex-col justify-end min-h-[420px] pr-6">
            <div className="max-w-xl space-y-4">
              <h1
                className="font-bold tracking-tight text-white leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 3.6vw, 3.25rem)', textWrap: 'balance' }}
              >
                Daily nutrition, timed meals, and live watch tracking.
              </h1>
              <p className="text-base text-slate-200/90 leading-relaxed max-w-lg">
                Log what you eat to calculate calories automatically, follow a schedule tailored to your weight goal, and sync walks from your Bluetooth watch.
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-sm text-slate-300">
                <span>Personal calorie targets</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Bluetooth watches</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Private cloud sync</span>
              </div>
            </div>
          </div>

          {/* Mobile compact intro */}
          <div className="lg:hidden text-center space-y-2 max-w-md mx-auto">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white" style={{ textWrap: 'balance' }}>
              Eat smarter and track every calorie.
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
              Meal plans, calorie limits, and live Bluetooth watch sync.
            </p>
          </div>

          {/* Right Auth Surface */}
          <div className="w-full max-w-md mx-auto lg:mx-0 lg:ml-auto lg:col-span-5">
            <div className="rounded-3xl bg-slate-950/82 backdrop-blur-xl border border-slate-700/60 p-6 sm:p-7 shadow-2xl shadow-black/50 space-y-5">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-white tracking-tight">
                  {mode === 'signup'
                    ? 'Create your account'
                    : mode === 'reset'
                    ? 'Reset your password'
                    : 'Sign in to continue'}
                </h2>
                <p className="text-xs text-slate-300/85">
                  {mode === 'signup'
                    ? 'We will send a verification link to your email.'
                    : mode === 'reset'
                    ? 'Enter your email and we will send a reset link.'
                    : 'Access your personal meals, reports, and saved watches.'}
                </p>
              </div>

              {/* Primary CTA: Continue with Google / Gmail */}
              <button
                onClick={handleGoogleLogin}
                disabled={authLoading}
                className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm flex items-center justify-center gap-3 shadow-md active:scale-[0.99] transition disabled:opacity-60 whitespace-nowrap"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                  />
                </svg>
                <span>Continue with Google / Gmail</span>
              </button>

              {/* Divider */}
              <div className="relative flex items-center">
                <div className="flex-grow border-t border-slate-700/70" />
                <span className="shrink mx-3 text-xs text-slate-400">
                  or continue with email
                </span>
                <div className="flex-grow border-t border-slate-700/70" />
              </div>

              {/* Segmented Mode Control */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-900/90 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className={`min-h-[40px] py-2 rounded-lg font-semibold transition whitespace-nowrap ${
                    mode === 'signin'
                      ? 'bg-slate-800 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className={`min-h-[40px] py-2 rounded-lg font-semibold transition whitespace-nowrap ${
                    mode === 'signup'
                      ? 'bg-slate-800 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {/* Email Form */}
              <form onSubmit={handleEmailSubmit} className="space-y-3.5 text-sm">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs text-slate-300 font-medium mb-1.5">Full Name</label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Johnson"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700/80 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-400/30"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs text-slate-300 font-medium mb-1.5">Gmail / Email Address</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700/80 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-400/30"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="text-xs text-slate-300 font-medium">Password</label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('reset');
                            setErrorMsg(null);
                            setInfoMsg(null);
                          }}
                          className="text-xs text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-700/80 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-400/30"
                      />
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs leading-relaxed">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                {showConsoleTip && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 space-y-1.5">
                    <p className="font-semibold">To enable Email/Password verification emails:</p>
                    <ol className="list-decimal pl-4 space-y-0.5 text-amber-200/90">
                      <li>Open Firebase Console → Authentication → Sign-in method</li>
                      <li>Click Add new provider, enable <strong>Email/Password</strong>, and save</li>
                    </ol>
                    <a
                      href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-amber-300 underline font-medium pt-0.5"
                    >
                      Open Firebase Auth Console <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 font-semibold text-slate-950 text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/30 active:scale-[0.99] transition disabled:opacity-50 whitespace-nowrap"
                >
                  {authLoading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>
                        {mode === 'signup'
                          ? 'Send Verification Email'
                          : mode === 'reset'
                          ? 'Send Reset Link'
                          : 'Sign In with Email'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="w-full min-h-[40px] py-1.5 text-center text-xs text-slate-300 hover:text-white transition"
                  >
                    Back to Sign In
                  </button>
                )}
              </form>
            </div>
          </div>
        </div>

        {/* Clean Footer with Developer Credit */}
        <footer className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-4 border-t border-slate-800/70 text-xs text-slate-300/90">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-slate-400">
            <span>Daily calorie planning</span>
            <span aria-hidden="true">·</span>
            <span>Meal schedules</span>
            <span aria-hidden="true">·</span>
            <span>Walk &amp; watch reports</span>
          </div>
          <p>
            Developed by <span className="font-semibold text-white">Bilal Mansoor</span>
          </p>
        </footer>
      </div>
    </div>
  );
};
