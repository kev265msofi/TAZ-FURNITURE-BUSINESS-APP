import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { HERO_WORKSHOP_IMAGE } from '../types';
import { signInWithGoogle } from '../lib/firebase';
import { TazLogoMark } from './ui/Primitives';

export function AuthScreen() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled or failed.';
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F8] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      <div className="lg:col-span-7 relative min-h-[320px] lg:min-h-screen overflow-hidden bg-[#1E2422]">
        <img
          src={HERO_WORKSHOP_IMAGE}
          alt="Taz Furniture woodworking workshop bench in afternoon daylight"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15" />
        <div className="relative z-10 h-full flex flex-col justify-between p-8 lg:p-12 text-white">
          <div className="flex items-center gap-3">
            <TazLogoMark className="w-7 h-7 text-white" />
            <span className="font-display text-lg font-semibold tracking-tight">Taz Furniture</span>
          </div>
          <div className="max-w-xl">
            <h1
              className="text-3xl lg:text-5xl font-semibold tracking-tight leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              Workshop floor to showroom ledger, in real time.
            </h1>
            <p className="mt-4 text-sm lg:text-base text-white/85 leading-relaxed max-w-lg">
              Manage custom furniture orders, timber and upholstery stock, delivery schedules,
              material and labour job costs, and monthly profit and loss in one workspace.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-6 pt-6 border-t border-white/20 text-xs">
              <div>
                <div className="font-mono text-base font-medium text-white tabular-nums">Sales</div>
                <div className="mt-1 text-white/75">Quotes, deposits &amp; orders</div>
              </div>
              <div>
                <div className="font-mono text-base font-medium text-white tabular-nums">Workshop</div>
                <div className="mt-1 text-white/75">Build stages &amp; cost logs</div>
              </div>
              <div>
                <div className="font-mono text-base font-medium text-white tabular-nums">P&amp;L</div>
                <div className="mt-1 text-white/75">Materials, labour &amp; margin</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 flex items-center justify-center p-8 lg:p-16 bg-white border-t lg:border-t-0 lg:border-l border-[#E5E7EB]">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-semibold text-[#111827] tracking-tight">
            Sign in to Taz Furniture
          </h2>
          <p className="mt-2 text-sm text-[#4B5563] leading-relaxed">
            Use your Google account to access the live operations board, inventory counts,
            delivery schedule, and financial reports.
          </p>

          {error && (
            <div className="mt-5 p-3 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            disabled={loading}
            className="mt-7 w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A34] rounded-md hover:bg-[#162B26] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{loading ? 'Connecting account...' : 'Continue with Google'}</span>
            {!loading && <ArrowRight className="w-4 h-4" />}
          </button>

          <p className="mt-6 text-xs text-[#6B7280] leading-relaxed">
            Access is restricted to verified accounts. All orders, inventory adjustments, and
            financial records sync automatically across devices.
          </p>
        </div>
      </div>
    </div>
  );
}
