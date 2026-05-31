import React, { useState, useEffect } from "react";
import TabBar from "./components/TabBar";
import NavigationControls from "./components/NavigationControls";
import NewTabScreen from "./components/NewTabScreen";
import Sidebar from "./components/Sidebar";
import { Tab, Bookmark, HistoryItem } from "./types";
import { Globe, HelpCircle } from "lucide-react";
import { AnimatePresence } from "motion/react";

export default function App() {
  // Detection to prevent recursive same-origin iframe browser duplication (nested layouts)
  const [isNestedInSelf, setIsNestedInSelf] = useState(false);

  useEffect(() => {
    try {
      if (window.self !== window.top && window.parent && window.parent.location.host === window.location.host) {
        setIsNestedInSelf(true);
      }
    } catch (e) {
      // Cross-origin iframe (e.g. AI Studio environment), which is perfectly safe
      setIsNestedInSelf(false);
    }
  }, []);

  // F11 Fullscreen Handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F11") {
        e.preventDefault(); // Override standard F11 to provide full cross-browser controls
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch((err) => {
            console.warn(`Fullscreen request failed: ${err.message}. Fullscreen might be disabled inside this sandbox structure. Open in a new tab to enjoy full screen mode.`);
          });
        } else {
          document.exitFullscreen().catch((err) => {
            console.warn(`Could not exit fullscreen: ${err.message}`);
          });
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Search Engine state (Yandex default as requested)
  const [searchEngine, setSearchEngine] = useState<"google" | "yandex" | "duck" | "bing">(() => {
    return (localStorage.getItem("genbrowser_search_engine") as any) || "yandex";
  });

  // Sync search engine with Storage
  useEffect(() => {
    localStorage.setItem("genbrowser_search_engine", searchEngine);
  }, [searchEngine]);

  // Tabs State (Initialize with at least one clean Home tab)
  const [tabs, setTabs] = useState<Tab[]>([
    {
      id: "tab-initial",
      title: "Новая вкладка",
      url: "about:blank",
      history: ["about:blank"],
      historyIndex: 0,
      loading: false,
    },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>("tab-initial");

  // Bookmarks State (Sync with Local Storage)
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(() => {
    const saved = localStorage.getItem("genbrowser_bookmarks_ts");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [
      { id: "b1", title: "Википедия", url: "https://ru.wikipedia.org", createdAt: new Date().toISOString() },
      { id: "b2", title: "GitHub", url: "https://github.com", createdAt: new Date().toISOString() },
    ];
  });

  // History State (Sync with Local Storage)
  const [historyLog, setHistoryLog] = useState<HistoryItem[]>(() => {
    const saved = localStorage.getItem("genbrowser_history_ts");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });

  // Sidebar Panels state
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarType, setSidebarType] = useState<"bookmarks" | "history">("bookmarks");

  // Local helper for URL text inputs
  const [currentUrlInput, setCurrentUrlInput] = useState("");

  // Sync state with storage
  useEffect(() => {
    localStorage.setItem("genbrowser_bookmarks_ts", JSON.stringify(bookmarks));
  }, [bookmarks]);

  useEffect(() => {
    localStorage.setItem("genbrowser_history_ts", JSON.stringify(historyLog));
  }, [historyLog]);

  // Find currently active tab
  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  // Sync address input when active tab changes
  useEffect(() => {
    if (activeTab) {
      setCurrentUrlInput(activeTab.url === "about:blank" ? "" : activeTab.url);
    }
  }, [activeTabId, activeTab?.url]);

  // Handle messages sent from proxy script injection inside iframe to bypass sandbox restriction
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === "BROWSER_NAVIGATE") {
        const navigatedUrl = event.data.url;
        
        setTabs((prevTabs) =>
          prevTabs.map((t) => {
            if (t.id === activeTabId) {
              // Avoid duplicates if loading same active URL
              if (t.url === navigatedUrl) return t;

              const nextHistory = t.history.slice(0, t.historyIndex + 1);
              nextHistory.push(navigatedUrl);

              return {
                ...t,
                url: navigatedUrl,
                title: getTitleFromUrl(navigatedUrl),
                history: nextHistory,
                historyIndex: nextHistory.length - 1,
                loading: false,
              };
            }
            return t;
          })
        );

        addToHistory(navigatedUrl);
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [activeTabId]);

  // Navigation Logic
  const getTitleFromUrl = (urlStr: string): string => {
    if (urlStr === "about:blank") return "Новая вкладка";
    try {
      const parsed = new URL(urlStr);
      let host = parsed.hostname;
      if (host.startsWith("www.")) {
        host = host.substring(4);
      }
      return host;
    } catch (e) {
      return urlStr;
    }
  };

  const addToHistory = (urlStr: string) => {
    if (urlStr === "about:blank" || !urlStr) return;
    const newItem: HistoryItem = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
      title: getTitleFromUrl(urlStr),
      url: urlStr,
      timestamp: new Date().toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    };
    setHistoryLog((prev) => [newItem, ...prev.slice(0, 199)]);
  };

  const executeNavigation = (urlStr: string = currentUrlInput) => {
    let finalUrl = urlStr.trim();
    if (!finalUrl) return;

    if (!finalUrl.startsWith("http://") && !finalUrl.startsWith("https://")) {
      if (finalUrl.includes(".") && !finalUrl.includes(" ")) {
        finalUrl = "https://" + finalUrl;
      } else {
        if (searchEngine === "google") {
          finalUrl = `https://www.google.com/search?q=${encodeURIComponent(finalUrl)}`;
        } else if (searchEngine === "yandex") {
          finalUrl = `https://yandex.ru/search/?text=${encodeURIComponent(finalUrl)}`;
        } else if (searchEngine === "bing") {
          finalUrl = `https://www.bing.com/search?q=${encodeURIComponent(finalUrl)}`;
        } else {
          finalUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(finalUrl)}`;
        }
      }
    }

    setTabs((prev) =>
      prev.map((t) => {
        if (t.id === activeTabId) {
          const nextHistory = t.history.slice(0, t.historyIndex + 1);
          nextHistory.push(finalUrl);
          return {
            ...t,
            url: finalUrl,
            title: getTitleFromUrl(finalUrl),
            history: nextHistory,
            historyIndex: nextHistory.length - 1,
            loading: true,
          };
        }
        return t;
      })
    );

    addToHistory(finalUrl);
  };

  const handleAddNewTab = (url: string = "about:blank") => {
    const newId = "tab-" + Date.now();
    const newTab: Tab = {
      id: newId,
      title: url === "about:blank" ? "Новая вкладка" : getTitleFromUrl(url),
      url: url,
      history: [url],
      historyIndex: 0,
      loading: false,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newId);
  };

  const handleCloseTab = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (tabs.length === 1) {
      // Just clear and reset the single remaining tab
      setTabs([
        {
          id: "tab-reset",
          title: "Новая вкладка",
          url: "about:blank",
          history: ["about:blank"],
          historyIndex: 0,
          loading: false,
        },
      ]);
      setActiveTabId("tab-reset");
      return;
    }

    const currentIdx = tabs.findIndex((t) => t.id === id);
    const updated = tabs.filter((t) => t.id !== id);
    setTabs(updated);

    if (activeTabId === id) {
      const nextIdx = currentIdx === 0 ? 0 : currentIdx - 1;
      setActiveTabId(updated[nextIdx].id);
    }
  };

  const handleGoBack = () => {
    if (activeTab && activeTab.historyIndex > 0) {
      const nextIndex = activeTab.historyIndex - 1;
      const prevUrl = activeTab.history[nextIndex];
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id === activeTabId) {
            return {
              ...t,
              url: prevUrl,
              title: getTitleFromUrl(prevUrl),
              historyIndex: nextIndex,
              loading: true,
            };
          }
          return t;
        })
      );
    }
  };

  const handleGoForward = () => {
    if (activeTab && activeTab.historyIndex < activeTab.history.length - 1) {
      const nextIndex = activeTab.historyIndex + 1;
      const nextUrl = activeTab.history[nextIndex];
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id === activeTabId) {
            return {
              ...t,
              url: nextUrl,
              title: getTitleFromUrl(nextUrl),
              historyIndex: nextIndex,
              loading: true,
            };
          }
          return t;
        })
      );
    }
  };

  const handleRefresh = () => {
    if (activeTab.url === "about:blank") return;
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id === activeTabId) {
          return { ...t, loading: true };
        }
        return t;
      })
    );
    // Reload matching iframe
    const iframe = document.getElementById(`iframe-${activeTabId}`) as HTMLIFrameElement;
    if (iframe) {
      iframe.src = iframe.src;
    }
  };

  const handleGoHome = () => {
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id === activeTabId) {
          const nextHistory = t.history.slice(0, t.historyIndex + 1);
          nextHistory.push("about:blank");
          return {
            ...t,
            url: "about:blank",
            title: "Новая вкладка",
            history: nextHistory,
            historyIndex: nextHistory.length - 1,
            loading: false,
          };
        }
        return t;
      })
    );
  };

  const toggleSidebar = (type: "bookmarks" | "history") => {
    if (sidebarOpen && sidebarType === type) {
      setSidebarOpen(false);
    } else {
      setSidebarType(type);
      setSidebarOpen(true);
    }
  };

  const handleToggleCurrentBookmark = () => {
    if (activeTab.url === "about:blank") return;
    const existing = bookmarks.find((b) => b.url === activeTab.url);
    if (existing) {
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
    } else {
      const newB: Bookmark = {
        id: "b-" + Date.now(),
        title: activeTab.title,
        url: activeTab.url,
        createdAt: new Date().toISOString(),
      };
      setBookmarks((prev) => [...prev, newB]);
    }
  };

  const handleIframeLoad = (id: string) => {
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          return { ...t, loading: false };
        }
        return t;
      })
    );
  };

  if (isNestedInSelf) {
    return (
      <div className="w-full h-full bg-slate-50 flex flex-col items-center justify-center p-6 text-center font-sans h-screen">
        <span className="w-8 h-8 rounded-full border-2 border-slate-300 border-t-blue-500 animate-spin mb-3" />
        <span className="text-xs text-slate-500 font-mono">Перенаправление через прокси...</span>
      </div>
    );
  }

  const canGoBack = activeTab ? activeTab.historyIndex > 0 : false;
  const canGoForward = activeTab ? activeTab.historyIndex < activeTab.history.length - 1 : false;
  const isCurrentBookmarked = activeTab ? !!bookmarks.find((b) => b.url === activeTab.url) : false;

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-slate-100 font-sans select-none">
      
      {/* 1. Tab Bar controls */}
      <TabBar
        tabs={tabs}
        activeTabId={activeTabId}
        onSwitchTab={setActiveTabId}
        onCloseTab={handleCloseTab}
        onAddTab={() => handleAddNewTab()}
      />

      {/* 2. Primary Navigation address bar block */}
      <NavigationControls
        url={activeTab?.url || ""}
        onChangeUrl={setCurrentUrlInput}
        onNavigate={() => executeNavigation()}
        onGoBack={handleGoBack}
        onGoForward={handleGoForward}
        onRefresh={handleRefresh}
        onGoHome={handleGoHome}
        onToggleBookmarks={() => toggleSidebar("bookmarks")}
        onToggleHistory={() => toggleSidebar("history")}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        isBookmarked={isCurrentBookmarked}
        onToggleCurrentBookmark={handleToggleCurrentBookmark}
        isLoading={activeTab?.loading || false}
      />

      {/* 3. Main Browser viewport space & Sidebar wrapper */}
      <div className="flex-1 flex overflow-hidden relative">
        <div className="flex-1 h-full min-w-0 flex flex-col relative bg-white">
          {activeTab?.url === "about:blank" ? (
            <NewTabScreen
              onNavigate={executeNavigation}
              bookmarks={bookmarks}
              onAddBookmark={(title, url) => setBookmarks((prev) => [...prev, { id: "b-" + Date.now(), title, url, createdAt: new Date().toISOString() }])}
              onRemoveBookmark={(id) => setBookmarks((prev) => prev.filter((b) => b.id !== id))}
              searchEngine={searchEngine}
              onSearchEngineChange={setSearchEngine}
            />
          ) : (
            <div className="flex-1 w-full h-full relative bg-white">
              {tabs.map((tab) => {
                if (tab.url === "about:blank") return null;
                return (
                  <div
                    key={tab.id}
                    style={{ display: tab.id === activeTabId ? "block" : "none" }}
                    className="w-full h-full absolute inset-0"
                  >
                    <iframe
                      id={`iframe-${tab.id}`}
                      src={`/api/proxy?url=${encodeURIComponent(tab.url)}`}
                      className="w-full h-full border-none bg-white"
                      onLoad={() => handleIframeLoad(tab.id)}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Dynamic slide panels */}
        <AnimatePresence>
          {sidebarOpen && (
            <Sidebar
              isOpen={sidebarOpen}
              onClose={() => setSidebarOpen(false)}
              type={sidebarType}
              bookmarks={bookmarks}
              history={historyLog}
              onNavigate={executeNavigation}
              onRemoveBookmark={(id) => setBookmarks((prev) => prev.filter((b) => b.id !== id))}
              onClearHistory={() => setHistoryLog([])}
              onRemoveHistoryItem={(id) => setHistoryLog((prev) => prev.filter((h) => h.id !== id))}
            />
          )}
        </AnimatePresence>
      </div>

      {/* 4. Elegant browser bottom information bar */}
      <footer className="h-7 bg-slate-100 border-t border-slate-200/80 px-4 flex items-center justify-between text-[11px] text-slate-500 font-mono flex-shrink-0">
        <div className="flex items-center gap-1.5 truncate max-w-[70%]">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="truncate">
            {activeTab?.loading ? "Загрузка ресурса..." : activeTab?.url === "about:blank" ? "Готов" : activeTab?.url}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span>Слои: HTTPS проксирование</span>
          <span>GenBrowser v1.2</span>
        </div>
      </footer>
    </div>
  );
}
