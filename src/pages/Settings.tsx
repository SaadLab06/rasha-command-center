
import { useState, useEffect } from "react";
import { ArrowLeft, Save, TestTube, Check, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useToast } from "@/hooks/use-toast";
import { Link, useNavigate } from "react-router-dom";

const Settings = () => {
  const [webhookUrl, setWebhookUrl] = useState("");
  const [chatHistoryUrl, setChatHistoryUrl] = useState("");
  const [listChatsUrl, setListChatsUrl] = useState("");
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<"success" | "error" | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    const storedUrl = localStorage.getItem("webhookUrl");
    const storedHistoryUrl = localStorage.getItem("chatHistoryUrl");
    const storedListChatsUrl = localStorage.getItem("listChatsUrl");
    
    if (storedUrl) {
      setWebhookUrl(storedUrl);
    } else {
      setWebhookUrl("https://saadzd.app.n8n.cloud/webhook/getmsg");
    }
    
    if (storedHistoryUrl) {
      setChatHistoryUrl(storedHistoryUrl);
    } else {
      setChatHistoryUrl("https://saadzd.app.n8n.cloud/webhook/get-history");
    }

    if (storedListChatsUrl) {
      setListChatsUrl(storedListChatsUrl);
    } else {
      setListChatsUrl("https://saadzd.app.n8n.cloud/webhook/list-chats");
    }
  }, []);

  const handleSave = () => {
    if (!webhookUrl.trim() || !chatHistoryUrl.trim() || !listChatsUrl.trim()) {
      toast({
        title: "Invalid URLs",
        description: "Please enter valid webhook URLs.",
        variant: "destructive",
      });
      return;
    }

    try {
      new URL(webhookUrl);
      new URL(chatHistoryUrl);
      new URL(listChatsUrl);
      localStorage.setItem("webhookUrl", webhookUrl);
      localStorage.setItem("chatHistoryUrl", chatHistoryUrl);
      localStorage.setItem("listChatsUrl", listChatsUrl);
      toast({
        title: "Settings Saved",
        description: "Your webhook URLs have been saved successfully.",
      });
    } catch (error) {
      toast({
        title: "Invalid URLs",
        description: "Please enter valid webhook URLs.",
        variant: "destructive",
      });
    }
  };

  const testConnection = async () => {
    if (!webhookUrl.trim()) {
      toast({
        title: "Invalid URL",
        description: "Please enter a webhook URL to test.",
        variant: "destructive",
      });
      return;
    }

    setIsTestingConnection(true);
    setTestResult(null);

    try {
      const formData = new FormData();
      formData.append("message", "Test connection from Rasha Assistant");
      formData.append("type", "test");
      formData.append("timestamp", new Date().toISOString());

      const response = await fetch(webhookUrl, {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        setTestResult("success");
        toast({
          title: "Connection Successful",
          description: "Your webhook is working correctly!",
        });
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error) {
      console.error("Connection test failed:", error);
      setTestResult("error");
      toast({
        title: "Connection Failed",
        description: "Unable to connect to the webhook. Please check the URL and try again.",
        variant: "destructive",
      });
    } finally {
      setIsTestingConnection(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-100 dark:from-gray-900 dark:to-gray-800 transition-colors duration-300">
      {/* Header */}
      <header className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">Settings</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">Configure your assistant</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Settings Content */}
      <div className="p-6 max-w-2xl mx-auto">
        <div className="space-y-6">
          {/* Webhook Configuration */}
          <Card className="shadow-lg hover:shadow-xl transition-shadow duration-200">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-gradient-to-r from-purple-500 to-blue-500 rounded-lg flex items-center justify-center">
                  <TestTube className="h-4 w-4 text-white" />
                </div>
                <span>Webhook Configuration</span>
              </CardTitle>
              <CardDescription>
                Configure the n8n webhook URL where your messages will be sent.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="webhook-url">Message Webhook URL</Label>
                <Input
                  id="webhook-url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://your-n8n-instance.com/webhook/getmsg"
                  className="font-mono text-sm"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="chat-history-url">Chat History Webhook URL</Label>
                <Input
                  id="chat-history-url"
                  value={chatHistoryUrl}
                  onChange={(e) => setChatHistoryUrl(e.target.value)}
                  placeholder="https://your-n8n-instance.com/webhook/get-history"
                  className="font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="list-chats-url">List Chats Webhook URL</Label>
                <Input
                  id="list-chats-url"
                  value={listChatsUrl}
                  onChange={(e) => setListChatsUrl(e.target.value)}
                  placeholder="https://your-n8n-instance.com/webhook/list-chats"
                  className="font-mono text-sm"
                />
              </div>

              <div className="flex items-center space-x-3">
                <Button
                  onClick={handleSave}
                  className="bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600"
                >
                  <Save className="h-4 w-4 mr-2" />
                  Save Settings
                </Button>

                <Button
                  variant="outline"
                  onClick={testConnection}
                  disabled={isTestingConnection}
                  className="border-purple-200 hover:bg-purple-50 dark:border-purple-700 dark:hover:bg-purple-900"
                >
                  {isTestingConnection ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <TestTube className="h-4 w-4 mr-2" />
                  )}
                  Test Connection
                </Button>

                {testResult && (
                  <div className="flex items-center">
                    {testResult === "success" ? (
                      <Check className="h-5 w-5 text-green-500" />
                    ) : (
                      <X className="h-5 w-5 text-red-500" />
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Information Card */}
          <Card className="border-blue-200 dark:border-blue-800">
            <CardHeader>
              <CardTitle className="text-blue-700 dark:text-blue-300">How it works</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-gray-600 dark:text-gray-300 space-y-2">
              <p>• Text messages are sent as form data with the message content</p>
              <p>• Voice recordings are uploaded as WAV files</p>
              <p>• Images are uploaded with their original format</p>
              <p>• All messages include a timestamp and message type</p>
              <p>• The webhook receives POST requests with the appropriate data</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Settings;
