export interface Tab {
  id: string;
  title: string;
  url: string;
  history: string[];
  historyIndex: number;
  loading: boolean;
  favIcon?: string;
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  createdAt: string;
}

export interface HistoryItem {
  id: string;
  title: string;
  url: string;
  timestamp: string;
}
