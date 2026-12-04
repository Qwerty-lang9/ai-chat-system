import { useState, useEffect, useRef } from "react";
import { Plus, Send, Trash2, LogOut, Bot, User as UserIcon, Zap } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import api from "../api/axios";
import { useAuth } from "../context/AuthContext";

const FREE_MODELS = [
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Latest & Free)" },
  { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite" },
];

export default function ChatInterface() {
  const { user, logout } = useAuth();
  const [chats, setChats] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [selectedModel, setSelectedModel] = useState(FREE_MODELS[0].id);
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [usage, setUsage] = useState({ used: 0, limit: 10000 });
  const bottomRef = useRef(null);

  useEffect(() => {
    fetchChats();
    fetchUsage();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const fetchChats = async () => {
    try {
      const res = await api.get("/chats");
      setChats(res.data.chats);
    } catch (err) {
      console.error("Failed to load chats:", err);
    }
  };

  const fetchUsage = async () => {
    try {
      const res = await api.get("/chats/usage");
      setUsage({ used: res.data.used, limit: res.data.limit });
    } catch (err) {
      console.error("Failed to fetch token usage:", err);
    }
  };

  const selectChat = async (chat) => {
    setError("");
    setActiveChat(chat);
    setSelectedModel(chat.model);
    try {
      const res = await api.get(`/chats/${chat._id}`);
      setMessages(res.data.messages);
    } catch {
      setError("Failed to load messages");
    }
  };

  const startNewChat = () => {
    setActiveChat(null);
    setMessages([]);
    setError("");
  };

  const handleDeleteChat = async (e, chatId) => {
    e.stopPropagation();
    try {
      await api.delete(`/chats/${chatId}`);
      setChats((prev) => prev.filter((c) => c._id !== chatId));
      if (activeChat?._id === chatId) {
        startNewChat();
      }
    } catch {
      setError("Failed to delete chat");
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!prompt.trim() || sending) return;

    const currentPrompt = prompt.trim();
    setPrompt("");
    setError("");
    setSending(true);

    const tempUserMsg = {
      _id: Date.now().toString(),
      role: "user",
      content: currentPrompt,
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const payload = activeChat
        ? { prompt: currentPrompt, chatId: activeChat._id }
        : { prompt: currentPrompt, model: selectedModel };

      const res = await api.post("/chats/message", payload);
      const { chat, userMessage, assistantMessage } = res.data;

      setMessages((prev) => [
        ...prev.filter((m) => m._id !== tempUserMsg._id),
        userMessage,
        assistantMessage,
      ]);

      if (!activeChat) {
        setActiveChat(chat);
        setChats((prev) => [chat, ...prev]);
      }

      fetchUsage();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m._id !== tempUserMsg._id));
      setError(
        err.response?.data?.message || "AI failed to respond. Please try again."
      );
    } finally {
      setSending(false);
    }
  };

  const usagePercent = Math.min(100, Math.round((usage.used / usage.limit) * 100));

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100">
      {/* Sidebar */}
      <aside className="w-64 bg-zinc-900 border-r border-zinc-800 flex flex-col">
        <div className="p-4">
          <button
            onClick={startNewChat}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-medium transition cursor-pointer"
          >
            <Plus size={18} />
            New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 space-y-1">
          {chats.length === 0 ? (
            <p className="text-xs text-zinc-500 text-center mt-6">
              No chats yet. Start one!
            </p>
          ) : (
            chats.map((chat) => (
              <div
                key={chat._id}
                onClick={() => selectChat(chat)}
                className={`group flex items-center justify-between px-3 py-2.5 rounded-lg text-sm cursor-pointer transition ${
                  activeChat?._id === chat._id
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200"
                }`}
              >
                <span className="truncate pr-2">{chat.title}</span>
                <button
                  onClick={(e) => handleDeleteChat(e, chat._id)}
                  className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-red-400 transition cursor-pointer"
                  title="Delete chat"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Live Redis Token Usage Meter */}
        <div className="px-4 py-3 border-t border-zinc-800/80 bg-zinc-900/60">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="flex items-center gap-1 text-zinc-400 font-medium">
              <Zap size={13} className="text-emerald-400" />
              Hourly Tokens
            </span>
            <span className="text-zinc-300 font-mono">
              {usage.used.toLocaleString()} / {usage.limit.toLocaleString()}
            </span>
          </div>
          <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                usagePercent > 85 ? "bg-red-500" : "bg-emerald-500"
              }`}
              style={{ width: `${usagePercent}%` }}
            />
          </div>
        </div>

        {/* User Footer */}
        <div className="p-4 border-t border-zinc-800 flex items-center justify-between">
          <div className="truncate">
            <p className="text-sm font-medium truncate">{user?.name}</p>
            <p className="text-xs text-zinc-500 truncate">{user?.email}</p>
          </div>
          <button
            onClick={logout}
            className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-800 transition cursor-pointer"
            title="Logout"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col">
        <header className="h-14 border-b border-zinc-800 px-6 flex items-center justify-between bg-zinc-900/50">
          <div className="flex items-center gap-3">
            <span className="text-sm text-zinc-400">Model:</span>
            <select
              value={selectedModel}
              disabled={Boolean(activeChat)}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="bg-zinc-800 border border-zinc-700 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-emerald-500 disabled:opacity-70"
            >
              {FREE_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          {activeChat && (
            <span className="text-xs text-zinc-500 hidden sm:inline">
              {activeChat.model}
            </span>
          )}
        </header>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-zinc-500">
              <Bot size={48} className="mb-3 text-emerald-500/80" />
              <h2 className="text-xl font-semibold text-zinc-200 mb-1">
                How can I help you today?
              </h2>
              <p className="text-sm max-w-md">
                Pick a model above and type a prompt below to start chatting.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg._id}
                className={`flex gap-3 max-w-3xl mx-auto ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {msg.role === "assistant" && (
                  <div className="w-8 h-8 rounded-full bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-1">
                    <Bot size={16} className="text-emerald-400" />
                  </div>
                )}

                <div
                  className={`rounded-2xl px-4 py-3 max-w-[80%] text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-emerald-600 text-white whitespace-pre-wrap"
                      : "bg-zinc-900 border border-zinc-800 text-zinc-200"
                  }`}
                >
                  {msg.role === "assistant" ? (
                    <div className="space-y-2.5 overflow-x-auto">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
                          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
                          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
                          strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
                          code({ inline, children, ...props }) {
                            return inline ? (
                              <code className="bg-zinc-800 text-emerald-300 px-1.5 py-0.5 rounded text-xs font-mono" {...props}>
                                {children}
                              </code>
                            ) : (
                              <pre className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 overflow-x-auto my-2">
                                <code className="text-xs font-mono text-zinc-200" {...props}>
                                  {children}
                                </code>
                              </pre>
                            );
                          },
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    msg.content
                  )}

                  {msg.role === "assistant" && msg.tokensUsed > 0 && (
                    <div className="mt-2 pt-1.5 border-t border-zinc-800 text-[11px] text-zinc-500">
                      Tokens used: {msg.tokensUsed}
                    </div>
                  )}
                </div>

                {msg.role === "user" && (
                  <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center shrink-0 mt-1">
                    <UserIcon size={16} className="text-zinc-300" />
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="flex gap-3 max-w-3xl mx-auto">
              <div className="w-8 h-8 rounded-full bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Bot size={16} className="text-emerald-400 animate-pulse" />
              </div>
              <div className="rounded-2xl px-4 py-3 bg-zinc-900 border border-zinc-800 text-sm text-zinc-400">
                Thinking...
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {error && (
          <div className="max-w-3xl w-full mx-auto px-6 mb-2">
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
              {error}
            </div>
          </div>
        )}

        <form
          onSubmit={handleSend}
          className="p-4 border-t border-zinc-800 bg-zinc-900/40"
        >
          <div className="max-w-3xl mx-auto flex gap-3">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask anything..."
              disabled={sending}
              className="flex-1 bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!prompt.trim() || sending}
              className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 transition flex items-center justify-center cursor-pointer"
            >
              <Send size={18} />
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}