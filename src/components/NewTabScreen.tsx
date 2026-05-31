import React, { useState } from "react";
import { motion } from "motion/react";
import { Search, Globe, Github, Compass, Award, ExternalLink, Calendar, Plus, Trash2 } from "lucide-react";

interface NewTabScreenProps {
  onNavigate: (url: string) => void;
  bookmarks: Array<{ id: string; title: string; url: string }>;
  onAddBookmark: (title: string, url: string) => void;
  onRemoveBookmark: (id: string) => void;
  searchEngine: "google" | "yandex" | "duck" | "bing";
  onSearchEngineChange: (engine: "google" | "yandex" | "duck" | "bing") => void;
}

const PRESET_TILES = [
  { name: "Википедия", url: "https://ru.wikipedia.org", desc: "Свободная энциклопедия", icon: Globe, color: "bg-blue-50 text-blue-600 border-blue-100" },
  { name: "GitHub", url: "https://github.com", desc: "Разработка ПО", icon: Github, color: "bg-zinc-100 text-zinc-800 border-zinc-200" },
  { name: "Google Новости", url: "https://news.google.com", desc: "Мировые события", icon: Compass, color: "bg-red-50 text-red-600 border-red-100" },
  { name: "Habr", url: "https://habr.com", desc: "Публикации про IT", icon: Award, color: "bg-cyan-50 text-cyan-600 border-cyan-100" },
];

export default function NewTabScreen({
  onNavigate,
  bookmarks,
  onAddBookmark,
  onRemoveBookmark,
  searchEngine,
  onSearchEngineChange,
}: NewTabScreenProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [showAddTile, setShowAddTile] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    let url = searchQuery.trim();
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      if (url.includes(".") && !url.includes(" ")) {
        url = "https://" + url;
      } else {
        if (searchEngine === "google") {
          url = `https://www.google.com/search?q=${encodeURIComponent(url)}`;
        } else if (searchEngine === "yandex") {
          url = `https://yandex.ru/search/?text=${encodeURIComponent(url)}`;
        } else if (searchEngine === "bing") {
          url = `https://www.bing.com/search?q=${encodeURIComponent(url)}`;
        } else {
          url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(url)}`;
        }
      }
    }
    onNavigate(url);
  };

  const handleAddCustomTile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim() || !customUrl.trim()) return;
    let formattedUrl = customUrl.trim();
    if (!formattedUrl.startsWith("http://") && !formattedUrl.startsWith("https://")) {
      formattedUrl = "https://" + formattedUrl;
    }
    onAddBookmark(customTitle.trim(), formattedUrl);
    setCustomTitle("");
    setCustomUrl("");
    setShowAddTile(false);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 flex flex-col items-center justify-start py-12 px-6 select-none">
      {/* Header Visual Logo */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center mb-8"
      >
        <div className="inline-flex items-center gap-3 bg-gradient-to-tr from-blue-600 to-indigo-600 p-3 rounded-2xl shadow-lg shadow-blue-500/10 text-white mb-3">
          <Globe className="w-8 h-8 animate-spin-slow" />
        </div>
        <h1 className="text-3xl font-bold text-slate-800 tracking-tight">GenBrowser</h1>
        <p className="text-sm text-slate-500 mt-1">
          Многовкладочный безопасный веб-прокси браузер
        </p>
      </motion.div>

      {/* Modern Search Engine Bar */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.1, duration: 0.4 }}
        className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-sm p-2 mb-10 transition-all focus-within:shadow-md focus-within:ring-2 focus-within:ring-blue-500/20"
      >
        <form onSubmit={handleSearch} className="flex items-center gap-2">
          {/* Engine Selector */}
          <select
            value={searchEngine}
            onChange={(e) => onSearchEngineChange(e.target.value as any)}
            className="bg-slate-100 text-xs font-semibold text-slate-600 rounded-lg px-2.5 py-1.5 border-none focus:outline-none focus:ring-1 focus:ring-slate-300 cursor-pointer"
          >
            <option value="yandex">Яндекс</option>
            <option value="google">Google</option>
            <option value="duck">DuckDuckGo</option>
            <option value="bing">Bing</option>
          </select>

          {/* Input text */}
          <div className="flex-1 relative flex items-center">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Введите веб-адрес или поисковый запрос..."
              className="w-full pl-2 pr-4 py-1.5 focus:outline-none text-sm text-slate-700 bg-transparent"
            />
          </div>

          {/* Action button */}
          <button
            type="submit"
            className="flex items-center justify-center p-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-xl transition-all"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </motion.div>

      {/* Preset Speed Dial Tiles */}
      <div className="w-full max-w-3xl mb-12">
        <h2 className="text-xs font-semibold text-slate-400 tracking-wider uppercase mb-4 px-1">
          Популярные закладки
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {PRESET_TILES.map((tile, idx) => {
            const Icon = tile.icon;
            return (
              <motion.div
                key={tile.name}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + idx * 0.05, duration: 0.3 }}
                whileHover={{ y: -3, scale: 1.02 }}
                onClick={() => onNavigate(tile.url)}
                className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm cursor-pointer hover:shadow-md transition-all flex flex-col items-start text-left"
              >
                <div className={`p-2.5 rounded-lg border mb-3 ${tile.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-semibold text-slate-800 line-clamp-1">{tile.name}</h3>
                <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">{tile.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* User Bookmarks / Speed Dials Grid */}
      <div className="w-full max-w-3xl">
        <div className="flex items-center justify-between mb-4 px-1">
          <h2 className="text-xs font-semibold text-slate-400 tracking-wider uppercase">
            Мои закладки и экспресс-панель ({bookmarks.length})
          </h2>
          <button
            onClick={() => setShowAddTile(!showAddTile)}
            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium bg-blue-50 hover:bg-blue-100/80 px-2.5 py-1 rounded-lg transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Добавить плитку
          </button>
        </div>

        {showAddTile && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm mb-6 max-w-md"
          >
            <form onSubmit={handleAddCustomTile} className="space-y-3">
              <h3 className="text-xs font-bold text-slate-700 uppercase">Новая закладка</h3>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Название (например, Habr)"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <input
                  type="text"
                  required
                  placeholder="URL (например, google.com)"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div className="flex justify-end gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowAddTile(false)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                >
                  Сохранить
                </button>
              </div>
            </form>
          </motion.div>
        )}

        {bookmarks.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-400">
            <p className="text-sm">Нет сохраненных закладок.</p>
            <p className="text-xs mt-1 text-slate-400">Добавьте нужные сайты, чтобы открывать их в один клик!</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {bookmarks.map((bookmark) => {
              const domain = bookmark.url.split("/")[2] || "";
              const favIconUrl = `https://www.google.com/s2/favicons?sz=64&domain=${domain}`;

              return (
                <motion.div
                  key={bookmark.id}
                  whileHover={{ y: -3 }}
                  className="group relative bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between cursor-pointer hover:shadow-md transition-all text-left"
                  onClick={() => onNavigate(bookmark.url)}
                >
                  <div className="flex items-center gap-2.5 overflow-hidden max-w-[80%]">
                    <img
                      src={favIconUrl}
                      alt=""
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="%23475569" class="bi bi-globe" viewBox="0 0 16 16"><path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8zm7.5-6.923c-.67.204-1.335.82-1.887 1.855A7.97 7.97 0 0 0 5.145 4H7.5V1.077zM4.09 4a9.267 9.267 0 0 1 .64-1.539 6.7 6.7 0 0 1 .597-.933A7.025 7.025 0 0 0 2.255 4H4.09zm-.582 3.5a14.14 14.14 0 0 0 .145-1.5H1.355C1.135 6.551 1 7.251 1 8c0 .749.135 1.45.355 2.077h2.153a14.212 14.212 0 0 0-.145-1.5h-1.583v-.077H3.508z"/></svg>`;
                      }}
                      className="w-5 h-5 flex-shrink-0 rounded-md object-contain"
                    />
                    <div className="overflow-hidden">
                      <h4 className="text-xs font-semibold text-slate-700 truncate">{bookmark.title}</h4>
                      <p className="text-[10px] text-slate-400 truncate mt-0.5">{domain || bookmark.url}</p>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveBookmark(bookmark.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-all"
                    title="Удалить закладку"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Aesthetic pairing instructions note */}
      <div className="mt-12 text-center text-[11px] text-slate-400 font-mono">
        GenBrowser Client Proxy Platform v1.2.0 • Использование песочницы гарантирует отсутствие фрейм-бастинга
      </div>
    </div>
  );
}
