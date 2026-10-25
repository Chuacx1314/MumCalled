import React from "react";
import { X, Heart, PhoneCall, Download } from "lucide-react";
import {
  WhatsAppWordmark,
  WdsNewChatFilled,
  WdsMoreVert,
  WdsSearch,
  WdsPersonFilled,
  WdsLock,
  WdsReadCheck,
} from "./WhatsAppIcons";

export interface Conversation {
  id: string;
  name: string;
  avatarIcon: React.ReactNode;
  phone: string;
  lastMessage: string;
  time: string;
  unreadCount?: number;
  isVerified?: boolean;
  lastSender?: "user" | "mum";
}

interface SidebarProps {
  conversations: Conversation[];
  activeId: string;
  onSelect: (id: string) => void;
  isCallRinging?: boolean;
  isCallActive?: boolean;
  isTyping?: boolean;
  callDuration?: string;
  className?: string;
  onOpenSettings?: () => void;
  onStartCall?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeId,
  onSelect,
  isCallRinging,
  isCallActive,
  isTyping = false,
  callDuration = "00:00",
  className = "",
  onOpenSettings,
  onStartCall,
}) => {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [activeFilter, setActiveFilter] = React.useState<"all" | "unread" | "favorites" | "groups">("all");

  const unreadChatCount = conversations.filter((c) => (c.unreadCount || 0) > 0).length;

  const filteredConversations = conversations.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.lastMessage.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.phone.includes(searchQuery);

    if (!matchesSearch) return false;
    if (activeFilter === "unread") return (c.unreadCount || 0) > 0;
    return true;
  });

  return (
    <div
      className={`flex h-full w-full md:w-[380px] lg:w-[420px] shrink-0 flex-col border-r border-[#222d34]/70 bg-[#111b21] text-[#e9edef] select-none ${className}`}
    >
      {/* 1. Official WhatsApp Top Header (64px) */}
      <div className="flex h-16 items-center justify-between px-4 py-2 bg-[#111b21]">
        <div className="text-white flex items-center">
          <WhatsAppWordmark size={24} className="text-white" />
        </div>
        <div className="flex items-center space-x-1.5 text-[#aebac1]">
          {/* New Chat Button */}
          <button
            onClick={onStartCall}
            title="Start call"
            aria-label="Start call"
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/5 hover:text-white transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#00a884]"
          >
            <WdsNewChatFilled size={20} />
          </button>
          {/* Menu Button */}
          <button
            onClick={onOpenSettings}
            title="Settings"
            aria-label="Settings"
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/5 hover:text-white transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#00a884]"
          >
            <WdsMoreVert size={20} />
          </button>
        </div>
      </div>

      {/* 2. Official Pill Search Bar */}
      <div className="px-3 pb-2 pt-1 bg-[#111b21]">
        <div className="flex items-center space-x-2.5 rounded-full bg-[#202c33] px-3.5 py-1.5 text-xs text-[#aebac1] focus-within:ring-1 focus-within:ring-[#00a884] focus-within:bg-[#111b21] transition">
          <WdsSearch size={16} className="text-[#8696a0] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setSearchQuery("");
            }}
            placeholder="Search"
            aria-label="Search chats"
            className="w-full bg-transparent text-[13px] text-white placeholder-[#8696a0] outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="-my-1.5 -mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#8696a0] hover:text-white transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#00a884]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 3. Official Category Filter Chips (Exact WDS tokens) */}
      <div className="flex items-center space-x-2 px-3 py-1.5 overflow-x-auto no-scrollbar border-b border-[#222d34]/40">
        <button
          onClick={() => {
            setActiveFilter("all");
            setSearchQuery("");
          }}
          aria-pressed={activeFilter === "all"}
          className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition cursor-pointer shrink-0 ${
            activeFilter === "all"
              ? "bg-[rgba(0,168,132,0.16)] text-[#e9edef]"
              : "bg-transparent text-[rgba(255,255,255,0.6)] hover:bg-[#202c33]"
          }`}
        >
          All
        </button>
        <button
          onClick={() => setActiveFilter("unread")}
          aria-pressed={activeFilter === "unread"}
          className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition cursor-pointer shrink-0 ${
            activeFilter === "unread"
              ? "bg-[rgba(0,168,132,0.16)] text-[#e9edef]"
              : "bg-transparent text-[rgba(255,255,255,0.6)] hover:bg-[#202c33]"
          }`}
        >
          Unread{unreadChatCount > 0 ? ` ${unreadChatCount}` : ""}
        </button>
        <button
          onClick={() => setActiveFilter("favorites")}
          aria-pressed={activeFilter === "favorites"}
          className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition cursor-pointer shrink-0 ${
            activeFilter === "favorites"
              ? "bg-[rgba(0,168,132,0.16)] text-[#e9edef]"
              : "bg-transparent text-[rgba(255,255,255,0.6)] hover:bg-[#202c33]"
          }`}
        >
          Favorites
        </button>
        <button
          onClick={() => setActiveFilter("groups")}
          aria-pressed={activeFilter === "groups"}
          className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition cursor-pointer shrink-0 ${
            activeFilter === "groups"
              ? "bg-[rgba(0,168,132,0.16)] text-[#e9edef]"
              : "bg-transparent text-[rgba(255,255,255,0.6)] hover:bg-[#202c33]"
          }`}
        >
          Groups
        </button>
      </div>

      {/* 4. Conversation Cards List */}
      <div className="flex-1 overflow-y-auto px-2 py-1 space-y-1">
        {filteredConversations.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#8696a0]">
            {activeFilter === "unread" && !searchQuery ? "No unread chats" : "No chats found"}
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const isSelected = conv.id === activeId;
            return (
              <div
                key={conv.id}
                onClick={() => onSelect(conv.id)}
                className={`relative flex items-center space-x-3 rounded-[12px] p-3 cursor-pointer transition ${
                  isSelected
                    ? "bg-[rgba(255,255,255,0.1)] text-white"
                    : "hover:bg-[#202c33]/70 text-gray-300"
                }`}
              >
                {/* Contact Avatar Circle (48px) */}
                <div className="relative shrink-0">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1e293b] text-emerald-300 ring-1 ring-white/10 shadow-sm overflow-hidden">
                    <WdsPersonFilled size={28} className="text-gray-300" />
                  </div>
                  {/* Call indicator badge */}
                  {isCallRinging ? (
                    <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#ea4335] opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-4 w-4 bg-[#ea4335] items-center justify-center text-[8px] text-white font-bold">
                        📞
                      </span>
                    </span>
                  ) : isCallActive ? (
                    <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5 rounded-full bg-[#25D366] ring-2 ring-[#202c33] items-center justify-center">
                      <PhoneCall className="h-2 w-2 text-black animate-pulse" />
                    </span>
                  ) : (
                    <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-[#25D366] ring-2 ring-[#202c33]" />
                  )}
                </div>

                {/* Middle details */}
                <div className="flex flex-1 flex-col min-w-0">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5 min-w-0">
                      <span className="text-[15px] font-semibold text-gray-100 truncate flex items-center">
                        <span>Mum</span>
                        <Heart className="h-3.5 w-3.5 ml-1 fill-[#ea4335] text-[#ea4335] inline" />
                      </span>
                    </div>
                    <span
                      className={`text-[12px] shrink-0 ml-2 ${
                        isCallRinging
                          ? "text-[#ea4335] font-bold animate-pulse"
                          : isTyping
                          ? "text-[#21c063] font-medium"
                          : "text-[#8696a0]"
                      }`}
                    >
                      {isCallRinging ? "Ringing..." : isCallActive ? callDuration : conv.time}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mt-1">
                    <div className="text-[13px] truncate pr-2">
                      {isCallRinging ? (
                        <span className="text-emerald-400 font-semibold flex items-center">
                          <PhoneCall className="h-3 w-3 mr-1 animate-bounce" />
                          Incoming WhatsApp Call...
                        </span>
                      ) : isTyping ? (
                        <span className="text-[#21c063] font-medium tracking-normal animate-pulse">
                          typing…
                        </span>
                      ) : (
                        <span className="text-[#8696a0] flex items-center truncate">
                          {conv.lastSender === "user" && (
                            <WdsReadCheck size={16} className="text-[#53bdeb] mr-1 shrink-0 inline" />
                          )}
                          <span className="truncate">{conv.lastMessage}</span>
                        </span>
                      )}
                    </div>
                    {typeof conv.unreadCount === "number" && conv.unreadCount > 0 && !isTyping ? (
                      <span className="flex h-4.5 min-w-[18px] px-1 items-center justify-center rounded-full bg-[#25D366] text-[10px] font-bold text-black shadow-xs shrink-0">
                        {conv.unreadCount}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 5. Authentic Bottom End-to-End Encryption Notice */}
      <div className="py-2.5 px-4 border-t border-[#222d34]/50 bg-[#111b21] flex items-center justify-center space-x-1.5 text-[11px] text-[#8696a0]">
        <WdsLock size={11} className="text-[#8696a0]" />
        <span>
          Your personal messages are{" "}
          <span className="text-[#25D366] hover:underline cursor-pointer">end-to-end encrypted</span>
        </span>
      </div>

      {/* 6. Authentic WhatsApp Windows App Prompt Banner */}
      <div className="p-3 border-t border-[#222d34]/60 bg-[#111b21]">
        <div className="flex items-center space-x-3 rounded-xl bg-[#202c33]/70 p-2.5 text-xs text-gray-300 border border-white/5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-black">
            <Download className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-gray-200 text-[11px] truncate">
              See more chat history on the app
            </p>
            <p className="text-[10px] text-gray-400 truncate">Get WhatsApp for Windows</p>
          </div>
        </div>
      </div>
    </div>
  );
};
