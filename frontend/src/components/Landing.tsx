import { useEffect, useRef, useState } from "react";
import { Room } from "./Room";

export const Landing = () => {
  const [joined, setJoined] = useState(false);
  const [name, setName] = useState("");
  const [audioTrack, setAudioTrack] = useState<MediaStreamTrack | null>(null);
  const [videoTrack, setVideoTrack] = useState<MediaStreamTrack | null>(null);
  const [permissionError, setPermissionError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const getCam = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        setAudioTrack(stream.getAudioTracks()[0]);
        setVideoTrack(stream.getVideoTracks()[0]);

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Error accessing media devices:", err);
        setPermissionError(true);
      }
    };

    getCam();
  }, []);

  const ready = !!audioTrack && !!videoTrack;

  if (!joined) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          width: "100vw",
          backgroundColor: "#0a0a0f",
          color: "#fff",
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
          padding: "20px",
        }}
      >
        {/* Brand */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "32px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: "linear-gradient(135deg, #0084ff, #00d4ff)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 700,
              fontSize: "22px",
            }}
          >
            O
          </div>
          <span style={{ fontWeight: 700, fontSize: "26px", letterSpacing: "0.5px" }}>
            Omegle
          </span>
        </div>

        <div
          style={{
            backgroundColor: "#15151f",
            border: "1px solid rgba(255,255,255,0.06)",
            padding: "32px",
            borderRadius: "20px",
            boxShadow: "0 12px 40px rgba(0,0,0,0.5)",
            textAlign: "center",
            width: "380px",
          }}
        >
          <h2 style={{ margin: "0 0 6px", fontSize: "20px", fontWeight: 600 }}>
            Talk to a stranger
          </h2>
          <p style={{ margin: "0 0 22px", fontSize: "14px", color: "#8a8a99" }}>
            Random video chats, one click away
          </p>

          {/* Camera preview */}
          <div
            style={{
              position: "relative",
              width: "100%",
              aspectRatio: "4 / 3",
              borderRadius: "14px",
              overflow: "hidden",
              backgroundColor: "#0d0d14",
              border: "1px solid rgba(255,255,255,0.08)",
              marginBottom: "20px",
            }}
          >
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: "scaleX(-1)",
                display: ready ? "block" : "none",
              }}
            />

            {!ready && !permissionError && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    border: "3px solid rgba(255,255,255,0.1)",
                    borderTop: "3px solid #0084ff",
                    borderRadius: "50%",
                    width: "36px",
                    height: "36px",
                    animation: "spin 0.9s linear infinite",
                  }}
                />
                <span style={{ fontSize: "13px", color: "#8a8a99" }}>
                  Requesting camera access...
                </span>
              </div>
            )}

            {permissionError && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  padding: "16px",
                  textAlign: "center",
                }}
              >
                <span style={{ fontSize: "24px" }}>🚫</span>
                <span style={{ fontSize: "13px", color: "#ff6b6b" }}>
                  Camera & mic access denied
                </span>
                <span style={{ fontSize: "12px", color: "#8a8a99" }}>
                  Enable permissions in your browser settings and reload
                </span>
              </div>
            )}
          </div>

          <input
            type="text"
            placeholder="Enter your nickname..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{
              width: "100%",
              padding: "12px 14px",
              borderRadius: "10px",
              border: "1px solid rgba(255,255,255,0.08)",
              backgroundColor: "#1c1c28",
              color: "#fff",
              fontSize: "14px",
              outline: "none",
              marginBottom: "14px",
              boxSizing: "border-box",
            }}
          />

          <button
            disabled={!ready}
            onClick={() => setJoined(true)}
            style={{
              width: "100%",
              padding: "13px",
              borderRadius: "10px",
              border: "none",
              backgroundColor: !ready ? "#2a2a38" : "#0084ff",
              color: !ready ? "#5f5f6e" : "#fff",
              fontSize: "15px",
              fontWeight: 600,
              cursor: !ready ? "default" : "pointer",
              letterSpacing: "0.3px",
              transition: "background-color 0.15s",
            }}
          >
            {ready ? "Start chatting" : "Waiting for camera..."}
          </button>

          <p style={{ margin: "16px 0 0", fontSize: "12px", color: "#5f5f6e" }}>
            By continuing you agree to be matched with a random stranger
          </p>
        </div>

        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <Room
      name={name || "Stranger"}
      localAudioTrack={audioTrack}
      localVideoTrack={videoTrack}
    />
  );
};