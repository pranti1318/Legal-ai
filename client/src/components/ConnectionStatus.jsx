import React, { useState, useEffect, useCallback, useRef } from "react";
import { CheckCircle, RefreshCw, WifiOff } from "lucide-react";
import api from "../services/api";
import "./ConnectionStatus.css";

const ConnectionStatus = () => {
  const [status, setStatus] = useState("checking"); // "checking" | "online" | "offline"
  const intervalRef = useRef(null);
  const mountedRef = useRef(true);

  const check = useCallback(async () => {
    try {
      await api.get("/health");
      if (mountedRef.current) setStatus("online");
    } catch {
      if (mountedRef.current) setStatus("offline");
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    check();
    intervalRef.current = setInterval(check, 20000);
    return () => {
      mountedRef.current = false;
      clearInterval(intervalRef.current);
    };
  }, [check]);

  // Don't render while first check hasn't completed
  if (status === "checking") return null;

  return (
    <div
      className={`connection-status ${status === "online" ? "online" : "offline"}`}
    >
      {status === "online" ? (
        <>
          <CheckCircle size={14} />
          <span>Connected</span>
        </>
      ) : (
        <>
          <WifiOff size={14} />
          <span>Reconnecting</span>
          <button
            className="retry-btn"
            onClick={check}
            title="Retry connection"
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              padding: 0,
            }}
          >
            <RefreshCw size={12} />
          </button>
        </>
      )}
    </div>
  );
};

export default ConnectionStatus;
