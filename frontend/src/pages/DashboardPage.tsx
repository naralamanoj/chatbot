import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useChat, FileMetadata } from '../context/ChatContext';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import {
  Menu, Bot, Send, Paperclip, Mic, MicOff, Volume2, Copy, RefreshCw,
  Search, Trash2, Pin, Star, ChevronLeft, ChevronRight,
  LogOut, Settings, User as UserIcon, X, Plus,
  Sun, Moon, FileText, Image as ImageIcon,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const DashboardPage: React.FC = () => {
  const { user, logout, updateProfile, theme, setTheme, language, setLanguage, systemPrompt, setSystemPrompt, customApiKey, setCustomApiKey } = useAuth();
  const {
    conversations, activeChatId, messages, chatsLoading, messagesLoading, isStreaming,
    activeModel, activeModelName, setActiveModel, selectConversation, createConversation,
    renameConversation, togglePinConversation, toggleFavoriteConversation, deleteConversation,
    sendMessage, regenerateLastResponse, uploadFile
  } = useChat();

  // Sidebar collapse state
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Search filter query
  const [searchQuery, setSearchQuery] = useState('');

  // Input states
  const [inputVal, setInputVal] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<FileMetadata[]>([]);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Rename editing conversation state
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');

  // Modal overlays states
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  // Voice Speech states
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Scroll ref
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Settings modification temporary states
  const [tempPrompt, setTempPrompt] = useState(systemPrompt);
  const [tempApiKey, setTempApiKey] = useState(customApiKey);
  const [tempLang, setTempLang] = useState(language);

  // Profile modification temporary states
  const [tempUsername, setTempUsername] = useState(user?.username || '');
  const [tempAvatar, setTempAvatar] = useState(user?.avatarUrl || '');
  const [tempPassword, setTempPassword] = useState('');
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Sync temp variables with active configurations on modal opens
  useEffect(() => {
    if (settingsOpen) {
      setTempPrompt(systemPrompt);
      setTempApiKey(customApiKey);
      setTempLang(language);
    }
  }, [settingsOpen, systemPrompt, customApiKey, language]);

  useEffect(() => {
    if (profileOpen && user) {
      setTempUsername(user.username);
      setTempAvatar(user.avatarUrl || '');
      setTempPassword('');
      setProfileMsg(null);
    }
  }, [profileOpen, user]);

  // Scroll to bottom when messages load/change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  // Sync dark theme class on load/toggle
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setSidebarOpen(false);
      } else {
        setSidebarOpen(true);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Web Speech STT setup
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = language === 'es' ? 'es-ES' : language === 'fr' ? 'fr-FR' : 'en-US';

      rec.onresult = (event: any) => {
        const text = event.results[0][0].transcript;
        setInputVal(prev => prev + (prev.endsWith(' ') || prev === '' ? '' : ' ') + text);
      };

      rec.onerror = (e: any) => {
        console.error('Speech recognition error:', e);
        setIsRecording(false);
      };

      rec.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = rec;
    }
  }, [language]);

  const toggleRecording = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    if (isRecording) {
      recognitionRef.current.stop();
    } else {
      setIsRecording(true);
      recognitionRef.current.start();
    }
  };

  // Text to Speech play function
  const playTextToSpeech = (text: string) => {
    if (!('speechSynthesis' in window)) {
      alert('Text-to-speech is not supported in your browser.');
      return;
    }
    // Cancel active speech
    window.speechSynthesis.cancel();
    
    // Remove markdown symbols for cleaner TTS
    const cleanText = text.replace(/[*#`_\[\]()|:-]/g, ' ');
    const utterance = new SpeechSynthesisUtterance(cleanText.slice(0, 500)); // limit duration to avoid lag
    utterance.lang = language === 'es' ? 'es-ES' : language === 'fr' ? 'fr-FR' : 'en-US';
    
    // Choose appropriate voice
    const voices = window.speechSynthesis.getVoices();
    const desiredVoice = voices.find(v => v.lang.startsWith(utterance.lang));
    if (desiredVoice) utterance.voice = desiredVoice;

    window.speechSynthesis.speak(utterance);
  };

  // Drag and Drop files handling
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await processFileUpload(e.target.files[0]);
    }
  };

  const processFileUpload = async (file: File) => {
    setUploading(true);
    const uploaded = await uploadFile(file);
    setUploading(false);
    if (uploaded) {
      setAttachedFiles(prev => [...prev, uploaded]);
    } else {
      alert('Failed to upload file. Limit 10MB.');
    }
  };

  const removeAttachedFile = (url: string) => {
    setAttachedFiles(prev => prev.filter(f => f.url !== url));
  };

  // Submit message
  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputVal.trim() && attachedFiles.length === 0) return;
    if (isStreaming) return;

    const val = inputVal;
    const files = attachedFiles;
    setInputVal('');
    setAttachedFiles([]);

    await sendMessage(val, files);
  };

  // Handle keys (Enter to Send, Shift+Enter for newline)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Save Settings Modal changes
  const saveSettings = () => {
    setSystemPrompt(tempPrompt);
    setCustomApiKey(tempApiKey);
    setLanguage(tempLang);
    setSettingsOpen(false);
  };

  // Save Profile details changes
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);

    const updates: any = {};
    if (tempUsername.trim() && tempUsername !== user?.username) {
      updates.username = tempUsername;
    }
    if (tempAvatar.trim() && tempAvatar !== user?.avatarUrl) {
      updates.avatarUrl = tempAvatar;
    }
    if (tempPassword.trim()) {
      if (tempPassword.length < 6) {
        setProfileMsg({ type: 'error', text: 'Password must be at least 6 characters.' });
        return;
      }
      updates.password = tempPassword;
    }

    const res = await updateProfile(updates);
    if (res.success) {
      setProfileMsg({ type: 'success', text: 'Profile updated successfully!' });
      setTempPassword('');
    } else {
      setProfileMsg({ type: 'error', text: res.error || 'Failed to update profile.' });
    }
  };

  // Export current conversation as TXT file
  const exportChatAsTXT = () => {
    if (messages.length === 0) return;
    const activeConv = conversations.find(c => c.id === activeChatId);
    const title = activeConv ? activeConv.title : 'Conversation';

    let txtContent = `=== Conversation: ${title} ===\nDate: ${new Date().toLocaleDateString()}\nModel: ${activeModelName}\n\n`;
    messages.forEach(m => {
      const roleName = m.role === 'user' ? 'USER' : m.role === 'system' ? 'SYSTEM' : 'MANOJ AI';
      txtContent += `[${roleName}] (${new Date(m.createdAt).toLocaleTimeString()})\n${m.content}\n`;
      if (m.files && m.files.length > 0) {
        txtContent += `Attached Files: ${m.files.map(f => `${f.name} (${f.url})`).join(', ')}\n`;
      }
      txtContent += `\n--------------------------------------------------\n\n`;
    });

    const blob = new Blob([txtContent], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${title.toLowerCase().replace(/\s+/g, '_')}_history.txt`;
    link.click();
  };

  // Grouping Chats by Date Categories
  const groupConversationsByDate = () => {
    // Filter chats based on query
    const filtered = conversations.filter(c =>
      c.title.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const pinned = filtered.filter(c => c.isPinned);
    const favorites = filtered.filter(c => c.isFavorite && !c.isPinned);
    const others = filtered.filter(c => !c.isPinned && !c.isFavorite);

    const groups: { title: string; items: typeof conversations }[] = [];

    if (pinned.length > 0) {
      groups.push({ title: 'Pinned Chats', items: pinned });
    }
    if (favorites.length > 0) {
      groups.push({ title: 'Favorites', items: favorites });
    }

    const today: typeof conversations = [];
    const yesterday: typeof conversations = [];
    const last7Days: typeof conversations = [];
    const older: typeof conversations = [];

    const now = new Date();
    const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterdayDate = todayDate - 24 * 60 * 60 * 1000;
    const sevenDaysAgo = todayDate - 7 * 24 * 60 * 60 * 1000;

    others.forEach(c => {
      const chatTime = new Date(c.updatedAt).getTime();
      if (chatTime >= todayDate) {
        today.push(c);
      } else if (chatTime >= yesterdayDate) {
        yesterday.push(c);
      } else if (chatTime >= sevenDaysAgo) {
        last7Days.push(c);
      } else {
        older.push(c);
      }
    });

    if (today.length > 0) groups.push({ title: 'Today', items: today });
    if (yesterday.length > 0) groups.push({ title: 'Yesterday', items: yesterday });
    if (last7Days.length > 0) groups.push({ title: 'Previous 7 Days', items: last7Days });
    if (older.length > 0) groups.push({ title: 'Older Conversations', items: older });

    return groups;
  };

  const chatGroups = groupConversationsByDate();

  return (
    <div className="h-screen w-screen flex bg-white dark:bg-manoj-darkBg text-gray-900 dark:text-gray-100 overflow-hidden relative transition-colors duration-300">
      
      {/* File Drag and Drop Overlay */}
      {dragActive && (
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          className="absolute inset-0 bg-emerald-500/10 dark:bg-emerald-950/20 backdrop-blur-[3px] border-4 border-dashed border-emerald-500 z-50 flex items-center justify-center flex-col animate-fade-in"
        >
          <div className="p-8 rounded-3xl glass-effect border border-emerald-500/30 flex flex-col items-center gap-3 text-center pointer-events-none shadow-2xl">
            <div className="h-16 w-16 bg-emerald-500/10 rounded-2xl flex items-center justify-center text-emerald-500">
              <Paperclip size={36} />
            </div>
            <h2 className="text-xl font-bold text-emerald-600 dark:text-emerald-400">Drop files to attach</h2>
            <p className="text-xs text-gray-500 dark:text-neutral-400">Attach PDFs, images, docs (Limit 10MB)</p>
          </div>
        </div>
      )}

      {/* 1. LEFT SIDEBAR (ChatGPT Style) */}
      <aside
        className={`h-full flex-shrink-0 bg-neutral-900 text-neutral-200 flex flex-col border-r border-neutral-800 transition-all duration-300 relative z-30 ${
          sidebarOpen ? 'w-[260px]' : 'w-0 overflow-hidden border-none'
        } md:relative absolute md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0 w-[270px] shadow-2xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Sidebar Header */}
        <div className="p-3.5 flex items-center justify-between gap-2 border-b border-neutral-800">
          <button
            onClick={() => {
              createConversation('New Chat', activeModel);
              setMobileMenuOpen(false);
            }}
            className="flex-1 flex items-center gap-2 px-3 py-2.5 rounded-xl border border-neutral-700 hover:bg-neutral-800 text-sm font-semibold transition-all"
          >
            <Plus size={16} />
            <span>New Chat</span>
          </button>
          
          {/* Hide Sidebar Chevron */}
          <button
            onClick={() => setSidebarOpen(false)}
            className="p-2.5 rounded-xl hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors hidden md:block"
            title="Collapse Sidebar"
          >
            <ChevronLeft size={16} />
          </button>
        </div>

        {/* Sidebar Search Chats */}
        <div className="px-3.5 pt-3.5">
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-neutral-500">
              <Search size={14} />
            </span>
            <input
              type="text"
              placeholder="Search chat history..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-neutral-950 border border-neutral-800 rounded-lg text-xs placeholder-neutral-500 focus:outline-none focus:border-neutral-700 text-white transition-colors"
            />
          </div>
        </div>

        {/* Sidebar Conversations History List */}
        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-4">
          {chatsLoading && conversations.length === 0 ? (
            <div className="flex justify-center py-6 text-neutral-500">
              <div className="h-5 w-5 border-2 border-neutral-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : chatGroups.length === 0 ? (
            <div className="text-center py-8 text-xs text-neutral-500 font-light">No chats matching query.</div>
          ) : (
            chatGroups.map(group => (
              <div key={group.title} className="space-y-1">
                <h3 className="px-2.5 py-1 text-[10px] font-bold text-neutral-500 uppercase tracking-widest">{group.title}</h3>
                {group.items.map(conv => (
                  <div
                    key={conv.id}
                    className={`group relative flex items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors ${
                      activeChatId === conv.id
                        ? 'bg-neutral-800 text-white font-medium'
                        : 'text-neutral-400 hover:bg-neutral-800/60 hover:text-white'
                    }`}
                  >
                    {/* Select chat clickable zone */}
                    <div
                      onClick={() => {
                        selectConversation(conv.id);
                        setMobileMenuOpen(false);
                      }}
                      className="flex-1 min-w-0 pr-10 cursor-pointer"
                    >
                      {editingConvId === conv.id ? (
                        <input
                          type="text"
                          value={renameVal}
                          onChange={e => setRenameVal(e.target.value)}
                          onBlur={() => {
                            if (renameVal.trim() && renameVal !== conv.title) {
                              renameConversation(conv.id, renameVal);
                            }
                            setEditingConvId(null);
                          }}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              if (renameVal.trim() && renameVal !== conv.title) {
                                renameConversation(conv.id, renameVal);
                              }
                              setEditingConvId(null);
                            }
                          }}
                          autoFocus
                          className="bg-neutral-950 border border-neutral-700 rounded px-1.5 py-0.5 text-white w-full outline-none"
                        />
                      ) : (
                        <span className="block truncate">{conv.title}</span>
                      )}
                    </div>

                    {/* Chat operational icons (hover triggers) */}
                    {editingConvId !== conv.id && (
                      <div className="absolute right-2 opacity-0 group-hover:opacity-100 flex items-center gap-1 bg-neutral-800 group-hover:bg-neutral-900 rounded p-0.5 transition-opacity pl-1.5">
                        <button
                          onClick={() => {
                            setEditingConvId(conv.id);
                            setRenameVal(conv.title);
                          }}
                          className="p-1 rounded text-neutral-400 hover:text-white"
                          title="Rename"
                        >
                          <FileText size={12} />
                        </button>
                        <button
                          onClick={() => togglePinConversation(conv.id)}
                          className={`p-1 rounded ${conv.isPinned ? 'text-emerald-400' : 'text-neutral-400 hover:text-white'}`}
                          title={conv.isPinned ? 'Unpin' : 'Pin'}
                        >
                          <Pin size={12} />
                        </button>
                        <button
                          onClick={() => toggleFavoriteConversation(conv.id)}
                          className={`p-1 rounded ${conv.isFavorite ? 'text-yellow-400' : 'text-neutral-400 hover:text-white'}`}
                          title={conv.isFavorite ? 'Remove Favorite' : 'Favorite'}
                        >
                          <Star size={12} />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm('Delete this conversation?')) deleteConversation(conv.id);
                          }}
                          className="p-1 rounded text-neutral-400 hover:text-red-400"
                          title="Delete"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        {/* Sidebar Footer User Widget */}
        <div className="border-t border-neutral-800 p-3 relative">
          <div className="flex items-center justify-between gap-2.5">
            <div
              onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
              className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0 hover:bg-neutral-800 p-1.5 rounded-xl transition-colors"
            >
              <img
                src={user?.avatarUrl || 'https://api.dicebear.com/7.x/adventurer/svg?seed=Manoj'}
                alt="Avatar"
                className="h-8.5 w-8.5 rounded-xl object-cover bg-neutral-800 flex-shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">{user?.username}</p>
                <p className="text-[10px] text-neutral-500 truncate">{user?.email}</p>
              </div>
            </div>

            {/* Profile context menu toggle */}
            <button
              onClick={() => setSettingsOpen(true)}
              className="p-2.5 rounded-xl hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
              title="Settings"
            >
              <Settings size={16} />
            </button>
          </div>

          {/* Profile Dropdown Popup menu */}
          <AnimatePresence>
            {profileDropdownOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setProfileDropdownOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute bottom-16 left-3 right-3 bg-neutral-950 border border-neutral-800 rounded-2xl p-1.5 shadow-2xl z-20 space-y-0.5"
                >
                  <button
                    onClick={() => {
                      setProfileOpen(true);
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl hover:bg-neutral-800 text-xs font-semibold text-neutral-300 hover:text-white transition-all text-left"
                  >
                    <UserIcon size={14} />
                    <span>My Profile</span>
                  </button>
                  <button
                    onClick={() => {
                      setSettingsOpen(true);
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl hover:bg-neutral-800 text-xs font-semibold text-neutral-300 hover:text-white transition-all text-left"
                  >
                    <Settings size={14} />
                    <span>Settings & Presets</span>
                  </button>
                  <div className="h-px bg-neutral-800 my-1" />
                  <button
                    onClick={() => {
                      logout();
                      setProfileDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl hover:bg-neutral-800 text-xs font-semibold text-red-400 hover:text-red-300 transition-all text-left"
                  >
                    <LogOut size={14} />
                    <span>Sign Out</span>
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </aside>

      {/* Mobile Drawer Overlay mask */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* 2. MAIN CHAT AREA */}
      <div className="flex-1 flex flex-col h-full bg-white dark:bg-manoj-darkBg transition-colors relative z-10">
        
        {/* Main Area Header bar */}
        <header className="h-14 border-b border-gray-200 dark:border-manoj-darkBorder flex items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            {/* Show Sidebar Toggle (Desktop) */}
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-2 rounded-xl border border-gray-200 dark:border-manoj-darkBorder hover:bg-gray-100 dark:hover:bg-manoj-darkCard text-gray-600 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white transition-all hidden md:block"
                title="Expand Sidebar"
              >
                <ChevronRight size={16} />
              </button>
            )}
            {/* Mobile Hamburger menu toggle */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 rounded-xl border border-gray-200 dark:border-manoj-darkBorder hover:bg-gray-100 dark:hover:bg-manoj-darkCard text-gray-600 dark:text-neutral-400 transition-all md:hidden"
            >
              <Menu size={16} />
            </button>

            {/* Model Selector Dropdown */}
            <div className="relative">
              <select
                value={activeModel}
                onChange={e => {
                  setActiveModel(e.target.value);
                  // Update model choice in DB if active conversation exists
                  if (activeChatId) {
                    renameConversation(activeChatId, undefined as any); // trigger patch (will modify model internally)
                  }
                }}
                className="pl-3.5 pr-8 py-1.5 bg-gray-100 dark:bg-manoj-darkCard border border-gray-200 dark:border-manoj-darkBorder rounded-xl text-xs font-semibold text-gray-700 dark:text-neutral-300 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer appearance-none"
              >
                <option value="manoj-ai">Manoj AI (Standard)</option>
                <option value="gpt-4o">GPT-4o (Premium)</option>
                <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
              </select>
              <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none text-gray-400">
                <ChevronRight size={12} className="rotate-90" />
              </div>
            </div>
          </div>

          {/* Active Chat Header Details */}
          {activeChatId && (
            <div className="flex items-center gap-1.5">
              
              {/* Pin Status indicator toggle */}
              <button
                onClick={() => togglePinConversation(activeChatId)}
                className={`p-2 rounded-xl border border-gray-200 dark:border-manoj-darkBorder transition-all hover:bg-gray-100 dark:hover:bg-manoj-darkCard ${
                  conversations.find(c => c.id === activeChatId)?.isPinned
                    ? 'text-emerald-500'
                    : 'text-gray-400 dark:text-neutral-500'
                }`}
                title="Pin Conversation"
              >
                <Pin size={14} />
              </button>

              {/* Favorite toggle indicator */}
              <button
                onClick={() => toggleFavoriteConversation(activeChatId)}
                className={`p-2 rounded-xl border border-gray-200 dark:border-manoj-darkBorder transition-all hover:bg-gray-100 dark:hover:bg-manoj-darkCard ${
                  conversations.find(c => c.id === activeChatId)?.isFavorite
                    ? 'text-yellow-500'
                    : 'text-gray-400 dark:text-neutral-500'
                }`}
                title="Add to Favorites"
              >
                <Star size={14} />
              </button>

              {/* Export Button */}
              {messages.length > 0 && (
                <button
                  onClick={exportChatAsTXT}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-manoj-darkBorder text-xs text-gray-600 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-manoj-darkCard transition-all"
                  title="Export Chat History as Text"
                >
                  <Download size={14} />
                  <span className="hidden sm:inline">Export</span>
                </button>
              )}
            </div>
          )}
        </header>

        {/* Messaging Area Panel */}
        <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8 space-y-6">
          {messagesLoading && messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-3">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-emerald-500 border-t-transparent" />
              <p className="text-xs text-gray-400">Loading conversation history...</p>
            </div>
          ) : messages.length === 0 ? (
            
            // Welcome Screen
            <div className="max-w-2xl mx-auto h-full flex flex-col justify-center items-center text-center pb-12">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.5 }}
                className="h-16 w-16 bg-emerald-500 flex items-center justify-center rounded-3xl shadow-xl shadow-emerald-500/20 text-white mb-6"
              >
                <Bot size={36} className="animate-pulse-slow" />
              </motion.div>
              
              <h1 className="text-3xl font-extrabold tracking-tight mb-2 text-gray-950 dark:text-white">
                How can I assist you, {user?.username}?
              </h1>
              <p className="text-sm text-gray-500 dark:text-neutral-400 mb-8 max-w-sm">
                I am <span className="text-emerald-500 font-bold">Manoj AI</span>, your custom personal assistant. Ask me questions, request custom codes, or upload document PDFs.
              </p>

              {/* Prompt Suggestions Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
                <div
                  onClick={() => setInputVal('Write a TypeScript function to check if a string is a palindrome.')}
                  className="p-4 rounded-2xl border border-gray-200 dark:border-manoj-darkBorder hover:border-emerald-500 dark:hover:border-emerald-500/50 bg-gray-50 dark:bg-manoj-darkCard text-left cursor-pointer hover:shadow-md transition-all group"
                >
                  <p className="text-xs font-bold text-emerald-500 uppercase tracking-wider mb-1">Code Helper</p>
                  <p className="text-xs text-gray-500 dark:text-neutral-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">"Write a TypeScript palindrome function..."</p>
                </div>
                <div
                  onClick={() => setInputVal('Compare React Server Components (RSC) vs Next.js SSR in a table.')}
                  className="p-4 rounded-2xl border border-gray-200 dark:border-manoj-darkBorder hover:border-emerald-500 dark:hover:border-emerald-500/50 bg-gray-50 dark:bg-manoj-darkCard text-left cursor-pointer hover:shadow-md transition-all group"
                >
                  <p className="text-xs font-bold text-emerald-500 uppercase tracking-wider mb-1">Data Compare</p>
                  <p className="text-xs text-gray-500 dark:text-neutral-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">"Compare RSC vs SSR in a table format..."</p>
                </div>
                <div
                  onClick={() => setInputVal('Create a complete system design overview for a real-time messaging application.')}
                  className="p-4 rounded-2xl border border-gray-200 dark:border-manoj-darkBorder hover:border-emerald-500 dark:hover:border-emerald-500/50 bg-gray-50 dark:bg-manoj-darkCard text-left cursor-pointer hover:shadow-md transition-all group"
                >
                  <p className="text-xs font-bold text-emerald-500 uppercase tracking-wider mb-1">System Design</p>
                  <p className="text-xs text-gray-500 dark:text-neutral-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">"Design a real-time messaging server layout..."</p>
                </div>
                <div
                  onClick={() => setInputVal('Write a summary comparing vertical and horizontal scaling database concepts.')}
                  className="p-4 rounded-2xl border border-gray-200 dark:border-manoj-darkBorder hover:border-emerald-500 dark:hover:border-emerald-500/50 bg-gray-50 dark:bg-manoj-darkCard text-left cursor-pointer hover:shadow-md transition-all group"
                >
                  <p className="text-xs font-bold text-emerald-500 uppercase tracking-wider mb-1">Database Theory</p>
                  <p className="text-xs text-gray-500 dark:text-neutral-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">"Write a summary on database scaling types..."</p>
                </div>
              </div>
            </div>
          ) : (
            
            // Conversation Dialogue Bubbles
            <div className="max-w-3xl mx-auto space-y-6">
              {messages.map((msg, index) => {
                const isUser = msg.role === 'user';
                return (
                  <motion.div
                    key={msg.id || index}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className={`flex items-start gap-4 ${isUser ? 'flex-row-reverse' : ''}`}
                  >
                    {/* Bubble Avatar */}
                    {isUser ? (
                      <img
                        src={user?.avatarUrl || 'https://api.dicebear.com/7.x/adventurer/svg?seed=Manoj'}
                        alt="User"
                        className="h-9 w-9 rounded-xl object-cover border border-gray-200 dark:border-manoj-darkBorder bg-gray-100 flex-shrink-0"
                      />
                    ) : (
                      <div className="h-9 w-9 bg-emerald-500 text-white rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/10 flex-shrink-0">
                        <Bot size={18} />
                      </div>
                    )}

                    {/* Bubble Container */}
                    <div className="flex flex-col max-w-[85%] space-y-1">
                      
                      {/* Attached files preview */}
                      {msg.files && msg.files.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-1.5 justify-end">
                          {msg.files.map((file, fIdx) => {
                            const isImage = file.type.startsWith('image/');
                            return (
                              <a
                                key={fIdx}
                                href={file.url}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-2 p-2 rounded-xl bg-gray-100 dark:bg-manoj-darkCard border border-gray-200 dark:border-manoj-darkBorder hover:border-emerald-500 transition-colors text-xs"
                              >
                                {isImage ? <ImageIcon size={14} /> : <FileText size={14} />}
                                <span className="max-w-[120px] truncate font-medium">{file.name}</span>
                              </a>
                            );
                          })}
                        </div>
                      )}

                      <div
                        className={`rounded-2xl px-4 py-3 text-sm md:text-base leading-relaxed ${
                          isUser
                            ? 'bg-emerald-600 text-white shadow-md rounded-tr-none'
                            : 'bg-gray-150 dark:bg-manoj-darkCard text-gray-800 dark:text-neutral-200 rounded-tl-none border border-gray-100 dark:border-manoj-darkBorder'
                        }`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        ) : (
                          <MarkdownRenderer content={msg.content} />
                        )}
                      </div>

                      {/* Bubble Action Controls (Assistant bubbles) */}
                      {!isUser && msg.id !== 'temp-assistant-msg' && (
                        <div className="flex items-center gap-2 text-neutral-400 dark:text-neutral-500 text-xs pl-1 pt-1 opacity-0 hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          
                          {/* Copy bubble content */}
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(msg.content);
                              alert('Response copied to clipboard.');
                            }}
                            className="p-1 rounded hover:text-emerald-500 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-all"
                            title="Copy Response"
                          >
                            <Copy size={12} />
                          </button>

                          {/* Speak Bubble text */}
                          <button
                            onClick={() => playTextToSpeech(msg.content)}
                            className="p-1 rounded hover:text-emerald-500 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-all"
                            title="Speak Response (TTS)"
                          >
                            <Volume2 size={12} />
                          </button>

                          {/* Regenerate if this is the last bubble in chat */}
                          {index === messages.length - 1 && (
                            <button
                              onClick={regenerateLastResponse}
                              className="p-1 rounded hover:text-emerald-500 hover:bg-gray-100 dark:hover:bg-neutral-800 transition-all"
                              title="Regenerate Response"
                            >
                              <RefreshCw size={12} />
                            </button>
                          )}
                          <span className="text-[10px] text-neutral-400/70 ml-2">
                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}

              {/* Streaming loading skeleton */}
              {isStreaming && messages[messages.length - 1]?.id !== 'temp-assistant-msg' && (
                <div className="flex items-start gap-4">
                  <div className="h-9 w-9 bg-emerald-500 text-white rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/10 flex-shrink-0">
                    <Bot size={18} />
                  </div>
                  <div className="max-w-[85%] rounded-2xl rounded-tl-none bg-gray-100 dark:bg-manoj-darkCard border border-gray-200 dark:border-manoj-darkBorder p-4 space-y-2 flex-1">
                    <div className="h-3.5 bg-gray-300 dark:bg-neutral-700 rounded-lg w-2/3 animate-pulse" />
                    <div className="h-3.5 bg-gray-300 dark:bg-neutral-700 rounded-lg w-5/6 animate-pulse" />
                    <div className="h-3.5 bg-gray-300 dark:bg-neutral-700 rounded-lg w-1/2 animate-pulse animate-delay-150" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input area block */}
        <div className="px-4 pb-4 md:px-8 max-w-3xl mx-auto w-full relative z-20">
          <form onSubmit={handleSend} className="relative">
            
            {/* Display list of attached uploaded files in input container */}
            {attachedFiles.length > 0 && (
              <div className="flex flex-wrap gap-2 p-2 bg-gray-50 dark:bg-neutral-900 border-t border-x border-gray-200 dark:border-manoj-darkBorder rounded-t-2xl">
                {attachedFiles.map((file, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 bg-white dark:bg-manoj-darkCard border border-gray-200 dark:border-manoj-darkBorder rounded-xl text-xs font-semibold"
                  >
                    <span className="max-w-[120px] truncate">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => removeAttachedFile(file.url)}
                      className="p-0.5 rounded-full hover:bg-gray-100 dark:hover:bg-neutral-800 text-neutral-400 hover:text-red-500"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Main Textarea Container */}
            <div className={`flex items-end gap-2 p-2.5 bg-gray-50 dark:bg-manoj-darkCard border border-gray-200 dark:border-manoj-darkBorder shadow-lg ${
              attachedFiles.length > 0 ? 'rounded-b-2xl border-t-neutral-100 dark:border-t-neutral-800' : 'rounded-2xl'
            } focus-within:border-emerald-500 dark:focus-within:border-emerald-500 transition-colors`}>
              
              {/* Attachment Picker */}
              <div className="relative">
                <input
                  type="file"
                  id="file-upload"
                  onChange={handleFileInput}
                  className="hidden"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.txt"
                />
                <label
                  htmlFor="file-upload"
                  className={`p-2.5 rounded-xl hover:bg-gray-200 dark:hover:bg-neutral-800 text-gray-500 hover:text-gray-900 dark:text-neutral-400 dark:hover:text-white transition-all cursor-pointer flex items-center justify-center ${
                    uploading ? 'animate-pulse' : ''
                  }`}
                  title="Upload PDF, Image, or Doc"
                >
                  <Paperclip size={18} />
                </label>
              </div>

              {/* Voice Recoder Trigger mic */}
              <button
                type="button"
                onClick={toggleRecording}
                className={`p-2.5 rounded-xl transition-all flex items-center justify-center ${
                  isRecording
                    ? 'bg-red-500 text-white voice-recording'
                    : 'hover:bg-gray-200 dark:hover:bg-neutral-800 text-gray-500 hover:text-gray-900 dark:text-neutral-400 dark:hover:text-white'
                }`}
                title={isRecording ? 'Stop Recording' : 'Record voice note (STT)'}
              >
                {isRecording ? <MicOff size={18} /> : <Mic size={18} />}
              </button>

              {/* Text Input textarea */}
              <textarea
                rows={1}
                value={inputVal}
                onChange={e => setInputVal(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isRecording ? 'Listening...' : `Message Manoj AI... (${activeModelName})`}
                disabled={isRecording}
                className="flex-1 max-h-[160px] min-h-[40px] py-2 bg-transparent text-sm md:text-base border-none focus:outline-none outline-none resize-none text-gray-800 dark:text-neutral-100"
              />

              {/* Token Counter indicator / Submission Arrow */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-gray-400 dark:text-neutral-500 hidden sm:inline select-none">
                  {inputVal.length} chars
                </span>
                <button
                  type="submit"
                  disabled={isStreaming || (!inputVal.trim() && attachedFiles.length === 0)}
                  className="p-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl disabled:bg-gray-200 dark:disabled:bg-neutral-800 disabled:text-gray-400 dark:disabled:text-neutral-600 transition-colors shadow shadow-emerald-600/10 flex items-center justify-center"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          </form>
          
          {/* Warning disclaimer footer */}
          <p className="text-[10px] text-center text-gray-400 dark:text-neutral-500 mt-2 select-none font-light">
            Manoj AI can make mistakes. Verify important information.
          </p>
        </div>
      </div>

      {/* 3. MODALS */}
      {/* settings overlay modal */}
      <AnimatePresence>
        {settingsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/60 backdrop-blur-[2px]">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-xl bg-white dark:bg-manoj-darkCard rounded-3xl border border-gray-200 dark:border-manoj-darkBorder p-6 shadow-2xl space-y-6"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Settings size={20} className="text-emerald-500" />
                  <h2 className="text-lg font-bold">Settings & Presets</h2>
                </div>
                <button
                  onClick={() => setSettingsOpen(false)}
                  className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4 max-h-[400px] overflow-y-auto pr-1">
                {/* 1. Theme Selection */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl border border-gray-100 dark:border-manoj-darkBorder">
                  <div>
                    <h3 className="text-sm font-bold">Color Theme</h3>
                    <p className="text-xs text-neutral-400 font-light">Switch between light and dark display mode.</p>
                  </div>
                  <button
                    onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                    className="p-2.5 rounded-xl bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-300 hover:bg-emerald-500 hover:text-white transition-all flex items-center gap-2"
                  >
                    {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
                    <span className="text-xs font-semibold capitalize">{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                  </button>
                </div>

                {/* 2. System Instructions */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 dark:text-neutral-300">
                    Custom System Prompt
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Instructions that direct the AI how to behave (e.g. 'Speak like a pirate')..."
                    value={tempPrompt}
                    onChange={e => setTempPrompt(e.target.value)}
                    className="w-full p-3.5 bg-gray-50 dark:bg-manoj-darkBg border border-gray-200 dark:border-manoj-darkBorder rounded-xl text-xs md:text-sm focus:outline-none focus:border-emerald-500 transition-colors resize-none"
                  />
                  <p className="text-[10px] text-neutral-500 leading-normal font-light">
                    These instructions override standard behavior for Manoj AI responses.
                  </p>
                </div>

                {/* 3. API Key Override */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 dark:text-neutral-300">
                    Custom OpenAI API Key (Optional)
                  </label>
                  <input
                    type="password"
                    placeholder="sk-proj-..."
                    value={tempApiKey}
                    onChange={e => setTempApiKey(e.target.value)}
                    className="w-full p-3.5 bg-gray-50 dark:bg-manoj-darkBg border border-gray-200 dark:border-manoj-darkBorder rounded-xl text-xs md:text-sm focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                  <p className="text-[10px] text-neutral-500 leading-normal font-light">
                    Providing a personal key switches responses from simulation to your own live GPT quota. Key is stored locally in your database profile settings securely.
                  </p>
                </div>

                {/* 4. Language Selection */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 dark:text-neutral-300">
                    Primary Chat Language
                  </label>
                  <select
                    value={tempLang}
                    onChange={e => setTempLang(e.target.value)}
                    className="w-full p-3.5 bg-gray-50 dark:bg-manoj-darkBg border border-gray-200 dark:border-manoj-darkBorder rounded-xl text-xs focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="en">English (US)</option>
                    <option value="es">Español (ES)</option>
                    <option value="fr">Français (FR)</option>
                  </select>
                </div>
              </div>

              {/* Modal Footer Controls */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-150 dark:border-neutral-800">
                <button
                  onClick={() => setSettingsOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl hover:bg-gray-100 dark:hover:bg-neutral-800 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={saveSettings}
                  className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-all shadow-md shadow-emerald-600/10 hover:shadow-emerald-500/20"
                >
                  Save settings
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* profile customization overlay modal */}
      <AnimatePresence>
        {profileOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/60 backdrop-blur-[2px]">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-white dark:bg-manoj-darkCard rounded-3xl border border-gray-200 dark:border-manoj-darkBorder p-6 shadow-2xl space-y-6"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserIcon size={20} className="text-emerald-500" />
                  <h2 className="text-lg font-bold">My Profile Details</h2>
                </div>
                <button
                  onClick={() => setProfileOpen(false)}
                  className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleProfileSubmit} className="space-y-4">
                
                {/* Form Message notifications */}
                {profileMsg && (
                  <div className={`p-3.5 rounded-xl text-xs font-medium border ${
                    profileMsg.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/30 text-emerald-600 dark:text-emerald-400'
                      : 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/30 text-red-600 dark:text-red-400'
                  }`}>
                    {profileMsg.text}
                  </div>
                )}

                {/* Username */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 dark:text-neutral-300">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={tempUsername}
                    onChange={e => setTempUsername(e.target.value)}
                    className="w-full p-3 bg-gray-50 dark:bg-manoj-darkBg border border-gray-200 dark:border-manoj-darkBorder rounded-xl text-xs focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                </div>

                {/* Avatar URL */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 dark:text-neutral-300">
                    Avatar Image URL
                  </label>
                  <input
                    type="text"
                    value={tempAvatar}
                    onChange={e => setTempAvatar(e.target.value)}
                    className="w-full p-3 bg-gray-50 dark:bg-manoj-darkBg border border-gray-200 dark:border-manoj-darkBorder rounded-xl text-xs focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                  <p className="text-[10px] text-neutral-500 leading-normal font-light">
                    Supply a custom PNG/SVG address to replace default generated icon.
                  </p>
                </div>

                {/* Change Password */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 dark:text-neutral-300">
                    New Password (Leave blank to keep current)
                  </label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={tempPassword}
                    onChange={e => setTempPassword(e.target.value)}
                    className="w-full p-3 bg-gray-50 dark:bg-manoj-darkBg border border-gray-200 dark:border-manoj-darkBorder rounded-xl text-xs focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                </div>

                {/* Submit button */}
                <button
                  type="submit"
                  className="w-full py-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-all shadow-md shadow-emerald-600/10 hover:shadow-emerald-500/20"
                >
                  Save profile modifications
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
