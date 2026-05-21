import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

export interface FileMetadata {
  name: string;
  type: string;
  size: number;
  url: string;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  files?: FileMetadata[];
  createdAt: string;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  model: string;
  isPinned: boolean;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ChatContextType {
  conversations: Conversation[];
  activeChatId: string | null;
  messages: Message[];
  chatsLoading: boolean;
  messagesLoading: boolean;
  isStreaming: boolean;
  activeModel: string;
  activeModelName: string;
  setActiveModel: (model: string) => void;
  loadConversations: () => Promise<void>;
  selectConversation: (id: string | null) => Promise<void>;
  createConversation: (title?: string, model?: string) => Promise<string | null>;
  renameConversation: (id: string, title: string) => Promise<void>;
  togglePinConversation: (id: string) => Promise<void>;
  toggleFavoriteConversation: (id: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  sendMessage: (content: string, files?: FileMetadata[]) => Promise<void>;
  regenerateLastResponse: () => Promise<void>;
  uploadFile: (file: File) => Promise<FileMetadata | null>;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

const MODEL_NAMES: Record<string, string> = {
  'manoj-ai': 'Manoj AI (Standard)',
  'gpt-4o': 'GPT-4o (Premium)',
  'gpt-3.5-turbo': 'GPT-3.5 Turbo',
};

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, isAuthenticated, systemPrompt } = useAuth();
  
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatsLoading, setChatsLoading] = useState<boolean>(false);
  const [messagesLoading, setMessagesLoading] = useState<boolean>(false);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [activeModel, setActiveModel] = useState<string>('manoj-ai');

  // Load conversations when logged in
  useEffect(() => {
    if (isAuthenticated) {
      loadConversations();
    } else {
      setConversations([]);
      setActiveChatId(null);
      setMessages([]);
    }
  }, [isAuthenticated]);

  // Load messages whenever active chat changes
  useEffect(() => {
    if (activeChatId && token) {
      loadMessages(activeChatId);
    } else {
      setMessages([]);
    }
  }, [activeChatId]);

  const loadConversations = async () => {
    if (!token) return;
    setChatsLoading(true);
    try {
      const res = await fetch('/api/chats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setConversations(data.conversations);
      }
    } catch (err) {
      console.error('Error loading conversations:', err);
    } finally {
      setChatsLoading(false);
    }
  };

  const loadMessages = async (chatId: string) => {
    if (!token) return;
    setMessagesLoading(true);
    try {
      const res = await fetch(`/api/chats/${chatId}/messages`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setMessages(data.messages);
      }
    } catch (err) {
      console.error('Error loading messages:', err);
    } finally {
      setMessagesLoading(false);
    }
  };

  const selectConversation = async (id: string | null) => {
    setActiveChatId(id);
    if (id) {
      const conv = conversations.find(c => c.id === id);
      if (conv) {
        setActiveModel(conv.model);
      }
    }
  };

  const createConversation = async (title?: string, model?: string) => {
    if (!token) return null;
    try {
      const res = await fetch('/api/chats', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: title || 'New Chat',
          model: model || activeModel
        })
      });
      const data = await res.json();
      if (res.ok) {
        setConversations(prev => [data.conversation, ...prev]);
        setActiveChatId(data.conversation.id);
        return data.conversation.id;
      }
      return null;
    } catch (err) {
      console.error('Error creating conversation:', err);
      return null;
    }
  };

  const renameConversation = async (id: string, newTitle: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/chats/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ title: newTitle })
      });
      const data = await res.json();
      if (res.ok) {
        setConversations(prev => prev.map(c => c.id === id ? data.conversation : c));
      }
    } catch (err) {
      console.error('Error renaming conversation:', err);
    }
  };

  const togglePinConversation = async (id: string) => {
    if (!token) return;
    const conv = conversations.find(c => c.id === id);
    if (!conv) return;
    try {
      const res = await fetch(`/api/chats/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ isPinned: !conv.isPinned })
      });
      const data = await res.json();
      if (res.ok) {
        setConversations(prev => prev.map(c => c.id === id ? data.conversation : c));
      }
    } catch (err) {
      console.error('Error pinning conversation:', err);
    }
  };

  const toggleFavoriteConversation = async (id: string) => {
    if (!token) return;
    const conv = conversations.find(c => c.id === id);
    if (!conv) return;
    try {
      const res = await fetch(`/api/chats/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ isFavorite: !conv.isFavorite })
      });
      const data = await res.json();
      if (res.ok) {
        setConversations(prev => prev.map(c => c.id === id ? data.conversation : c));
      }
    } catch (err) {
      console.error('Error favoriting conversation:', err);
    }
  };

  const deleteConversation = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/chats/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setConversations(prev => prev.filter(c => c.id !== id));
        if (activeChatId === id) {
          setActiveChatId(null);
          setMessages([]);
        }
      }
    } catch (err) {
      console.error('Error deleting conversation:', err);
    }
  };

  // Main streaming request logic
  const performStreamingCompletion = async (chatId: string) => {
    if (!token) return;
    setIsStreaming(true);

    // Append a temporary blank assistant message
    const tempAssistantId = 'temp-assistant-msg';
    setMessages(prev => [
      ...prev,
      {
        id: tempAssistantId,
        conversationId: chatId,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString()
      }
    ]);

    try {
      const url = `/api/chats/${chatId}/stream?model=${encodeURIComponent(activeModel)}&systemPrompt=${encodeURIComponent(systemPrompt || '')}`;
      
      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) {
        throw new Error('Failed to start response generation stream.');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No stream reader available.');

      const decoder = new TextDecoder('utf-8');
      let assistantResponse = '';
      let buffer = '';

      const processLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        if (trimmed.startsWith('data: ')) {
          try {
            const data = JSON.parse(trimmed.substring(6));
            if (data.text) {
              assistantResponse += data.text;
              setMessages(prev => prev.map(m => 
                m.id === tempAssistantId 
                  ? { ...m, content: assistantResponse } 
                  : m
              ));
            }
          } catch (e) {
            console.error('Failed to parse SSE JSON line:', trimmed, e);
          }
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          if (buffer.trim()) {
            processLine(buffer);
          }
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          processLine(line);
        }
      }

      // Re-load actual messages from backend to sync final generated message ID
      await loadMessages(chatId);
      await loadConversations(); // update dates/ordering
    } catch (err: any) {
      console.error('Streaming error:', err);
      setMessages(prev => prev.map(m => 
        m.id === tempAssistantId 
          ? { 
              ...m, 
              content: m.content + `\n\n⚠️ **Error generating response**: ${err?.message || 'Connection lost.'}` 
            } 
          : m
      ));
    } finally {
      setIsStreaming(false);
    }
  };

  const sendMessage = async (content: string, files?: FileMetadata[]) => {
    if (!token) return;
    
    let chatId = activeChatId;

    // Create a new conversation if none is active
    if (!chatId) {
      // Auto generate conversation title from content preview
      const previewTitle = content.split(' ').slice(0, 4).join(' ') + (content.split(' ').length > 4 ? '...' : '');
      chatId = await createConversation(previewTitle);
      if (!chatId) return;
    }

    // 1. Save user message in DB
    try {
      const res = await fetch(`/api/chats/${chatId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ content, files })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit user message.');
      }

      // Append user message to UI state immediately
      setMessages(prev => [...prev, data.message]);

      // 2. Fire the SSE streaming listener
      await performStreamingCompletion(chatId);
    } catch (err) {
      console.error(err);
    }
  };

  const regenerateLastResponse = async () => {
    if (!token || !activeChatId || isStreaming || messages.length === 0) return;

    // Remove the last message if it was an assistant response
    const lastMsg = messages[messages.length - 1];
    if (lastMsg.role !== 'assistant') return;

    // Remove last assistant message locally
    setMessages(prev => prev.slice(0, -1));

    // Fire generation again
    await performStreamingCompletion(activeChatId);
  };

  // Upload file helper
  const uploadFile = async (file: File): Promise<FileMetadata | null> => {
    if (!token) return null;
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/chats/upload', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        return {
          name: data.name,
          type: data.type,
          size: data.size,
          url: data.url
        };
      }
      return null;
    } catch (err) {
      console.error('File upload error:', err);
      return null;
    }
  };

  return (
    <ChatContext.Provider value={{
      conversations,
      activeChatId,
      messages,
      chatsLoading,
      messagesLoading,
      isStreaming,
      activeModel,
      activeModelName: MODEL_NAMES[activeModel] || activeModel,
      setActiveModel,
      loadConversations,
      selectConversation,
      createConversation,
      renameConversation,
      togglePinConversation,
      toggleFavoriteConversation,
      deleteConversation,
      sendMessage,
      regenerateLastResponse,
      uploadFile
    }}>
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};
