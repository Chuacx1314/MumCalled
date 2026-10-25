import React from "react";
import { Settings, Globe, History, ListChecks, ClipboardList } from "lucide-react";
import {
  WdsChatFilled,
  WdsPersonFilled,
} from "./WhatsAppIcons";

export type NavTabType = "chats" | "scenarios" | "browser" | "sandbox" | "debrief" | "past_calls";

interface NavigationRailProps {
  activeTab: NavTabType;
  onSelectTab: (tab: NavTabType) => void;
  onOpenSettings: () => void;
  onOpenJudgeTour?: () => void;
  onOpenDebug?: () => void;
  language?: string;
  onToggleLanguage?: () => void;
  unreadCount?: number;
  hasActiveCall?: boolean;
}

export const NavigationRail: React.FC<NavigationRailProps> = ({
  activeTab,
  onSelectTab,
  onOpenSettings,
  onOpenJudgeTour: _onOpenJudgeTour,
  onOpenDebug,
  unreadCount = 1,
  hasActiveCall = false,
}) => {
  const clickCountRef = React.useRef(0);
  const clickTimerRef = React.useRef<any>(null);
  const [clickFeedback, setClickFeedback] = React.useState(false);

  const handleAvatarClick = () => {
    clickCountRef.current += 1;
    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
    }

    if (clickCountRef.current >= 5) {
      clickCountRef.current = 0;
      setClickFeedback(true);
      setTimeout(() => setClickFeedback(false), 1200);
      onOpenDebug?.();
    } else {
      clickTimerRef.current = setTimeout(() => {
        clickCountRef.current = 0;
      }, 1500);
    }
  };
  return (
    <aside className="w-16 shrink-0 h-full bg-[#1d1f1f] border-r border-[#2a3942]/60 flex flex-col items-center justify-between py-3 select-none z-20">
      {/* Top Navigation Group */}
      <div className="flex flex-col items-center space-y-2 w-full">
        {/* Chats Tab */}
        <div className="relative w-full flex justify-center">
          {activeTab === "chats" && (
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#00a884] rounded-r-md" />
          )}
          <button
            onClick={() => onSelectTab("chats")}
            className={`relative p-2.5 rounded-full transition cursor-pointer group ${
              activeTab === "chats"
                ? "bg-[#2a3942] text-[#00a884]"
                : "text-[#8696a0] hover:bg-white/5 hover:text-[#d1d7db]"
            }`}
            title="Chats"
            aria-label="Chats"
          >
            <WdsChatFilled size={24} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-[#00a884] text-[10px] font-bold text-black ring-2 ring-[#1d1f1f]">
                {unreadCount}
              </span>
            )}
            {hasActiveCall && (
              <span className="absolute bottom-1 right-1 flex h-2 w-2 rounded-full bg-[#8cc7ad]" />
            )}
          </button>
        </div>

        {/* Status / Mission Hub */}
        <div className="relative w-full flex justify-center">
          {activeTab === "scenarios" && (
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#00a884] rounded-r-md" />
          )}
          <button
            onClick={() => onSelectTab("scenarios")}
            className={`relative p-2.5 rounded-full transition cursor-pointer group ${
              activeTab === "scenarios"
                ? "bg-[#2a3942] text-[#00a884]"
                : "text-[#8696a0] hover:bg-white/5 hover:text-[#d1d7db]"
            }`}
            title="Mission Briefing Hub"
            aria-label="Mission Briefing Hub"
          >
            <ListChecks className="h-6 w-6 stroke-[1.8]" />
            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00a884]"></span>
            </span>
          </button>
        </div>

        {/* Training Browser Tab */}
        <div className="relative w-full flex justify-center">
          {activeTab === "browser" && (
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#00a884] rounded-r-md" />
          )}
          <button
            onClick={() => onSelectTab("browser")}
            className={`relative p-2.5 rounded-full transition cursor-pointer group ${
              activeTab === "browser"
                ? "bg-[#2a3942] text-[#00a884]"
                : "text-[#8696a0] hover:bg-white/5 hover:text-[#d1d7db]"
            }`}
            title="Training Browser (Training copy)"
            aria-label="Training Browser (Training copy)"
          >
            <Globe className="h-6 w-6 stroke-[1.8]" />
          </button>
        </div>


        {/* Past Calls & Skill Mastery */}
        <div className="relative w-full flex justify-center">
          {activeTab === "past_calls" && (
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#00a884] rounded-r-md" />
          )}
          <button
            onClick={() => onSelectTab("past_calls")}
            className={`relative p-2.5 rounded-full transition cursor-pointer group ${
              activeTab === "past_calls"
                ? "bg-[#2a3942] text-[#00a884]"
                : "text-[#8696a0] hover:bg-white/5 hover:text-[#d1d7db]"
            }`}
            title="Past calls"
            aria-label="Past calls"
          >
            <History className="h-6 w-6 stroke-[1.8]" />
          </button>
        </div>

        {/* Channels / Tactical Debrief */}
        <div className="relative w-full flex justify-center">
          {activeTab === "debrief" && (
            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-[#00a884] rounded-r-md" />
          )}
          <button
            onClick={() => onSelectTab("debrief")}
            className={`relative p-2.5 rounded-full transition cursor-pointer group ${
              activeTab === "debrief"
                ? "bg-[#2a3942] text-[#00a884]"
                : "text-[#8696a0] hover:bg-white/5 hover:text-[#d1d7db]"
            }`}
            title="Tactical Debrief"
            aria-label="Tactical Debrief"
          >
            <ClipboardList className="h-6 w-6 stroke-[1.8]" />
          </button>
        </div>
      </div>

      {/* Bottom Group: Settings & Profile */}
      <div className="flex flex-col items-center space-y-3 w-full">
        {/* Settings */}
        <button
          onClick={onOpenSettings}
          className="p-2.5 rounded-full text-[#8696a0] hover:bg-white/5 hover:text-[#d1d7db] transition cursor-pointer"
          title="Settings"
          aria-label="Settings"
        >
          <Settings className="h-6 w-6 stroke-[1.8]" />
        </button>

        {/* User Profile (Easter Egg: 5 rapid clicks triggers Debug Panel) */}
        <div className="relative flex items-center justify-center pt-2 border-t border-white/10 w-full">
          <button
            type="button"
            onClick={handleAvatarClick}
            className={`h-10 w-10 rounded-full bg-[#374151] flex items-center justify-center text-gray-300 ring-1 ring-white/10 overflow-hidden cursor-pointer transition active:scale-90 ${
              clickFeedback
                ? "ring-2 ring-[#00a884] bg-[#00a884]/30 scale-110 shadow-[0_0_15px_rgba(0,168,132,0.5)]"
                : "hover:ring-white/30"
            }`}
            title="You • Online"
            aria-label="You • Online"
          >
            <WdsPersonFilled size={20} className={clickFeedback ? "text-[#25D366]" : "text-gray-300"} />
          </button>
          <span
            className={`absolute bottom-0.5 right-3 h-2.5 w-2.5 rounded-full ring-2 ring-[#1d1f1f] ${
              clickFeedback ? "bg-[#00a884] animate-ping" : "bg-[#25D366]"
            }`}
          />
        </div>
      </div>
    </aside>
  );
};
