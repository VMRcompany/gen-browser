import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Plus, X, Globe } from "lucide-react";
import { Tab } from "../types";

interface TabBarProps {
  tabs: Tab[];
  activeTabId: string;
  onSwitchTab: (id: string) => void;
  onCloseTab: (id: string, event: React.MouseEvent) => void;
  onAddTab: () => void;
}

export default function TabBar({
  tabs,
  activeTabId,
  onSwitchTab,
  onCloseTab,
  onAddTab,
}: TabBarProps) {
  return (
    <div className="flex items-center gap-1.5 px-4 bg-slate-300 border-b border-slate-300 overflow-hidden pt-2 select-none">
      {/* OS Decor window circles */}
      <div className="flex gap-1.5 mr-3 flex-shrink-0">
        <div className="w-3 h-3 rounded-full bg-rose-400 border border-rose-500/20"></div>
        <div className="w-3 h-3 rounded-full bg-amber-400 border border-amber-500/20"></div>
        <div className="w-3 h-3 rounded-full bg-emerald-400 border border-emerald-500/20"></div>
      </div>

      {/* Tabs list with AnimatePresence */}
      <div className="flex-1 flex gap-1.5 overflow-x-auto no-scrollbar scroll-smooth items-end">
        <AnimatePresence mode="popLayout" initial={false}>
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            const domain = tab.url.startsWith("http") ? tab.url.split("/")[2] : "";
            const tabFavicon = domain 
              ? `https://www.google.com/s2/favicons?sz=32&domain=${domain}`
              : null;

            return (
              <motion.div
                key={tab.id}
                layout
                initial={{ opacity: 0, scale: 0.8, y: 10, width: 0 }}
                animate={{ opacity: 1, scale: 1, y: 0, width: 156 }}
                exit={{ opacity: 0, scale: 0.7, y: 15, width: 0 }}
                transition={{ 
                  type: "spring", 
                  stiffness: 350, 
                  damping: 26,
                  layout: { duration: 0.18 }
                }}
                onClick={() => onSwitchTab(tab.id)}
                className={`relative group h-[34px] px-3.5 pb-1 rounded-t-xl text-xs font-medium cursor-pointer border-t border-x flex items-center justify-between gap-2 flex-shrink-0 select-none transition-colors ${
                  isActive
                    ? "bg-white border-slate-300 text-slate-800 shadow-[0_-2px_4px_rgba(0,0,0,0.02)] z-10"
                    : "bg-slate-100 hover:bg-slate-200/80 border-transparent text-slate-500"
                }`}
              >
                {/* Favicon & Title */}
                <div className="flex items-center gap-2 overflow-hidden flex-1 select-none pointer-events-none">
                  {tabFavicon ? (
                    <img 
                      src={tabFavicon} 
                      alt=""
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="%2364748B"><path d="M0 6a6 6 0 1 1 12 0A6 6 0 0 1 0 6H0z"/></svg>';
                      }}
                      className="w-3.5 h-3.5 flex-shrink-0 object-contain rounded-sm"
                    />
                  ) : (
                    <Globe className="w-3.5 h-3.5 flex-shrink-0 text-slate-400" />
                  )}
                  <span className="truncate select-none">{tab.title}</span>
                </div>

                {/* Close Button */}
                <motion.button
                  whileHover={{ scale: 1.1, backgroundColor: "rgba(226, 232, 240, 0.9)" }}
                  whileTap={{ scale: 0.9 }}
                  onClick={(e) => onCloseTab(tab.id, e)}
                  className={`p-0.5 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 transition-opacity ${
                    isActive ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                  }`}
                >
                  <X className="w-3 h-3" />
                </motion.button>

                {/* Elegant active tab underline accent */}
                {isActive && (
                  <motion.div 
                    layoutId="activeTabUnder"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-600 rounded-t-full"
                  />
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Speed Dial / Add Tab buttons */}
      <motion.button
        whileHover={{ scale: 1.05, backgroundColor: "rgba(255, 255, 255, 0.8)" }}
        whileTap={{ scale: 0.95 }}
        onClick={onAddTab}
        className="p-1.5 mb-1 bg-white/40 border border-slate-400/25 hover:border-slate-400/40 rounded-lg hover:text-slate-800 text-slate-600 transition-colors cursor-pointer"
        title="Открыть новую вкладку"
      >
        <Plus className="w-4 h-4" />
      </motion.button>
    </div>
  );
}
