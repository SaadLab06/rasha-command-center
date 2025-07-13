import { useState, useRef, useEffect } from "react";
import { Send, Mic, Image, Settings, Check, X, Clock, MessageSquarePlus, History, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useToast } from "@/hooks/use-toast";
import { Link } from "react-router-dom";

interface Message {
  id: string;
  content: string;
  type: "text" | "voice" | "image";
  timestamp: Date;
  status: "sending" | "sent" | "failed";
  file?: File;
  sender: "user" | "ai";
}

interface ChatSession {
  chat_id: string;
  last_activity: string;
  message_count: number;
}

const Dashboard = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [showChatHistory, setShowChatHistory] = useState(false);
  const [currentChatId, setCurrentChatId] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const webhookUrl = localStorage.getItem("webhookUrl") || "https://saadzd.app.n8n.cloud/webhook/getmsg";
  const historyUrl = localStorage.getItem("chatHistoryUrl") || "https://saadzd.app.n8n.cloud/webhook/get-history";
  const listChatsUrl = localStorage.getItem("listChatsUrl") || "https://saadzd.app.n8n.cloud/webhook/list-chats";
  
  // Generate a persistent session ID based on device characteristics
  const generateDeviceFingerprint = () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx?.fillText('fingerprint', 10, 10);
    const canvasFingerprint = canvas.toDataURL();
    
    const deviceInfo = [
      navigator.userAgent,
      navigator.language,
      screen.width + 'x' + screen.height,
      new Date().getTimezoneOffset(),
      canvasFingerprint.slice(-50) // Last 50 chars of canvas fingerprint
    ].join('|');
    
    // Simple hash function
    let hash = 0;
    for (let i = 0; i < deviceInfo.length; i++) {
      const char = deviceInfo.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    
    return Math.abs(hash).toString(36);
  };

  const [sessionId, setSessionId] = useState(() => {
    return localStorage.getItem("sessionId") || (() => {
      const deviceFingerprint = generateDeviceFingerprint();
      const newSessionId = `session_${deviceFingerprint}_${Date.now()}`;
      localStorage.setItem("sessionId", newSessionId);
      return newSessionId;
    })();
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    loadChatHistory();
    loadChatSessions();
  }, []);

  useEffect(() => {
    setCurrentChatId(sessionId);
  }, [sessionId]);

  const loadChatHistory = async (currentSessionId: string = sessionId) => {
    try {
      setIsLoading(true);
      const url = `${historyUrl}?sessionId=${encodeURIComponent(currentSessionId)}`;
      console.log("Loading chat history for session:", currentSessionId);
      console.log("Full URL:", url);
      
      const response = await fetch(url);
      console.log("Response status:", response.status);
      console.log("Response headers:", Object.fromEntries(response.headers.entries()));
      
      if (response.ok) {
        const responseText = await response.text();
        console.log("Raw response text:", responseText);
        
        let historyData;
        try {
          historyData = JSON.parse(responseText);
        } catch (parseError) {
          console.error("JSON parse error:", parseError);
          console.log("Response was not valid JSON:", responseText);
          return;
        }
        
        console.log("Parsed history data:", historyData);
        console.log("Data type:", typeof historyData);
        console.log("Is array:", Array.isArray(historyData));
        
        if (Array.isArray(historyData) && historyData.length > 0) {
          console.log("Processing messages:", historyData);
          const loadedMessages: Message[] = historyData.map((item: any) => ({
            id: item.id || Date.now().toString(),
            content: item.content || item.message || "",
            type: item.type || "text",
            timestamp: new Date(item.timestamp || Date.now()),
            status: "sent" as const,
            file: undefined,
            sender: item.sender || "user",
          }));
          setMessages(loadedMessages);
          console.log("Successfully loaded messages:", loadedMessages);
        } else {
          console.log("No messages found or empty array");
          setMessages([]);
        }
      } else {
        console.error("Response not ok:", response.status, response.statusText);
        const errorText = await response.text();
        console.error("Error response:", errorText);
      }
    } catch (error) {
      console.error("Failed to load chat history:", error);
      setMessages([]);
    } finally {
      setIsLoading(false);
    }
  };

  const loadChatSessions = async () => {
    try {
      const response = await fetch(listChatsUrl);
      if (response.ok) {
        const sessions = await response.json();
        if (Array.isArray(sessions)) {
          setChatSessions(sessions);
        }
      }
    } catch (error) {
      console.log("Could not load chat sessions:", error);
    }
  };

  const selectChat = (chatId: string) => {
    setSessionId(chatId);
    localStorage.setItem("sessionId", chatId);
    loadChatHistory(chatId);
    setShowChatHistory(false);
    
    toast({
      title: "Chat loaded",
      description: `Switched to chat: ${chatId}`,
    });
  };

  const startNewChat = () => {
    const deviceFingerprint = generateDeviceFingerprint();
    const newSessionId = `session_${deviceFingerprint}_${Date.now()}`;
    
    // Update session ID
    setSessionId(newSessionId);
    localStorage.setItem("sessionId", newSessionId);
    
    // Clear messages and reload sessions
    setMessages([]);
    setInputText("");
    loadChatSessions();
    
    toast({
      title: "New chat started",
      description: "You can now start a fresh conversation.",
    });
    
    console.log("Started new chat with session:", newSessionId);
  };

  const sendToWebhook = async (message: Message) => {
    try {
      console.log("Sending to webhook:", webhookUrl);
      
      const payload = {
        message: message.content,
        type: message.type,
        timestamp: message.timestamp.toISOString(),
        messageId: message.id,
        sessionId: sessionId
      };

      console.log("Sending payload:", payload);

      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      console.log("Response status:", response.status);
      console.log("Response ok:", response.ok);

      if (response.ok) {
        updateMessageStatus(message.id, "sent");
        console.log("Message sent successfully to webhook");
        
        // Handle AI response
        const responseData = await response.json();
        console.log("Webhook response:", responseData);
        console.log("Response type:", typeof responseData);
        console.log("Is array:", Array.isArray(responseData));
        
        let aiMessage = "";
        
        // Handle different response formats from n8n
        if (Array.isArray(responseData)) {
          if (responseData.length > 0) {
            // Check for output property (your workflow format)
            if (responseData[0].output) {
              aiMessage = responseData[0].output;
            } 
            // Check for direct text property 
            else if (typeof responseData[0] === "string") {
              aiMessage = responseData[0];
            }
            // Check for text property
            else if (responseData[0].text) {
              aiMessage = responseData[0].text;
            }
            // Use the entire object as string if it's the AI response
            else if (responseData[0]) {
              aiMessage = JSON.stringify(responseData[0]);
            }
          }
        } 
        // Handle direct string response
        else if (typeof responseData === "string") {
          aiMessage = responseData;
        }
        // Handle object with output property
        else if (responseData?.output) {
          aiMessage = responseData.output;
        }
        // Handle object with text property
        else if (responseData?.text) {
          aiMessage = responseData.text;
        }
        
        console.log("Extracted AI message:", aiMessage);
        
        if (aiMessage && aiMessage.trim()) {
          const aiResponse: Message = {
            id: `ai_${Date.now()}`,
            content: aiMessage,
            type: "text",
            timestamp: new Date(),
            status: "sent",
            sender: "ai",
          };
          
          setMessages(prev => [...prev, aiResponse]);
          
          toast({
            title: "Message sent",
            description: "Your message was delivered and Rasha responded.",
          });
        } else {
          console.log("No AI message found in response");
          toast({
            title: "Message sent", 
            description: "Your message was delivered successfully.",
          });
        }
      } else {
        const responseText = await response.text();
        console.error("Response error:", responseText);
        throw new Error(`HTTP ${response.status}: ${responseText}`);
      }
    } catch (error) {
      console.error("Failed to send message:", error);
      updateMessageStatus(message.id, "failed");
      toast({
        title: "Failed to send message",
        description: "Please check your connection and try again.",
        variant: "destructive",
      });
    }
  };

  const updateMessageStatus = (messageId: string, status: Message["status"]) => {
    setMessages(prev => 
      prev.map(msg => 
        msg.id === messageId ? { ...msg, status } : msg
      )
    );
  };

  const addMessage = (content: string, type: Message["type"], file?: File) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      content,
      type,
      timestamp: new Date(),
      status: "sending",
      file,
      sender: "user",
    };

    setMessages(prev => [...prev, newMessage]);
    sendToWebhook(newMessage);
  };

  const handleSendText = () => {
    if (inputText.trim()) {
      addMessage(inputText, "text");
      setInputText("");
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendText();
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const audioChunks: Blob[] = [];

      recorder.ondataavailable = (event) => {
        audioChunks.push(event.data);
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunks, { type: "audio/wav" });
        const audioFile = new File([audioBlob], `voice-${Date.now()}.wav`, { type: "audio/wav" });
        addMessage("Voice message", "voice", audioFile);
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
    } catch (error) {
      console.error("Error accessing microphone:", error);
      toast({
        title: "Microphone Error",
        description: "Unable to access microphone. Please check permissions.",
        variant: "destructive",
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
      setMediaRecorder(null);
      setIsRecording(false);
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith("image/")) {
      addMessage(`Image: ${file.name}`, "image", file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const getStatusIcon = (status: Message["status"]) => {
    switch (status) {
      case "sending":
        return <Clock className="h-3 w-3 text-gray-400 animate-spin" />;
      case "sent":
        return <Check className="h-3 w-3 text-green-500" />;
      case "failed":
        return <X className="h-3 w-3 text-red-500" />;
    }
  };

  const getMessageIcon = (type: Message["type"]) => {
    switch (type) {
      case "voice":
        return <Mic className="h-4 w-4 text-blue-500" />;
      case "image":
        return <Image className="h-4 w-4 text-purple-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-800 transition-colors duration-300">
      {/* Header */}
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-blue-500 rounded-full flex items-center justify-center">
              <span className="text-white font-bold text-lg">R</span>
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">Rasha Assistant</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">Your personal AI assistant</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => setShowChatHistory(!showChatHistory)}
              className="hover:bg-purple-100 dark:hover:bg-purple-900"
            >
              <History className="h-4 w-4 mr-2" />
              Chat History
            </Button>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={startNewChat}
              className="hover:bg-purple-100 dark:hover:bg-purple-900"
            >
              <MessageSquarePlus className="h-4 w-4 mr-2" />
              New Chat
            </Button>
            <Link to="/settings">
              <Button variant="ghost" size="icon">
                <Settings className="h-5 w-5" />
              </Button>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Chat History Sidebar */}
      {showChatHistory && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm">
          <div className="fixed left-0 top-0 h-full w-80 bg-white dark:bg-gray-800 shadow-xl">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Chat History</h3>
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setShowChatHistory(false)}
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
            </div>
            
            <div className="p-4 space-y-2 overflow-y-auto h-[calc(100vh-80px)]">
              {chatSessions.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400 text-center mt-8">
                  No previous chats found
                </p>
              ) : (
                chatSessions.map((session) => (
                  <Button
                    key={session.chat_id}
                    variant={currentChatId === session.chat_id ? "default" : "ghost"}
                    className="w-full justify-start text-left p-3 h-auto"
                    onClick={() => selectChat(session.chat_id)}
                  >
                    <div className="flex flex-col items-start">
                      <div className="font-medium truncate w-full">
                        Chat: {session.chat_id.slice(-8)}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {session.message_count} messages • {new Date(session.last_activity).toLocaleDateString()}
                      </div>
                    </div>
                  </Button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Chat Area */}
      <div className="flex flex-col h-[calc(100vh-80px)]">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-8 h-8 border-4 border-purple-200 border-t-purple-500 rounded-full animate-spin mb-4"></div>
              <p className="text-gray-500 dark:text-gray-400">Loading chat history...</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-20 h-20 bg-gradient-to-r from-purple-500 to-blue-500 rounded-full flex items-center justify-center mb-4">
                <span className="text-white font-bold text-2xl">R</span>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                Welcome to Rasha Assistant
              </h2>
              <p className="text-gray-500 dark:text-gray-400 max-w-md">
                Start a conversation by sending a text message, voice note, or image. 
                I'm here to help with whatever you need!
              </p>
            </div>
          ) : (
            messages.map((message) => (
              <Card 
                key={message.id} 
                className={`p-4 max-w-md shadow-lg hover:shadow-xl transition-shadow duration-200 animate-fade-in ${
                  message.sender === "user" 
                    ? "ml-auto bg-gradient-to-r from-purple-500 to-blue-500 text-white" 
                    : "mr-auto bg-white dark:bg-gray-700 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-600"
                }`}
              >
                <div className="flex items-start space-x-3">
                  {message.sender === "ai" && (
                    <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-white font-bold text-sm">R</span>
                    </div>
                  )}
                  {message.sender === "user" && getMessageIcon(message.type)}
                  <div className="flex-1">
                    <p className="break-words whitespace-pre-wrap">{message.content}</p>
                    <div className="flex items-center justify-between mt-2 text-xs opacity-70">
                      <span>{message.timestamp.toLocaleTimeString()}</span>
                      {message.sender === "user" && getStatusIcon(message.status)}
                    </div>
                  </div>
                </div>
              </Card>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-md border-t border-gray-200 dark:border-gray-700 p-4">
          <div className="flex items-center space-x-3 max-w-4xl mx-auto">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
              className="hover:bg-purple-100 dark:hover:bg-purple-900"
            >
              <Image className="h-5 w-5" />
            </Button>
            
            <Button
              variant="ghost"
              size="icon"
              onClick={isRecording ? stopRecording : startRecording}
              className={`hover:bg-purple-100 dark:hover:bg-purple-900 ${
                isRecording ? "bg-red-100 dark:bg-red-900 text-red-600" : ""
              }`}
            >
              <Mic className={`h-5 w-5 ${isRecording ? "animate-pulse" : ""}`} />
            </Button>

            <div className="flex-1">
              <Input
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Type your message..."
                className="bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 focus:border-purple-500 dark:focus:border-purple-400"
              />
            </div>

            <Button
              onClick={handleSendText}
              disabled={!inputText.trim()}
              className="bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />
    </div>
  );
};

export default Dashboard;
