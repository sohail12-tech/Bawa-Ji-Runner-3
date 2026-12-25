import { useEffect, useState } from 'react';

interface HussainSplashProps {
  onComplete: () => void;
}

export function HussainSplash({ onComplete }: HussainSplashProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setExiting(true), 8000);
    const doneTimer = window.setTimeout(() => onComplete(), 8400);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const handleSkip = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => onComplete(), 260);
  };

  return (
    <div
      onClick={handleSkip}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060E0A] overflow-hidden cursor-pointer select-none ${
        exiting ? 'splash-exit-anim' : ''
      }`}
    >
      {/* Subtle warm radial spotlight behind logo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(245,166,35,0.22) 0%, rgba(13,92,58,0.18) 32%, rgba(6,14,10,0.96) 72%)',
        }}
      />

      {/* Pakistani truck-art top & bottom edge accents */}
      <div className="absolute top-0 inset-x-0 h-1.5 pk-truck-stripe" />
      <div className="absolute bottom-0 inset-x-0 h-1.5 pk-truck-stripe" />

      {/* Center Hussain Logo Showcase */}
      <div className="relative flex flex-col items-center px-6 text-center">
        <div className="splash-logo-anim rounded-3xl p-2 bg-[#0D1A14] border-2 border-[#F5A623]/80 shadow-[0_0_55px_rgba(245,166,35,0.34),0_20px_50px_rgba(0,0,0,0.85)]">
          <img
            src="/assets/aistudio/file_000000001c1461f68b974c07f9883877_3a011969.png"
            alt="Husain Gaming Logo"
            referrerPolicy="no-referrer"
            className="h-36 w-36 sm:h-44 sm:w-44 rounded-2xl object-contain"
          />
        </div>

        <div className="splash-text-anim mt-5 font-display text-sm sm:text-base font-bold uppercase text-[#F5A623]">
          HUSAIN GAMING
        </div>

        <div className="splash-text-anim mt-1 font-urdu text-2xl sm:text-3xl leading-[1.7] text-[#F7F3EA]">
          باوا جی رنر
        </div>

        <h1 className="splash-text-anim -mt-1 font-display text-4xl sm:text-5xl font-extrabold tracking-wider text-[#F7F3EA] drop-shadow-[0_4px_14px_rgba(0,0,0,0.8)]">
          BAWA JI RUNNER
        </h1>

        {/* Sleek golden loading sweep bar */}
        <div className="mt-6 h-1.5 w-56 sm:w-64 overflow-hidden rounded-full bg-white/10 border border-[#F5A623]/25">
          <div className="splash-progress-anim h-full w-full rounded-full bg-gradient-to-r from-[#0D5C3A] via-[#F5A623] to-[#FFE082]" />
        </div>

        <div className="mt-3 text-[11px] font-medium tracking-widest uppercase text-[#9FB0A7]">
          Tap to enter lobby
        </div>
      </div>
    </div>
  );
}
