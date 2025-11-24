import React, { useEffect, useRef, useState } from "react";

const WebcamRecorder = ({ onAnalysis, onInterviewStart, onInterviewEnd }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [backendConnected, setBackendConnected] = useState(false);
  const [interviewStarted, setInterviewStarted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [availableCameras, setAvailableCameras] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState("");
  const [socket, setSocket] = useState(null);
  const videoRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const audioContextRef = useRef(null);
  const wsRef = useRef(null);
  const recordingIntervalRef = useRef(null);
  const WS_URL = "ws://localhost:8000/ws";

  // 사용 가능한 카메라 목록 가져오기
  const loadCameras = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(device => device.kind === 'videoinput');
      console.log("📹 사용 가능한 카메라:", videoDevices);
      setAvailableCameras(videoDevices);
      
      const realCamera = videoDevices.find(device => 
        !device.label.toLowerCase().includes('virtual') &&
        !device.label.toLowerCase().includes('obs') &&
        !device.label.toLowerCase().includes('snap')
      );
      
      if (realCamera) {
        setSelectedCamera(realCamera.deviceId);
        console.log("✅ 실제 카메라 자동 선택:", realCamera.label);
      } else if (videoDevices.length > 0) {
        setSelectedCamera(videoDevices[0].deviceId);
        console.log("⚠️ 실제 카메라를 찾을 수 없어 첫 번째 카메라 선택:", videoDevices[0].label);
      }
    } catch (err) {
      console.error("❌ 카메라 목록 로드 실패:", err);
    }
  };

  // 카메라 초기화
  const startCamera = async (deviceId = null) => {
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }

      console.log("📹 카메라 접근 시도 중...", deviceId ? `deviceId: ${deviceId}` : "기본 카메라");
      
      const constraints = {
        video: deviceId ? {
          deviceId: { exact: deviceId },
          width: { ideal: 640 }, 
          height: { ideal: 360 }
        } : { 
          width: { ideal: 640 }, 
          height: { ideal: 360 },
          facingMode: "user"
        },
        audio: { 
          channelCount: 1, 
          sampleRate: 48000,
          echoCancellation: true,
          noiseSuppression: true
        }
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      
      streamRef.current = stream;
      console.log("✅ 스트림 획득 성공!", stream.getTracks());
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        
        const videoTracks = stream.getVideoTracks();
        if (videoTracks.length > 0) {
          videoTracks[0].enabled = true;
          console.log("✅ 비디오 트랙 활성화:", videoTracks[0].label);
        }
        
        try {
          await new Promise(resolve => setTimeout(resolve, 100));
          await videoRef.current.play();
          console.log("✅ 비디오 재생 시작!");
          setCameraReady(true);
        } catch (playErr) {
          console.error("❌ 비디오 재생 오류:", playErr);
        }
      }

      // 오디오 레벨 모니터링
      if (!audioContextRef.current) {
        try {
          const audioContext = new (window.AudioContext || window.webkitAudioContext)();
          audioContextRef.current = audioContext;
          const audioSource = audioContext.createMediaStreamSource(stream);
          const analyser = audioContext.createAnalyser();
          analyser.fftSize = 256;
          audioSource.connect(analyser);

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          
          const updateAudioLevel = () => {
            analyser.getByteFrequencyData(dataArray);
            const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
            setAudioLevel(Math.min(100, (average / 255) * 100 * 2));
            requestAnimationFrame(updateAudioLevel);
          };
          
          updateAudioLevel();
          console.log("✅ 오디오 모니터링 시작!");
        } catch (audioErr) {
          console.warn("⚠️ 오디오 레벨 모니터링 실패:", audioErr);
        }
      }

    } catch (error) {
      console.error("❌ Media access error:", error);
      if (error.name === "NotAllowedError") {
        alert("⚠️ 카메라/마이크 접근 권한이 거부되었습니다!\n브라우저 설정에서 권한을 허용해주세요.");
      } else if (error.name === "NotFoundError") {
        alert("⚠️ 카메라 또는 마이크를 찾을 수 없습니다!");
      } else {
        alert("⚠️ 카메라/마이크 접근 오류: " + error.message);
      }
    }
  };

  useEffect(() => {
    loadCameras();
    
    return () => {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.close();
      }
    };
  }, []);

  const startInterview = async () => {
    if (!streamRef.current) {
      alert("⚠️ 카메라가 준비되지 않았습니다!");
      return;
    }

    try {
      console.log("🎬 면접 시작! WebSocket 연결 중...", WS_URL);
      const ws = new WebSocket(WS_URL);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("✅ [WS] Connected to backend");
        setSocket(ws);
        setBackendConnected(true);
        setInterviewStarted(true);
        
        if (onInterviewStart) {
          onInterviewStart();
        }

        const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
          ? "video/webm;codecs=vp8,opus"
          : "video/webm";

        const startNewRecording = () => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
          }

          const mediaRecorder = new MediaRecorder(streamRef.current, {
            mimeType,
            videoBitsPerSecond: 600000,
          });
          mediaRecorderRef.current = mediaRecorder;

          mediaRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
              console.log(`📤 청크 전송: ${e.data.size} bytes`);
              e.data.arrayBuffer().then((buf) => ws.send(buf));
            }
          };

          mediaRecorder.start();
          console.log("🎬 MediaRecorder 시작 (2.5초 후 자동 종료 예정)");

          setTimeout(() => {
            if (mediaRecorder.state === 'recording') {
              mediaRecorder.stop();
              console.log("⏹️ MediaRecorder 종료");
            }
          }, 2500);
        };

        startNewRecording();
        setIsRecording(true);
        recordingIntervalRef.current = setInterval(startNewRecording, 3000);
        
        console.log("✅ 주기적 녹화 시작!");
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log("📨 백엔드에서 메시지 받음:", data);
          
          if (data?.prosody || data?.face) {
            console.log("📊 감정 데이터:", {
              hasProsody: !!data.prosody,
              hasFace: !!data.face,
              prosodyCount: data.prosody?.predictions?.length || 0,
              faceCount: data.face?.predictions?.length || 0
            });
            onAnalysis(data);
          } else if (data?.error) {
            console.warn("⚠️ Hume 에러:", data.error);
          }
        } catch (err) {
          // JSON 파싱 실패는 무시
        }
      };

      ws.onclose = () => {
        console.log("⚠️ [WS] Connection closed");
        setBackendConnected(false);
        setIsRecording(false);
      };

      ws.onerror = (err) => {
        console.error("❌ [WS] Error:", err);
        alert("⚠️ 백엔드 서버에 연결할 수 없습니다.");
        setBackendConnected(false);
        setInterviewStarted(false);
      };
    } catch (wsError) {
      console.error("❌ WebSocket 연결 실패:", wsError);
      alert("⚠️ 백엔드 서버에 연결할 수 없습니다.");
      setInterviewStarted(false);
    }
  };

  const stopInterview = () => {
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
    
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.close();
    }
    setIsRecording(false);
    setBackendConnected(false);
    setInterviewStarted(false);
    
    if (onInterviewEnd) {
      onInterviewEnd();
    }
    
    console.log("⏹️ 면접 종료");
  };

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">📹 실시간 비디오 녹화</h3>
      </div>
      
      <div className="card-body" style={{ padding: 0 }}>
        {/* 비디오 */}
        <div style={{ 
          position: "relative", 
          backgroundColor: "#000",
          borderRadius: "var(--radius-lg) var(--radius-lg) 0 0"
        }}>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{
              width: "100%",
              height: "auto",
              minHeight: "360px",
              display: "block",
              borderRadius: "var(--radius-lg) var(--radius-lg) 0 0"
            }}
          />
          
          {/* 녹화 중 표시 */}
          {isRecording && (
            <div style={{
              position: "absolute",
              top: "16px",
              right: "16px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 16px",
              backgroundColor: "rgba(239, 68, 68, 0.95)",
              borderRadius: "var(--radius-md)",
              fontWeight: "600",
              fontSize: "14px",
              color: "white",
              boxShadow: "var(--shadow-lg)",
              animation: "pulse 2s ease-in-out infinite"
            }}>
              <span className="status-dot active"></span>
              REC
            </div>
          )}
        </div>

        {/* 컨트롤 패널 */}
        <div style={{ padding: "var(--spacing-lg)" }}>
          {/* 카메라 시작 버튼 */}
          {!cameraReady && (
            <div style={{ marginBottom: "var(--spacing-md)" }}>
              <button
                onClick={() => startCamera(selectedCamera)}
                className="btn btn-primary btn-block"
                style={{ fontSize: "16px", padding: "14px" }}
              >
                📹 카메라 시작하기
              </button>
              <p style={{
                marginTop: "12px",
                fontSize: "13px",
                color: "var(--gray-600)",
                textAlign: "center"
              }}>
                카메라와 마이크 접근 권한이 필요합니다
              </p>
            </div>
          )}

          {/* 카메라 선택 */}
          {cameraReady && availableCameras.length > 1 && (
            <div style={{ marginBottom: "var(--spacing-md)" }}>
              <label style={{ 
                display: "block",
                fontSize: "14px", 
                fontWeight: "600", 
                color: "var(--gray-700)",
                marginBottom: "var(--spacing-sm)"
              }}>
                📹 카메라 선택
              </label>
              <select 
                value={selectedCamera}
                onChange={(e) => {
                  setSelectedCamera(e.target.value);
                  startCamera(e.target.value);
                }}
                disabled={interviewStarted}
                style={{
                  width: "100%",
                  padding: "12px 16px",
                  fontSize: "14px",
                  border: "2px solid var(--gray-300)",
                  borderRadius: "var(--radius-md)",
                  backgroundColor: "#fff",
                  cursor: interviewStarted ? "not-allowed" : "pointer",
                  opacity: interviewStarted ? 0.6 : 1,
                  transition: "all var(--transition-base)",
                  fontFamily: "Inter, sans-serif"
                }}
              >
                {availableCameras.map((camera) => (
                  <option key={camera.deviceId} value={camera.deviceId}>
                    {camera.label || `카메라 ${availableCameras.indexOf(camera) + 1}`}
                    {camera.label.toLowerCase().includes('virtual') && ' (가상 카메라)'}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 상태 표시 */}
          <div style={{ 
            display: "flex", 
            gap: "var(--spacing-md)", 
            marginBottom: "var(--spacing-lg)",
            flexWrap: "wrap"
          }}>
            <div className={`status-indicator ${cameraReady ? 'active' : 'inactive'}`}>
              <span className={`status-dot ${cameraReady ? 'active' : 'inactive'}`}></span>
              카메라 {cameraReady ? '연결됨' : '대기 중'}
            </div>
            
            {backendConnected && (
              <div className="badge badge-success">
                ✅ 서버 연결됨
              </div>
            )}
          </div>

          {/* 마이크 레벨 */}
          {cameraReady && (
            <div style={{ marginBottom: "var(--spacing-lg)" }}>
              <div style={{ 
                display: "flex", 
                alignItems: "center", 
                justifyContent: "space-between",
                marginBottom: "var(--spacing-sm)"
              }}>
                <span style={{ fontSize: "14px", fontWeight: "600", color: "var(--gray-700)" }}>
                  🎤 마이크 레벨
                </span>
                <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--gray-600)" }}>
                  {Math.round(audioLevel)}%
                </span>
              </div>
              <div className="progress-bar-container">
                <div 
                  className="progress-bar"
                  style={{ 
                    width: `${audioLevel}%`,
                    background: audioLevel > 5 
                      ? 'linear-gradient(90deg, var(--success-500) 0%, var(--success-600) 100%)' 
                      : 'var(--gray-400)'
                  }} 
                />
              </div>
            </div>
          )}

          {/* 면접 시작/종료 버튼 */}
          {cameraReady && (
            <div>
              {!interviewStarted ? (
                <button
                  onClick={startInterview}
                  className="btn btn-primary btn-block"
                  style={{ fontSize: "18px", padding: "16px" }}
                >
                  🎬 면접 시작
                </button>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-md)" }}>
                  {backendConnected && (
                    <div style={{
                      padding: "16px",
                      backgroundColor: "var(--success-50)",
                      border: "2px solid var(--success-500)",
                      borderRadius: "var(--radius-md)",
                      textAlign: "center",
                      fontWeight: "600",
                      color: "var(--success-700)"
                    }}>
                      ✅ 면접 진행 중 | 실시간 감정 분석 작동 중
                    </div>
                  )}
                  
                  <button
                    onClick={stopInterview}
                    className="btn btn-danger btn-block"
                    style={{ fontSize: "16px" }}
                  >
                    ⏹️ 면접 종료
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 준비 상태 안내 */}
          {cameraReady && !interviewStarted && (
            <div style={{ 
              marginTop: "var(--spacing-lg)",
              padding: "16px",
              backgroundColor: "var(--gray-50)",
              border: "1px solid var(--gray-200)",
              borderRadius: "var(--radius-md)",
              fontSize: "13px",
              color: "var(--gray-600)"
            }}>
              <div style={{ fontWeight: "600", color: "var(--gray-700)", marginBottom: "8px" }}>
                📝 면접 시작 전 체크리스트
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <div>✅ 카메라가 정상 작동 중입니다</div>
                <div>✅ 마이크가 정상 작동 중입니다</div>
                <div>💡 "면접 시작" 버튼을 누르면 실시간 분석이 시작됩니다</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WebcamRecorder;
