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
import { useOffline } from "@/hooks/useOffline";

export default function Home() {
  const [showSettings, setShowSettings] = useState(false);
  const offline = useOffline();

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
            onClick={() => void signOut(auth)}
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
        {/* Two columns on wide screens; one on phones, with the timer after the tasks. */}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="contents lg:block lg:space-y-4">
            <TaskPanel />
            <div className="order-1 lg:order-none">
              <LogPanel />
            </div>
          </div>
          <div className="contents lg:block lg:space-y-4">
            <FocusTimer />
            <div className="order-2 lg:order-none">
              <TodayCard />
            </div>
          </div>
        </div>
        <Trends />
      </main>

      {showSettings && <SettingsDialog onClose={() => setShowSettings(false)} />}
    </div>
  );
}
