import { useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";

const URL = "http://localhost:3000";

interface Message {
  sender: "me" | "stranger" | "system";
  text: string;
}

export const Room = ({
  name,
  localAudioTrack,
  localVideoTrack,
}: {
  name: string;
  localAudioTrack: MediaStreamTrack | null;
  localVideoTrack: MediaStreamTrack | null;
}) => {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [lobby, setLobby] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  // Auto-scroll chat window to bottom on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Handle local video playback preview
  useEffect(() => {
    if (localVideoRef.current && localVideoTrack) {
      localVideoRef.current.srcObject = new MediaStream([localVideoTrack]);
    }
  }, [localVideoTrack]);

  // Core socket room lifecycle
  useEffect(() => {
    const socket = io(URL);
    socketRef.current = socket;

    socket.on("lobby", () => {
      setLobby(true);
      setCurrentRoomId(null);
      setMessages([{ sender: "system", text: "Looking for someone to chat with..." }]);
    });

    socket.on("send-offer", async ({ roomId }) => {
      setLobby(false);
      setCurrentRoomId(roomId);
      setMessages([{ sender: "system", text: "Connected! Say hi 👋" }]);

      const pc = createPeer(roomId);
      pcRef.current = pc;

      attachTracks(pc);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socket.emit("offer", { roomId, sdp: offer });
    });

    socket.on("offer", async ({ roomId, sdp }) => {
      setLobby(false);
      setCurrentRoomId(roomId);
      setMessages([{ sender: "system", text: "Connected! Say hi 👋" }]);

      const pc = createPeer(roomId);
      pcRef.current = pc;

      attachTracks(pc);

      await pc.setRemoteDescription(sdp);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket.emit("answer", { roomId, sdp: answer });
    });

    socket.on("answer", async ({ sdp }) => {
      await pcRef.current?.setRemoteDescription(sdp);
    });

    socket.on("ice-candidate", async ({ candidate }) => {
      if (candidate) await pcRef.current?.addIceCandidate(candidate);
    });

    // Handle text messages from server proxy
    socket.on("chat-message", ({ text }: { text: string }) => {
      setMessages((prev) => [...prev, { sender: "stranger", text }]);
    });

    // Handle stranger disconnecting/skipping
    socket.on("stranger-disconnected", () => {
      cleanupPeer();
      setLobby(true);
      setMessages((prev) => [...prev, { sender: "system", text: "The other person left the chat." }]);
    });

    return () => {
      socket.disconnect();
      cleanupPeer();
    };
  }, []);

  const attachTracks = (pc: RTCPeerConnection) => {
    if (localVideoTrack) pc.addTrack(localVideoTrack, new MediaStream([localVideoTrack]));
    if (localAudioTrack) pc.addTrack(localAudioTrack, new MediaStream([localAudioTrack]));
  };

  const cleanupPeer = () => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
  };

  const createPeer = (roomId: string) => {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socketRef.current?.emit("ice-candidate", { roomId, candidate: event.candidate });
      }
    };

    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    return pc;
  };

  // Actions
  const sendMessage = () => {
    if (!inputValue.trim() || !currentRoomId) return;

    socketRef.current?.emit("chat-message", { roomId: currentRoomId, text: inputValue });
    setMessages((prev) => [...prev, { sender: "me", text: inputValue }]);
    setInputValue("");
  };

  const handleNext = () => {
    cleanupPeer();
    socketRef.current?.emit("next-user"); // Make sure your server acts on this to re-pool the client
  };

  const toggleMic = () => {
    if (localAudioTrack) {
      localAudioTrack.enabled = !localAudioTrack.enabled;
      setMicOn(localAudioTrack.enabled);
    }
  };

  const toggleCam = () => {
    if (localVideoTrack) {
      localVideoTrack.enabled = !localVideoTrack.enabled;
      setCamOn(localVideoTrack.enabled);
    }
  };

  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        width: "100vw",
        backgroundColor: "#0a0a0f",
        color: "#fff",
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        overflow: "hidden",
      }}
    >
      {/* LEFT COLUMN: Video Feeds */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          position: "relative",
          padding: "16px",
          gap: "16px",
          minWidth: 0,
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "4px 8px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "9px",
                background: "linear-gradient(135deg, #0084ff, #00d4ff)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: "16px",
              }}
            >
              O
            </div>
            <span style={{ fontWeight: 600, fontSize: "16px", letterSpacing: "0.3px" }}>
              Omegle
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "13px",
              color: lobby ? "#ffb340" : "#34d399",
              backgroundColor: "rgba(255,255,255,0.06)",
              padding: "6px 14px",
              borderRadius: "20px",
              fontWeight: 500,
            }}
          >
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                backgroundColor: lobby ? "#ffb340" : "#34d399",
                display: "inline-block",
                animation: lobby ? "pulse 1.5s infinite" : "none",
              }}
            />
            {lobby ? "Searching..." : "Connected"}
          </div>
        </div>

        {/* Remote Video (Stranger) */}
        <div
          style={{
            flex: 1,
            backgroundColor: "#15151f",
            borderRadius: "16px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            overflow: "hidden",
            border: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          {lobby ? (
            <div style={{ textAlign: "center", zIndex: 2 }}>
              <div
                className="spinner"
                style={{
                  border: "3px solid rgba(255,255,255,0.1)",
                  borderTop: "3px solid #0084ff",
                  borderRadius: "50%",
                  width: "44px",
                  height: "44px",
                  animation: "spin 0.9s linear infinite",
                  margin: "0 auto 18px",
                }}
              />
              <h3 style={{ margin: "0 0 6px", fontWeight: 600, fontSize: "18px" }}>
                Looking for someone to chat with
              </h3>
              <p style={{ margin: 0, fontSize: "14px", color: "#8a8a99" }}>
                This usually takes a few seconds
              </p>
            </div>
          ) : (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          )}

          {!lobby && (
            <div
              style={{
                position: "absolute",
                bottom: "16px",
                left: "16px",
                background: "rgba(0,0,0,0.55)",
                backdropFilter: "blur(6px)",
                padding: "6px 14px",
                borderRadius: "8px",
                fontSize: "14px",
                fontWeight: 500,
              }}
            >
              Stranger
            </div>
          )}
        </div>

        {/* Local Video (Self) - floating PiP */}
        <div
          style={{
            position: "absolute",
            bottom: "100px",
            right: "32px",
            width: "220px",
            height: "150px",
            backgroundColor: "#15151f",
            borderRadius: "12px",
            overflow: "hidden",
            border: "1px solid rgba(255,255,255,0.1)",
            boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
          }}
        >
          {camOn ? (
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: "scaleX(-1)",
              }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#1a1a26",
              }}
            >
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "50%",
                  backgroundColor: "#0084ff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  fontSize: "18px",
                }}
              >
                {(name || "Y")[0].toUpperCase()}
              </div>
            </div>
          )}
          <div
            style={{
              position: "absolute",
              bottom: "8px",
              left: "8px",
              background: "rgba(0,0,0,0.55)",
              padding: "4px 10px",
              borderRadius: "6px",
              fontSize: "12px",
              fontWeight: 500,
            }}
          >
            {name} (you)
          </div>
        </div>

        {/* Bottom controls */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "14px",
            padding: "8px 0 4px",
          }}
        >
          <button
            onClick={toggleMic}
            title={micOn ? "Mute microphone" : "Unmute microphone"}
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              border: "1px solid rgba(255,255,255,0.1)",
              backgroundColor: micOn ? "rgba(255,255,255,0.08)" : "#ff3b30",
              color: "#fff",
              fontSize: "20px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "background-color 0.15s",
            }}
          >
            {micOn ? "🎤" : "🔇"}
          </button>

          <button
            onClick={toggleCam}
            title={camOn ? "Turn camera off" : "Turn camera on"}
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              border: "1px solid rgba(255,255,255,0.1)",
              backgroundColor: camOn ? "rgba(255,255,255,0.08)" : "#ff3b30",
              color: "#fff",
              fontSize: "20px",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "background-color 0.15s",
            }}
          >
            {camOn ? "📷" : "🚫"}
          </button>

          <button
            onClick={handleNext}
            style={{
              padding: "0 28px",
              height: "48px",
              borderRadius: "24px",
              border: "none",
              backgroundColor: "#ff3b30",
              color: "#fff",
              fontWeight: 600,
              fontSize: "15px",
              cursor: "pointer",
              letterSpacing: "0.3px",
            }}
          >
            {lobby ? "Cancel" : "Next person"}
          </button>
        </div>
      </div>

      {/* RIGHT COLUMN: Chat */}
      <div
        style={{
          width: "360px",
          flexShrink: 0,
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#13131c",
          borderLeft: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        {/* Chat header */}
        <div
          style={{
            padding: "18px 20px",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 600 }}>Chat</h3>
        </div>

        {/* Message Log */}
        <div
          style={{
            flex: 1,
            padding: "20px",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          {messages.length === 0 && (
            <p style={{ color: "#5f5f6e", fontSize: "14px", textAlign: "center", marginTop: "40px" }}>
              Messages will appear here
            </p>
          )}
          {messages.map((msg, i) => (
            <div
              key={i}
              style={{
                alignSelf:
                  msg.sender === "me"
                    ? "flex-end"
                    : msg.sender === "stranger"
                    ? "flex-start"
                    : "center",
                backgroundColor:
                  msg.sender === "me"
                    ? "#0084ff"
                    : msg.sender === "stranger"
                    ? "#252533"
                    : "transparent",
                color: msg.sender === "system" ? "#8a8a99" : "#fff",
                padding: msg.sender === "system" ? "4px 12px" : "10px 14px",
                borderRadius: "14px",
                maxWidth: "80%",
                fontSize: msg.sender === "system" ? "12px" : "14px",
                fontStyle: msg.sender === "system" ? "italic" : "normal",
                wordBreak: "break-word",
                lineHeight: 1.4,
              }}
            >
              {msg.sender === "stranger" && (
                <strong
                  style={{
                    display: "block",
                    fontSize: "11px",
                    color: "#8a8a99",
                    marginBottom: "3px",
                    fontWeight: 600,
                  }}
                >
                  Stranger
                </strong>
              )}
              {msg.text}
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>

        {/* Text Input Tray */}
        <div
          style={{
            padding: "16px",
            borderTop: "1px solid rgba(255,255,255,0.06)",
            display: "flex",
            gap: "10px",
          }}
        >
          <input
            type="text"
            placeholder={lobby ? "Waiting for a match..." : "Type a message..."}
            value={inputValue}
            disabled={lobby}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            style={{
              flex: 1,
              padding: "12px 14px",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.08)",
              backgroundColor: "#1c1c28",
              color: "#fff",
              outline: "none",
              fontSize: "14px",
            }}
          />

          <button
            onClick={sendMessage}
            disabled={lobby || !inputValue.trim()}
            style={{
              padding: "0 18px",
              borderRadius: "10px",
              border: "none",
              backgroundColor: lobby || !inputValue.trim() ? "#2a2a38" : "#0084ff",
              color: lobby || !inputValue.trim() ? "#5f5f6e" : "#fff",
              fontWeight: 600,
              fontSize: "14px",
              cursor: lobby || !inputValue.trim() ? "default" : "pointer",
              transition: "background-color 0.15s",
            }}
          >
            Send
          </button>
        </div>
      </div>

      {/* Embedded CSS for Animations */}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        ::-webkit-scrollbar {
          width: 6px;
        }
        ::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.1);
          border-radius: 3px;
        }
      `}</style>
    </div>
  );
};