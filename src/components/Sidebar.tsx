import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Search, Bookmark, Clock, Trash2, Calendar, Clipboard, Check, ChevronRight } from "lucide-react";
import { Bookmark as BookmarkType, HistoryItem } from "../types";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  type: "bookmarks" | "history";
  bookmarks: BookmarkType[];
  history: HistoryItem[];
  onNavigate: (url: string) => void;
  onRemoveBookmark: (id: string) => void;
  onClearHistory: () => void;
  onRemoveHistoryItem: (id: string) => void;
}

export default function Sidebar({
  isOpen,
  onClose,
  type,
  bookmarks,
  history,
  onNavigate,
  onRemoveBookmark,
  onClearHistory,
  onRemoveHistoryItem,
}: SidebarProps) {
  const [filterQuery, setFilterQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopyUrl = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const isBookmarks = type === "bookmarks";

  // Filter lists based on input query
  const filteredBookmarks = bookmarks.filter((b) =>
    b.title.toLowerCase().includes(filterQuery.toLowerCase()) ||
    b.url.toLowerCase().includes(filterQuery.toLowerCase())
  );

  const filteredHistory = history.filter((h) =>
    h.title.toLowerCase().includes(filterQuery.toLowerCase()) ||
    h.url.toLowerCase().includes(filterQuery.toLowerCase())
  );

  return (
    <motion.aside
      initial={{ x: 260, opacity: 0.9 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 260, opacity: 0.9 }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      className="w-68 h-full bg-white border-l border-slate-200 flex flex-col shadow-xl z-20 flex-shrink-0"
    >
      {/* Sidebar Header */}
      <div className="p-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isBookmarks ? (
            <Bookmark className="w-4 h-4 text-amber-500 fill-amber-500" />
          ) : (
            <Clock className="w-4 h-4 text-blue-500" />
          )}
          <h3 className="text-sm font-bold text-slate-700">
            {isBookmarks ? "Диспетчер закладок" : "История просмотров"}
          </h3>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Search bar inside Sidebar */}
      <div className="px-3.5 py-2.5 border-b border-slate-100 bg-slate-50/50">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder={isBookmarks ? "Поиск по закладкам..." : "Поиск по истории..."}
            className="w-full bg-white border border-slate-200 pl-8 pr-3 py-1.5 rounded-lg text-xs focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 transition-all text-slate-700"
          />
        </div>
      </div>

      {/* Main Container List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        <AnimatePresence initial={false}>
          {isBookmarks ? (
            filteredBookmarks.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                Записей не найдено
              </div>
            ) : (
              filteredBookmarks.map((bookmark) => {
                const domain = bookmark.url.split("/")[2] || "";
                return (
                  <motion.div
                    key={bookmark.id}
                    layout
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="p-2 hover:bg-slate-50 rounded-xl border border-slate-100/50 hover:border-slate-200 transition-all cursor-pointer group flex flex-col gap-1 text-left relative"
                    onClick={() => onNavigate(bookmark.url)}
                  >
                    <div className="flex items-center justify-between pr-8">
                      <div className="overflow-hidden flex items-center gap-2">
                        <img
                          src={`https://www.google.com/s2/favicons?sz=32&domain=${domain}`}
                          alt=""
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="%23475569" viewBox="0 0 16 16"><path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8zm7.5-6.923c-.67.204-1.335.82-1.887 1.855A7.97 7.97 0 0 0 5.145 4H7.5V1.077zM4.09 4a9.267 9.267 0 0 1 .64-1.539 6.7 6.7 0 0 1 .597-.933A7.025 7.025 0 0 0 2.255 4H4.09z"/></svg>`;
                          }}
                          className="w-3.5 h-3.5 object-contain rounded"
                        />
                        <span className="text-xs font-semibold text-slate-700 truncate line-clamp-1">{bookmark.title}</span>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono truncate max-w-[200px]">{bookmark.url}</span>

                    {/* Hover controls */}
                    <div className="absolute right-1.5 top-1.5 hidden group-hover:flex items-center gap-1 z-10">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyUrl(bookmark.url, bookmark.id);
                        }}
                        className="p-1 hover:bg-slate-200 rounded text-slate-500 hover:text-slate-700 transition-colors"
                        title="Копировать URL"
                      >
                        {copiedId === bookmark.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Clipboard className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveBookmark(bookmark.id);
                        }}
                        className="p-1 hover:bg-rose-50 rounded text-rose-500 hover:text-rose-600 transition-colors"
                        title="Удалить закладку"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                );
              })
            )
          ) : (
            filteredHistory.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                История пуста
              </div>
            ) : (
              filteredHistory.map((item) => {
                const domain = item.url.split("/")[2] || "";
                return (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="p-2 hover:bg-slate-50 rounded-xl border border-slate-100/50 hover:border-slate-200 transition-all cursor-pointer group flex flex-col gap-0.5 text-left relative"
                    onClick={() => onNavigate(item.url)}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-medium text-slate-400 flex items-center gap-1">
                        <Calendar className="w-2.5 h-2.5" />
                        {item.timestamp}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-slate-700 truncate max-w-[180px]">{item.title}</span>
                    <span className="text-[10px] text-slate-400 font-mono truncate max-w-[200px]">{item.url}</span>

                    {/* Hover controls */}
                    <div className="absolute right-1.5 top-1.5 hidden group-hover:flex items-center gap-1 z-10">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveHistoryItem(item.id);
                        }}
                        className="p-1 hover:bg-rose-50 rounded text-rose-500 hover:text-rose-600 transition-colors"
                        title="Удалить запись"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                );
              })
            )
          )}
        </AnimatePresence>
      </div>

      {/* Sidebar Footer clear button */}
      {!isBookmarks && history.length > 0 && (
        <div className="p-3 border-t border-slate-100 bg-slate-50 flex justify-end">
          <button
            onClick={onClearHistory}
            className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 font-semibold text-[11px] rounded-lg transition-all flex items-center gap-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Очистить историю
          </button>
        </div>
      )}
    </motion.aside>
  );
}
