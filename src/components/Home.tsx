import { useState } from "react";
import { signOut } from "firebase/auth";
import { LogOut, Settings as SettingsIcon } from "lucide-react";
import DayStart from "@/components/DayStart";
import FocusTimer from "@/components/FocusTimer";
import LogPanel from "@/components/LogPanel";
import RotatingQuote from "@/components/RotatingQuote";
import SettingsDialog from "@/components/SettingsDialog";
import TaskPanel from "@/components/TaskPanel";
import TodayCard from "@/components/TodayCard";
import Trends from "@/components/Trends";
import { auth } from "@/firebase";
import { useTimer } from "@/hooks/timer";
import { useToast } from "@/hooks/toast";
import { useOffline } from "@/hooks/useOffline";

export default function Home() {
  const [showSettings, setShowSettings] = useState(false);
  const offline = useOffline();
  const [signingOut, setSigningOut] = useState(false);
  const { stop } = useTimer();
  const { settled } = useToast();

  const handleSignOut = async () => {
    setSigningOut(true);
    let accepted = false;
    const canLeave = async () => {
      if (accepted || (await settled())) return true;
      accepted = window.confirm("Some changes haven't been saved yet. Sign out and lose them?");
      return accepted;
    };
    // Checked twice, because ending the round is itself a change to save.
    if (await canLeave()) {
      stop();
      if (await canLeave()) await signOut(auth);
    }
    setSigningOut(false);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-4">
      <header className="flex items-center gap-2">
        <h1 className="text-xl font-bold">Commitlite</h1>
        <div className="hidden flex-1 text-center md:block">
          <RotatingQuote />
        </div>
        <div className="ml-auto flex">
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="btn-icon"
            aria-label="Settings"
            title="Settings"
          >
            <SettingsIcon size={18} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            className="btn-icon"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={18} aria-hidden />
          </button>
        </div>
      </header>

      {offline && (
        <p role="status" className="mt-4 rounded-lg bg-cheat-soft px-4 py-3 text-sm text-cheat-ink">
          You're offline. Keep this tab open and your changes will save when you're back.
        </p>
      )}

      <main className="mt-4 space-y-4">
        <DayStart />
        {/* One column with Today last, or two with the timer and Today on the right.
            In this order, tabbing follows the screen either way. */}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
          <TaskPanel />
          <div className="contents lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:block lg:space-y-4">
            <FocusTimer />
            <div className="order-last lg:order-none">
              <TodayCard />
            </div>
          </div>
          <LogPanel />
        </div>
        <Trends />
      </main>

      {showSettings && <SettingsDialog onClose={() => setShowSettings(false)} />}
    </div>
  );
}
