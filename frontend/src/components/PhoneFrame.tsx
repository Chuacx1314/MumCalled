import React from "react";
import { Wifi, BatteryMedium, Signal } from "lucide-react";

interface PhoneFrameProps {
  children: React.ReactNode;
}

export const PhoneFrame: React.FC<PhoneFrameProps> = ({ children }) => {
  // Current real-time clock
  const [time, setTime] = React.useState("12:45");

  React.useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })
      );
    };
    updateTime();
    const timer = setInterval(updateTime, 30000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative mx-auto my-4 flex h-[760px] w-[375px] flex-col overflow-hidden rounded-[48px] border-[10px] border-[#20272b] bg-[#121b22] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.08)]">
      {/* Top Phone Speaker & Dynamic Island */}
      <div className="pointer-events-none absolute top-3 left-1/2 z-50 flex -translate-x-1/2 items-center justify-center">
        <div className="flex h-5 w-28 items-center justify-between rounded-full bg-black px-3 py-1 shadow-inner">
          <div className="h-2.5 w-2.5 rounded-full bg-[#111827] ring-1 ring-[#374151]" />
          <div className="h-1.5 w-10 rounded-full bg-[#1f2937]" />
        </div>
      </div>

      {/* Top Status Bar */}
      <div className="relative z-40 flex h-10 w-full shrink-0 items-center justify-between px-7 pt-1 text-xs font-semibold text-gray-200">
        <span>{time}</span>
        <div className="flex items-center space-x-1.5 opacity-90">
          <Signal className="h-3.5 w-3.5" />
          <span className="text-[10px]">5G</span>
          <Wifi className="h-3.5 w-3.5" />
          <div className="flex items-center space-x-0.5">
            <span className="text-[10px]">87%</span>
            <BatteryMedium className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* Screen Viewport */}
      <div className="relative flex flex-1 flex-col overflow-hidden bg-[#121b22]">
        {children}
      </div>

      {/* Bottom Home Indicator Bar */}
      <div className="pointer-events-none relative z-40 flex h-5 w-full shrink-0 items-center justify-center bg-transparent pb-1">
        <div className="h-1 w-32 rounded-full bg-white/40" />
      </div>
    </div>
  );
};
