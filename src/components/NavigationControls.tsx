import React, { useState, useEffect } from "react";
import { ArrowLeft, ArrowRight, RotateCw, Home, Star, BookOpen, Clock, Lock, ShieldAlert, Check } from "lucide-react";

interface NavigationControlsProps {
  url: string;
  onChangeUrl: (url: string) => void;
  onNavigate: () => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onRefresh: () => void;
  onGoHome: () => void;
  onToggleBookmarks: () => void;
  onToggleHistory: () => void;
  canGoBack: boolean;
  canGoForward: boolean;
  isBookmarked: boolean;
  onToggleCurrentBookmark: () => void;
  isLoading: boolean;
}

export default function NavigationControls({
  url,
  onChangeUrl,
  onNavigate,
  onGoBack,
  onGoForward,
  onRefresh,
  onGoHome,
  onToggleBookmarks,
  onToggleHistory,
  canGoBack,
  canGoForward,
  isBookmarked,
  onToggleCurrentBookmark,
  isLoading,
}: NavigationControlsProps) {
  const [inputValue, setInputValue] = useState(url);
  const [isCopied, setIsCopied] = useState(false);

  // Keep input value in sync with external URL updates (e.g. clicks in proxy)
  useEffect(() => {
    setInputValue(url === "about:blank" ? "" : url);
  }, [url]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate();
  };

  const handleCopyUrl = () => {
    if (inputValue) {
      navigator.clipboard.writeText(inputValue);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }
  };

  // Determine site security status for address bar icon
  const isHttps = inputValue.toLowerCase().startsWith("https://");
  const isSpecial = inputValue === "" || inputValue.toLowerCase().startsWith("about:");

  return (
    <div className="bg-slate-100 border-b border-slate-200/80 p-2 flex flex-col gap-1.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      <div className="flex items-center gap-2 px-1">
        
        {/* Navigation Arrows */}
        <div className="flex items-center gap-1">
          <button
            onClick={onGoBack}
            disabled={!canGoBack}
            className={`p-1.5 rounded-lg transition-colors ${
              canGoBack
                ? "hover:bg-slate-200 text-slate-700 cursor-pointer"
                : "text-slate-300 cursor-not-allowed"
            }`}
            title="Назад"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          
          <button
            onClick={onGoForward}
            disabled={!canGoForward}
            className={`p-1.5 rounded-lg transition-colors ${
              canGoForward
                ? "hover:bg-slate-200 text-slate-700 cursor-pointer"
                : "text-slate-300 cursor-not-allowed"
            }`}
            title="Вперед"
          >
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            onClick={onRefresh}
            className="p-1.5 hover:bg-slate-200 active:scale-95 text-slate-700 rounded-lg transition-all"
            title="Обновить"
          >
            <RotateCw className={`w-4 h-4 ${isLoading ? "animate-spin text-blue-500" : ""}`} />
          </button>

          <button
            onClick={onGoHome}
            className="p-1.5 hover:bg-slate-200 active:scale-95 text-slate-700 rounded-lg transition-all"
            title="Домой"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>

        {/* Dynamic Address Bar Form */}
        <form onSubmit={handleSubmit} className="flex-1 min-w-0 flex items-center">
          <div className="w-full flex items-center bg-white rounded-xl border border-slate-200 hover:border-slate-300 focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500/80 h-[34px] px-3 shadow-sm transition-all">
            {/* Status indicators */}
            <div className="mr-2 flex items-center gap-1.5 flex-shrink-0">
              {isSpecial ? (
                <Lock className="w-3.5 h-3.5 text-slate-400" />
              ) : isHttps ? (
                <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md">
                  <Lock className="w-3 h-3 text-emerald-600" />
                  <span className="hidden sm:inline">Безопасно</span>
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[11px] font-medium text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-md">
                  <ShieldAlert className="w-3 h-3 text-amber-600" />
                  <span className="hidden sm:inline">HTTP</span>
                </span>
              )}
            </div>

            {/* URL Input */}
            <input
              type="text"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                onChangeUrl(e.target.value);
              }}
              placeholder="Введите URL или поисковый запрос..."
              className="flex-1 min-w-0 bg-transparent text-xs text-slate-700 focus:outline-none placeholder-slate-400 h-full"
            />

            {/* Quick Action Buttons inside Address Bar */}
            <div className="ml-2 flex items-center gap-1.5 flex-shrink-0">
              {inputValue && (
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="text-[10px] font-mono font-medium text-slate-400 hover:text-slate-700 px-1 py-0.5 rounded hover:bg-slate-100"
                  title="Скопировать ссылку"
                >
                  {isCopied ? <span className="text-emerald-500 flex items-center gap-0.5"><Check className="w-3 h-3" /> Код</span> : "COPY"}
                </button>
              )}

              {/* Bookmark star toggler */}
              {!isSpecial && (
                <button
                  type="button"
                  onClick={onToggleCurrentBookmark}
                  className={`p-1 rounded hover:bg-slate-100 transition-colors ${
                    isBookmarked ? "text-amber-500" : "text-slate-300 hover:text-slate-500"
                  }`}
                  title={isBookmarked ? "Удалить из закладок" : "Добавить в закладки"}
                >
                  <Star className="w-4 h-4 fill-current" />
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Sidebar/Panel Controls */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleBookmarks}
            className="p-1.5 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
            title="Закладки"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden md:inline text-xs font-semibold">Закладки</span>
          </button>

          <button
            onClick={onToggleHistory}
            className="p-1.5 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
            title="История"
          >
            <Clock className="w-4 h-4" />
            <span className="hidden md:inline text-xs font-semibold">История</span>
          </button>
        </div>
      </div>

      {/* Loading Progress Bar */}
      <div className="h-[2px] w-full bg-transparent overflow-hidden relative">
        {isLoading && (
          <div className="h-full bg-blue-500 rounded-full animate-progress-loading w-full origin-left" />
        )}
      </div>
    </div>
  );
}
