import { Download, Smartphone, X } from 'lucide-react';

interface DownloadModalProps {
  onClose: () => void;
}

export function DownloadModal({ onClose }: DownloadModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#08100C]/92 p-3 sm:p-6">
      <div className="flex w-full max-w-xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-[#F5A623]/25 bg-[#0F1E17] shadow-2xl">
        <div className="h-1.5 w-full pk-truck-stripe" />

        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-wide text-[#F7F3EA]">
              Download Game Package
            </h2>
            <p className="text-xs text-[#C8D4CE]">
              Exportable source bundle + Capacitor Android build instructions
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close download modal"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#F7F3EA] hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="pk-scroll flex-1 overflow-y-auto p-5 space-y-4 text-sm text-[#D8E2DC]">
          <div className="rounded-xl border border-[#F5A623]/30 bg-[#162B22] p-4 flex items-start gap-3">
            <Smartphone className="h-6 w-6 text-[#F5A623] shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              Download the complete Bawa Ji Runner project bundle including all source code,
              <span className="text-[#F5A623] font-semibold"> 13 synced voice-over MP3 clips</span>,
              <span className="text-[#F5A623] font-semibold"> 8 Pakistani locations</span>, front-facing
              Husain Gamer track banners, splash intro, and
              <code className="mx-1 text-[#F5A623]">capacitor.config.json</code> for local Android APK builds.
            </div>
          </div>

          <a
            href="/downloads/bawaji-runner-project.zip"
            download="bawaji-runner-project.zip"
            className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#F5A623] px-5 py-3.5 font-display text-xl font-bold tracking-wide text-[#0C1712] hover:bg-[#FFB73B] transition-colors"
          >
            <Download className="h-5 w-5" /> FULL PROJECT DOWNLOAD (ZIP)
          </a>

          <div className="rounded-xl border border-white/10 bg-[#0A140F] p-4 space-y-2">
            <h3 className="font-semibold text-[#F7F3EA] text-sm">
              Build Android APK locally with Capacitor
            </h3>
            <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#B6C4BC] leading-relaxed">
              <li>Extract <code className="text-[#F5A623]">bawaji-runner-project.zip</code> on your computer.</li>
              <li>Run <code className="text-[#F7F3EA]">npm install && npm run build</code>.</li>
              <li>Run <code className="text-[#F7F3EA]">npm install @capacitor/core @capacitor/cli @capacitor/android</code>.</li>
              <li>Run <code className="text-[#F7F3EA]">npx cap add android && npx cap sync android</code>.</li>
              <li>Open Android Studio via <code className="text-[#F7F3EA]">npx cap open android</code> and select Build APK.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
