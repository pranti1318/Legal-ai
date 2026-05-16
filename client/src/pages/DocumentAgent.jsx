import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  User as UserIcon,
  Send,
  ArrowLeft,
  FileText,
  Loader,
  X,
  Paperclip,
} from "lucide-react";
import api from "../services/api";
import toast from "react-hot-toast";
import "./DocumentAgent.css";

const DocumentAgent = () => {
  const { documentId } = useParams();
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [connected, setConnected] = useState(false);
  const [handlerId, setHandlerId] = useState(null);
  const [events, setEvents] = useState([]);
  const messagesEndRef = useRef(null);
  const eventSourceRef = useRef(null);

  useEffect(() => {
    if (documentId) {
      initializeAgent();
    }

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, [documentId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const initializeAgent = async () => {
    setLoading(true);

    try {
      const docResponse = await api.get(`/documents/${documentId}`);
      const document = docResponse.data.data;

      const formData = new FormData();
      const fileResponse = await fetch(document.file_path);
      const blob = await fileResponse.blob();
      const file = new File([blob], document.original_name, {
        type: document.mime_type || "application/pdf",
      });
      formData.append("file", file);

      const agentResponse = await api.post(
        "/ai/llamaindex/upload-and-analyze",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );

      const { handler_id } = agentResponse.data;
      setHandlerId(handler_id);

      setMessages([
        {
          role: "assistant",
          content: `I've analyzed your document "${document.original_name}". I'm now ready to answer any questions you have about it. What would you like to know?`,
          timestamp: new Date(),
        },
      ]);

      connectToEventStream(handler_id);
      setConnected(true);
      toast.success("Agent connected!");
    } catch (error) {
      console.error("Agent initialization error:", error);
      toast.error("Failed to initialize agent", { id: "agent-init-failed" });

      setMessages([
        {
          role: "assistant",
          content:
            "I'm having trouble connecting to the analysis service. Please try again later.",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const connectToEventStream = (handlerId, retries = 3) => {
    let retryCount = 0;

    const createEventSource = () => {
      const eventSource = new EventSource(
        `/api/ai/llamaindex/events/${handlerId}`,
      );

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          setEvents((prev) => [...prev, data]);
          retryCount = 0;
        } catch (e) {
          console.error("Error parsing event:", e);
        }
      };

      eventSource.onerror = () => {
        if (retryCount < retries) {
          retryCount++;
          console.log(`EventSource reconnecting... (${retryCount}/${retries})`);
          eventSource.close();
          setTimeout(() => createEventSource(), 1000 * retryCount);
        } else {
          console.log("EventSource closed after max retries");
          eventSource.close();
          setConnected(false);
          toast.error("Connection lost. Please refresh the page.", {
            id: "agent-connection-lost",
          });
        }
      };

      eventSourceRef.current = eventSource;
      return eventSource;
    };

    return createEventSource();
  };

  const pollForEvents = async (handlerId) => {
    const poll = async () => {
      if (!connected) return;

      try {
        const response = await api.get(`/ai/llamaindex/result/${handlerId}`);
        if (response.data.result) {
          setEvents((prev) => [...prev, response.data.result]);
        }
      } catch (error) {
        console.error("Polling error:", error);
      }

      if (connected) {
        setTimeout(poll, 2000);
      }
    };

    poll();
  };

  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMessage = {
      role: "user",
      content: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const currentInput = input;
    setInput("");
    setLoading(true);

    try {
      const response = await api.post(`/ai/llamaindex/chat/${handlerId}`, {
        message: currentInput,
        events: events,
      });

      const assistantMessage = {
        role: "assistant",
        content: response.data.response || "I'm processing your question...",
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Chat error:", error);

      const fallbackMessage = {
        role: "assistant",
        content:
          "I'm having trouble processing your request right now. Please try again.",
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, fallbackMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="document-agent-page">
      <div className="agent-container">
        <div className="agent-header">
          <button className="back-btn" onClick={() => navigate("/documents")}>
            <ArrowLeft size={20} />
          </button>
          <div className="header-info">
            <Bot size={28} className="agent-icon" />
            <div>
              <h1>Document Analysis Agent</h1>
              <span className="status">
                {connected ? (
                  <>
                    <span className="status-dot connected"></span>
                    Connected
                  </>
                ) : (
                  <>
                    <span className="status-dot disconnected"></span>
                    {loading ? "Initializing..." : "Disconnected"}
                  </>
                )}
              </span>
            </div>
          </div>
          <button className="close-btn" onClick={() => navigate("/documents")}>
            <X size={20} />
          </button>
        </div>

        <div className="messages-container">
          <AnimatePresence>
            {messages.map((message, index) => (
              <motion.div
                key={index}
                className={`message ${message.role}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="message-avatar">
                  {message.role === "user" ? (
                    <UserIcon size={20} />
                  ) : (
                    <Bot size={20} />
                  )}
                </div>
                <div className="message-content">
                  <div className="message-text">
                    {message.content.split("\n").map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </div>
                  <span className="message-time">
                    {message.timestamp.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {loading && (
            <div className="message assistant">
              <div className="message-avatar">
                <Bot size={20} />
              </div>
              <div className="message-content">
                <div className="typing-indicator">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <div className="input-container">
          <button className="attach-btn">
            <Paperclip size={20} />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask about your document..."
            disabled={!connected || loading}
          />
          <button
            className="send-btn"
            onClick={sendMessage}
            disabled={!input.trim() || !connected || loading}
          >
            <Send size={20} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default DocumentAgent;
