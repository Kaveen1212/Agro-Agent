import React, { useState, useRef, useEffect } from 'react'
import { API_URL } from '../config'

function Input({
  onSend,
  onStop,
  onFileUpload,
  onVoiceMessages,
  placement = 'fixed',
  autoFocus = false,
  offsetBottom = 0,
  isLoading = false,
  isSlidebarOpen = false,
  isContinuousVoiceMode = false,
  setIsContinuousVoiceMode
}) {
  const [value, setValue] = useState('');
  const [uploadedImage, setUploadedImage] = useState(null);
  const [uploadStatus, setUploadStatus] = useState(null); // Track upload status
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPlayingResponse, setIsPlayingResponse] = useState(false);
  const [voiceMessages, setVoiceMessages] = useState([]);
  const [voiceError, setVoiceError] = useState('');

  const audioPlayerRef = useRef(null);
  const shouldContinueProcessingRef = useRef(false); // Flag to track if voice interface is active

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const animationFrameRef = useRef(null);
  const timerRef = useRef(null);
  const silenceTimeoutRef = useRef(null);
  const lastSoundTimeRef = useRef(Date.now());
  // Ref to avoid stale closure for isContinuousVoiceMode inside async callbacks
  const isContinuousVoiceModeRef = useRef(isContinuousVoiceMode);
  // Barge-in: mic monitoring while AI is speaking so user can interrupt
  const bargeInStreamRef = useRef(null);
  const bargeInContextRef = useRef(null);
  const bargeInAnimFrameRef = useRef(null);
  const bargeInStartTimerRef = useRef(null);

  const isFixed = placement === 'fixed';
  const hasText = value.trim().length > 0;
  const isDisabled = isLoading;
  const isUploading = uploadStatus === 'uploading';

  // helper to upload image to backend (used on submit)
  const uploadImage = async (file, description) => {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(
      `${API_URL}/api/upload_img?description=${encodeURIComponent(description)}`,
      {
        method: 'POST',
        body: formData,
        headers: {
          'accept': 'application/json',
        }
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Upload failed: ${response.statusText} - ${errorText}`);
    }

    return await response.json();
  };

  const handleSubmit = async (e) => {
    e && e.preventDefault && e.preventDefault();

    // REQUIRED: User must provide text input when uploading an image
    if (uploadedImage && !value.trim()) {
      alert('Please enter a question or description about the plant image before sending.');
      return;
    }

    if (!value.trim() && !uploadedImage) return;

    try {
      let uploadedData = uploadedImage?.uploadedData ?? null;

      // If there's an image selected but not yet uploaded, upload it now
      if (uploadedImage && !uploadedData) {
        setUploadStatus('uploading');
        const description = value.trim(); // Pass user's text directly (now guaranteed to have value)
        const result = await uploadImage(uploadedImage.file, description);

        // attach returned data to state
        setUploadedImage(prev => ({
          ...prev,
          uploadedData: result
        }));
        setUploadStatus('success');
        uploadedData = result;

        // notify parent about successful upload
        if (onFileUpload) {
          onFileUpload(uploadedImage.file, result);
        }
      }

      // Call onSend with text and uploaded image data (if any)
      if (onSend) {
        // Use the backend image URL if available, otherwise use preview URL
        const imageUrl = uploadedImage
          ? (uploadedData?.image_path
              ? `${API_URL}${uploadedData.image_path}`
              : uploadedImage.previewUrl)
          : null;

        const messageData = {
          text: value.trim(),
          image: uploadedImage ? {
            previewUrl: imageUrl,
            fileName: uploadedImage.file.name,
            fileSize: uploadedImage.file.size,
            uploadedData: uploadedData
          } : null
        };

        // Send the user's text directly (can be empty)
        const userMessage = value.trim();
        onSend(userMessage, uploadedData, messageData);
      }

      // clear text input and image preview after successful send
      setValue('');
      handleRemoveImage();
    } catch (error) {
      console.error('Upload error on submit:', error);
      setUploadStatus('error');
      alert(`Failed to upload image: ${error.message}\nPlease try again.`);
      // keep preview so user can retry or remove
    }
  };

  const handleStop = () => {
    if (onStop) onStop();
  };

  const handleInputChange = (e) => {
    setValue(e.target.value);
  };

  // Handle file selection: only create preview and set pending state — do NOT upload yet
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        alert('Please upload a valid image file (PNG, JPG, JPEG, or GIF)');
        e.target.value = '';
        return;
      }

      // Validate file size (e.g., max 10MB)
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        alert('File size must be less than 10MB');
        e.target.value = '';
        return;
      }

      const previewUrl = URL.createObjectURL(file);
      setUploadedImage({ file, previewUrl, uploadedData: null });
      setUploadStatus('pending');
    }
    e.target.value = '';
  };

  // Remove uploaded image
  const handleRemoveImage = () => {
    if (uploadedImage?.previewUrl) {
      URL.revokeObjectURL(uploadedImage.previewUrl);
    }
    setUploadedImage(null);
    setUploadStatus(null);
  };

  // Edit/Replace image
  const handleEditImage = () => {
    document.getElementById('file-input').click();
  };

  // ── Barge-in: stop mic monitoring ──────────────────────────────────────────
  const stopBargeInMonitor = () => {
    if (bargeInStartTimerRef.current) {
      clearTimeout(bargeInStartTimerRef.current);
      bargeInStartTimerRef.current = null;
    }
    if (bargeInAnimFrameRef.current) {
      cancelAnimationFrame(bargeInAnimFrameRef.current);
      bargeInAnimFrameRef.current = null;
    }
    if (bargeInStreamRef.current) {
      bargeInStreamRef.current.getTracks().forEach(t => t.stop());
      bargeInStreamRef.current = null;
    }
    if (bargeInContextRef.current) {
      bargeInContextRef.current.close().catch(() => {});
      bargeInContextRef.current = null;
    }
  };

  // ── Barge-in: open mic quietly while AI is speaking; interrupt on voice ───
  const startBargeInMonitor = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      bargeInStreamRef.current = stream;

      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      bargeInContextRef.current = audioCtx;

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.5;
      audioCtx.createMediaStreamSource(stream).connect(analyser);

      // Raised threshold + require sustained speech to avoid AI speaker bleedthrough
      const BARGE_IN_THRESHOLD = 0.05;
      // Must stay above threshold for this many consecutive frames (~80ms at 60fps)
      const FRAMES_REQUIRED = 5;
      const timeData = new Float32Array(analyser.fftSize);
      let consecutiveFrames = 0;

      const monitor = () => {
        if (!bargeInStreamRef.current) return; // Already stopped
        analyser.getFloatTimeDomainData(timeData);
        const rms = Math.sqrt(timeData.reduce((s, v) => s + v * v, 0) / timeData.length);

        if (rms > BARGE_IN_THRESHOLD && shouldContinueProcessingRef.current) {
          consecutiveFrames++;
          if (consecutiveFrames >= FRAMES_REQUIRED) {
            // Sustained speech detected — interrupt AI, start fresh recording
            stopBargeInMonitor();
            if (audioPlayerRef.current) {
              audioPlayerRef.current.pause();
              audioPlayerRef.current = null;
            }
            setIsPlayingResponse(false);
            setIsProcessing(false);
            startRecording();
            return;
          }
        } else {
          consecutiveFrames = 0; // Reset on any quiet frame
        }
        bargeInAnimFrameRef.current = requestAnimationFrame(monitor);
      };
      monitor();
    } catch {
      // Mic unavailable for barge-in — silently skip
    }
  };

  // Voice Recording Functions with Auto-Detection
  const startRecording = async () => {
    try {
      // Request mic with browser-level noise suppression and echo cancellation
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // Create MediaRecorder
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      // Setup audio analysis
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      analyserRef.current = audioContextRef.current.createAnalyser();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);
      // Larger FFT = better frequency resolution; smoothing avoids jitter
      analyserRef.current.fftSize = 2048;
      analyserRef.current.smoothingTimeConstant = 0.8;

      lastSoundTimeRef.current = Date.now();
      const recordingStartTime = Date.now();

      // RMS-based voice threshold (Float32 range: 0.0–1.0)
      // Background noise is typically < 0.005, quiet speech ≈ 0.015, normal speech ≈ 0.03+
      const VOICE_THRESHOLD = 0.012;
      // Give user 800ms to start speaking before silence detection kicks in
      const INITIAL_GRACE_MS = 800;
      // How long of silence (after grace period) before we auto-stop
      const SILENCE_DURATION = 1200;

      const visualize = () => {
        // Time-domain RMS is much more reliable for detecting speech than frequency average
        const timeData = new Float32Array(analyserRef.current.fftSize);
        analyserRef.current.getFloatTimeDomainData(timeData);

        const rms = Math.sqrt(
          timeData.reduce((sum, val) => sum + val * val, 0) / timeData.length
        );

        // Scale to 0-255 range for waveform visualization
        setAudioLevel(Math.min(rms * 1500, 255));

        const elapsed = Date.now() - recordingStartTime;

        if (rms > VOICE_THRESHOLD) {
          // Voice detected — reset silence timer
          lastSoundTimeRef.current = Date.now();
          if (silenceTimeoutRef.current) {
            clearTimeout(silenceTimeoutRef.current);
            silenceTimeoutRef.current = null;
          }
        } else if (elapsed > INITIAL_GRACE_MS) {
          // Past grace period — start tracking silence
          const silenceDuration = Date.now() - lastSoundTimeRef.current;
          if (!silenceTimeoutRef.current && silenceDuration > 200) {
            silenceTimeoutRef.current = setTimeout(() => {
              stopRecording();
            }, SILENCE_DURATION);
          }
        }

        animationFrameRef.current = requestAnimationFrame(visualize);
      };
      visualize();

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = async () => {
        // Clean up stream immediately (don't wait for async calls)
        stream.getTracks().forEach(track => track.stop());
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
        if (audioContextRef.current) {
          audioContextRef.current.close();
        }
        setIsRecording(false);

        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });

        if (audioBlob.size < 100) {
          alert('No audio was recorded. Please try again and speak into your microphone.');
          setIsProcessing(false);
          return;
        }

        await convertAudioToText(audioBlob);
      };

      mediaRecorderRef.current.start();
      shouldContinueProcessingRef.current = true; // Enable processing for voice interface
      setVoiceError('');
      setIsRecording(true);
      setIsContinuousVoiceMode(true); // Enable continuous conversation mode
      setRecordingTime(0);

      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);

    } catch (error) {
      console.error('Error accessing microphone:', error);
      alert('Failed to access microphone. Please check your permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      setIsProcessing(true);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (silenceTimeoutRef.current) {
        clearTimeout(silenceTimeoutRef.current);
        silenceTimeoutRef.current = null;
      }
    }
  };

  const cancelRecording = () => {
    // Set flag to stop all processing immediately
    shouldContinueProcessingRef.current = false;
    stopBargeInMonitor();

    // Stop everything when closing voice interface
    if (mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      }
    }

    // Stop all voice activities
    setIsRecording(false);
    setIsProcessing(false);
    setIsPlayingResponse(false); // Stop playing response
    setRecordingTime(0);

    // Clear all timers
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
      silenceTimeoutRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    // Close audio context
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }

    // Stop audio playback immediately
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
      audioPlayerRef.current = null;
    }

    // Disable continuous voice mode and clear transcript/errors
    setIsContinuousVoiceMode(false);
    setVoiceMessages([]);
    setVoiceError('');
  };

  // Stop AI speaking immediately (used by stop button and barge-in)
  const stopSpeaking = () => {
    stopBargeInMonitor();
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
      audioPlayerRef.current = null;
    }
    setIsPlayingResponse(false);
    setIsRecording(false);
    setIsProcessing(false);
    setIsContinuousVoiceMode(false);
  };

  const convertAudioToText = async (audioBlob) => {
    try {
      if (!shouldContinueProcessingRef.current) return;

      // ── Step 1: Speech → Text ──────────────────────────────────────────────
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.webm');

      const sttResponse = await fetch(`${API_URL}/api/speech-to-text`, {
        method: 'POST',
        body: formData,
      });

      if (!shouldContinueProcessingRef.current) return;

      if (!sttResponse.ok) {
        const errorData = await sttResponse.json().catch(() => ({ detail: 'Unknown error' }));
        throw new Error(errorData.detail || 'Failed to convert speech to text');
      }

      const sttData = await sttResponse.json();
      const transcribedText = sttData.text || '';

      if (!shouldContinueProcessingRef.current) return;

      if (!transcribedText.trim()) {
        throw new Error('No text was transcribed. Please speak more clearly.');
      }

      // ── Step 2: Chat + TTS in ONE server-side call (saves a full round-trip) ─
      const voiceChatResponse = await fetch(`${API_URL}/api/voice-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: transcribedText.trim() }),
      });

      if (!shouldContinueProcessingRef.current) return;

      if (!voiceChatResponse.ok) {
        throw new Error('Failed to get AI voice response');
      }

      // AI text comes back in a header (truncated to 500 chars for display)
      const aiText = voiceChatResponse.headers.get('X-Response-Text') || '';
      const audioData = await voiceChatResponse.blob();

      if (!shouldContinueProcessingRef.current) return;

      // Add exchange to the voice modal transcript
      setVoiceMessages(prev => [...prev, { user: transcribedText.trim(), ai: aiText }]);

      // ── Step 3: Play audio immediately ────────────────────────────────────
      const audioUrl = URL.createObjectURL(audioData);

      setIsPlayingResponse(true);
      setIsProcessing(false);

      const audio = new Audio(audioUrl);
      audioPlayerRef.current = audio;

      let audioEnded = false;
      audio.onended = () => {
        if (audioEnded) return;
        audioEnded = true;
        URL.revokeObjectURL(audioUrl);
        setIsPlayingResponse(false);
        audioPlayerRef.current = null;

        if (!shouldContinueProcessingRef.current) return;

        if (isContinuousVoiceModeRef.current) {
          setTimeout(() => {
            if (shouldContinueProcessingRef.current) {
              setIsRecording(false);
              setIsProcessing(false);
              startRecording();
            }
          }, 500);
        } else {
          setIsRecording(false);
          setIsProcessing(false);
        }
      };

      audio.onerror = () => {
        URL.revokeObjectURL(audioUrl);
        setIsPlayingResponse(false);
        setIsRecording(false);
        setIsProcessing(false);
      };

      audio.play().catch(() => {
        setIsPlayingResponse(false);
        setIsRecording(false);
        setIsProcessing(false);
      });

    } catch (error) {
      console.error('Error in voice processing:', error);
      if (shouldContinueProcessingRef.current) {
        const msg = (error.message === 'Failed to fetch' || error.message?.includes('ERR_CONNECTION'))
          ? 'Cannot connect to server. Make sure the backend is running.'
          : error.message;
        setVoiceError(msg);
      }
      setIsRecording(false);
      setIsProcessing(false);
    }
  };

  const handleVoiceClick = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  // Keep ref in sync with prop to avoid stale closures in async callbacks
  useEffect(() => {
    isContinuousVoiceModeRef.current = isContinuousVoiceMode;
  }, [isContinuousVoiceMode]);

  // Barge-in: monitor mic while AI is speaking so user can interrupt mid-response
  // Delay start by 1.5s so the AI speaker audio doesn't instantly bleed into the mic
  useEffect(() => {
    if (isPlayingResponse && isContinuousVoiceMode) {
      bargeInStartTimerRef.current = setTimeout(() => {
        if (shouldContinueProcessingRef.current) startBargeInMonitor();
      }, 1500);
    } else {
      stopBargeInMonitor();
    }
    return () => stopBargeInMonitor();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlayingResponse, isContinuousVoiceMode]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      stopBargeInMonitor();
    };
  }, []);

  return (
    <div
      className={
        isFixed
          ? `fixed w-full bg-transparent text-[#3d3d3d] flex justify-center px-4 py-4 z-40 pointer-events-auto transition-all duration-300 ${
              isSlidebarOpen ? 'lg:left-64 xl:left-64 lg:w-[calc(100%-16rem)] xl:w-[calc(100%-16rem)]' : 'left-0'
            }`
          : 'w-full text-[#3d3d3d]'
      }
      style={isFixed ? { bottom: `${offsetBottom}px` } : undefined}
    >
      <div className={
        isFixed
          ? 'w-full max-w-6xl lg:max-w-4xl xl:max-w-5xl mx-auto flex flex-col gap-3'
          : 'w-full flex flex-col gap-3'
      }>
        {/* Voice Recording Modal - ChatGPT Style */}
        {/* Keep modal open for entire voice session — isContinuousVoiceMode stays true
            between utterances so there's no flicker while we wait to restart recording */}
        {(isRecording || isProcessing || isPlayingResponse || isContinuousVoiceMode) && (
          <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50">
            <div className="bg-[#2f2f2f] rounded-3xl p-10 max-w-lg w-full mx-4 shadow-2xl relative">

              {/* ✕ Close button — top-right corner */}
              <button
                type="button"
                onClick={cancelRecording}
                aria-label="Close voice conversation"
                className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center rounded-full text-gray-400 hover:text-white hover:bg-gray-700 transition-colors"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                </svg>
              </button>

              <div className="flex flex-col items-center w-full">
                {/* Header Text with Continuous Mode Indicator */}
                <div className="text-center mb-4">
                  <p className="text-gray-400 text-sm">Agro Agent</p>
                  {isContinuousVoiceMode && (
                    <div className="mt-2 flex items-center justify-center gap-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                      <p className="text-green-400 text-xs font-medium">Continuous Conversation Mode</p>
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    </div>
                  )}
                </div>

                {/* Voice Conversation Transcript */}
                {voiceMessages.length > 0 && (
                  <div className="w-full max-h-52 overflow-y-auto space-y-3 mb-4 px-1 scrollbar-hide">
                    {voiceMessages.map((vm, i) => (
                      <div key={i} className="space-y-2">
                        {/* User bubble — right */}
                        <div className="flex justify-end">
                          <div className="bg-gray-600 text-white text-sm px-3 py-2 rounded-2xl rounded-br-none max-w-[85%] leading-snug">
                            {vm.user}
                          </div>
                        </div>
                        {/* AI bubble — left */}
                        <div className="flex justify-start">
                          <div className="bg-[#49796B] text-white text-sm px-3 py-2 rounded-2xl rounded-bl-none max-w-[85%] leading-snug">
                            {vm.ai}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Waveform Visualizer */}
                <div className="flex items-center justify-center gap-1 h-24 mb-8">
                  {[...Array(7)].map((_, i) => {
                    const baseHeight = 30;
                    const middleIndex = 3;
                    const distance = Math.abs(i - middleIndex);
                    const heightMultiplier = 1 - (distance * 0.2);
                    const randomFactor = Math.sin(recordingTime * (i + 1) * 0.5) * 0.5 + 0.5;
                    const height = (isProcessing || isPlayingResponse)
                      ? baseHeight * heightMultiplier
                      : baseHeight + (audioLevel * heightMultiplier * randomFactor / 3);

                    return (
                      <div
                        key={i}
                        className="w-2 bg-gradient-to-t from-gray-400 to-white rounded-full transition-all duration-100"
                        style={{
                          height: `${Math.max(height, 20)}px`,
                          opacity: (isProcessing || isPlayingResponse) ? 0.3 : (0.4 + (heightMultiplier * 0.6))
                        }}
                      ></div>
                    );
                  })}
                </div>

                {/* Error Banner */}
                {voiceError && (
                  <div className="w-full mb-4 px-4 py-3 bg-red-900/60 border border-red-500/50 rounded-2xl flex items-start gap-3">
                    <svg className="shrink-0 mt-0.5" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
                    </svg>
                    <div className="flex-1 min-w-0">
                      <p className="text-red-300 text-sm font-medium leading-snug">{voiceError}</p>
                      <button
                        type="button"
                        onClick={() => { setVoiceError(''); startRecording(); }}
                        className="mt-2 text-xs text-red-400 underline hover:text-red-200"
                      >
                        Try again
                      </button>
                    </div>
                  </div>
                )}

                {/* Status Text Display */}
                <div className="text-white text-center text-lg mb-8 min-h-[32px]">
                  {voiceError ? (
                    <span className="text-red-400 text-sm">Something went wrong</span>
                  ) : isProcessing && !isPlayingResponse ? (
                    <>
                      <span className="text-gray-300">Processing your question</span>
                      <span className="animate-pulse">...</span>
                    </>
                  ) : isPlayingResponse ? (
                    <>
                      <span className="text-gray-300">AI is responding</span>
                      <span className="animate-pulse">...</span>
                      {isContinuousVoiceMode && (
                        <p className="text-xs text-green-400 mt-2">Will listen again after response</p>
                      )}
                    </>
                  ) : isRecording ? (
                    <>
                      <span className="text-gray-300">I'm listening</span>
                      <span className="animate-pulse">...</span>
                      <p className="text-xs text-gray-500 mt-2">Stop speaking to send</p>
                    </>
                  ) : (
                    <>
                      <span className="text-gray-400">Getting ready</span>
                      <span className="animate-pulse">...</span>
                      <p className="text-xs text-gray-500 mt-2">Listening again in a moment</p>
                    </>
                  )}
                </div>

                {/* Processing/Speaking Spinner */}
                {(isProcessing || isPlayingResponse) ? (
                  <div className="w-16 h-16 rounded-full flex items-center justify-center mb-6">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500"></div>
                  </div>
                ) : (
                  <div className="w-16 h-16 mb-6"></div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-col gap-3 items-center w-full">
                  {/* Stop button — interrupt AI voice answer */}
                  {isPlayingResponse && (
                    <button
                      type="button"
                      onClick={stopSpeaking}
                      className="flex items-center gap-2 px-8 py-3 bg-red-500 hover:bg-red-600 active:scale-95 text-white rounded-full transition-all text-sm font-medium shadow-lg w-full justify-center"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                        <rect x="6" y="6" width="12" height="12" rx="1" />
                      </svg>
                      Stop Response
                    </button>
                  )}

                  {/* End Conversation button */}
                  <button
                    type="button"
                    onClick={cancelRecording}
                    className="px-8 py-3 bg-gray-700 hover:bg-gray-800 active:scale-95 text-white rounded-full transition-all text-sm font-medium border border-gray-600 w-full"
                  >
                    End Conversation
                  </button>

                  {isPlayingResponse && (
                    <p className="text-xs text-gray-500 text-center">
                      Or just start speaking to interrupt
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Image Preview - Shows above input when image is selected */}
        {uploadedImage && (
          <div className="flex items-start gap-3 bg-transparent p-3">
            <div className="relative group">
              <img 
                src={uploadedImage.previewUrl} 
                alt="Uploaded preview" 
                className="w-32 h-32 object-cover rounded-xl"
              />
              {/* Upload status indicator */}
              {uploadStatus === 'uploading' && (
                <div className="absolute inset-0 bg-black bg-opacity-50 rounded-xl flex items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
                </div>
              )}
              {uploadStatus === 'success' && (
                <div className="absolute top-2 right-2 bg-green-500 rounded-full p-1">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                  </svg>
                </div>
              )}
              {uploadStatus === 'error' && (
                <div className="absolute top-2 right-2 bg-red-500 rounded-full p-1">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                  </svg>
                </div>
              )}
              {/* Overlay buttons on hover */}
              <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all duration-200 rounded-xl flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                {/* Edit button */}
                <button
                  type="button"
                  onClick={handleEditImage}
                  disabled={isUploading}
                  className="w-8 h-8 bg-white rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Edit image"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>
                {/* Remove button */}
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  disabled={isUploading}
                  className="w-8 h-8 bg-white rounded-full flex items-center justify-center hover:bg-red-50 transition-colors text-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Remove image"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-700 truncate">
                {uploadedImage.file.name}
              </p>
              <p className="text-xs text-gray-500">
                {(uploadedImage.file.size / 1024).toFixed(1)} KB
              </p>
              {uploadedImage.uploadedData && (
                <p className="text-xs text-green-600 mt-1 font-medium">
                  ✓ Plant ID: {uploadedImage.uploadedData.plant_id}
                </p>
              )}
              {uploadStatus === 'uploading' && (
                <p className="text-xs text-blue-600 mt-1 font-medium animate-pulse">
                  Analyzing plant image...
                </p>
              )}
              {uploadStatus === 'error' && (
                <p className="text-xs text-red-600 mt-1 font-medium">
                  Upload failed. Please try again.
                </p>
              )}
              {uploadStatus === 'pending' && (
                <p className="text-xs text-amber-600 mt-1 font-medium">
                  Ready to analyze. Click send to upload.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Main Input Form */}
        <form className="flex-1" onSubmit={handleSubmit}>
          <div className="relative w-full">
            <input
              type="text"
              placeholder={
                isLoading
                  ? 'AI is responding...'
                  : uploadedImage
                    ? 'Enter your question about this plant (required)...'
                    : 'Research things type here...'
              }
              className={`w-full border border-gray-500 rounded-full pl-14 pr-14 py-4 lg:py-4 xl:py-5 focus:outline-none focus:ring-2 focus:ring-[#b5b35c] shadow-md bg-white transition-opacity ${
                isLoading ? 'opacity-60' : ''
              }`}
              value={value}
              onChange={handleInputChange}
              autoFocus={autoFocus}
              disabled={isUploading}
              style={{
                fontFamily: 'playfair-display-500, "Playfair Display", serif'
              }}
            />

            {/* File Upload Button - Inside input on the left */}
            <label 
              htmlFor="file-input"
              className={`absolute left-3 top-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 lg:w-10 lg:h-10 xl:w-10 xl:h-10 rounded-full bg-transparent text-gray-400 transition-colors ${
                isDisabled || isUploading ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:text-gray-600 hover:bg-gray-100'
              }`}
              title="Upload plant image for analysis"
            >
              <input 
                id="file-input"
                type="file" 
                className="hidden" 
                onChange={handleFileChange} 
                disabled={isDisabled || isUploading} 
                accept=".png,.jpg,.jpeg,.gif"
              />
              <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M9.33496 16.5V10.665H3.5C3.13273 10.665 2.83496 10.3673 2.83496 10C2.83496 9.63273 3.13273 9.33496 3.5 9.33496H9.33496V3.5C9.33496 3.13273 9.63273 2.83496 10 2.83496C10.3673 2.83496 10.665 3.13273 10.665 3.5V9.33496H16.5C16.8673 9.33496 17.165 9.63273 17.165 10C17.165 10.3673 16.8673 10.665 16.5 10.665H10.665V16.5C10.665 16.8673 10.3673 17.165 10 17.165C9.63273 17.165 9.33496 16.8673 9.33496 16.5Z" />
              </svg>
            </label>
            
            {isLoading ? (
              <button
                type="button"
                aria-label="Stop generating"
                onClick={handleStop}
                className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-full w-8 h-8 lg:w-10 lg:h-10 xl:w-10 xl:h-10 transition-all duration-200 bg-red-500 text-white hover:bg-red-600 active:scale-95"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" aria-hidden>
                  <rect x="6" y="6" width="12" height="12" rx="1" />
                </svg>
              </button>
            ) : (
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-3">
                {/* Microphone Button */}
                <button
                  type="button"
                  aria-label="Voice input"
                  onClick={handleVoiceClick}
                  disabled={isUploading}
                  className={`flex items-center justify-center rounded-full w-8 h-8 lg:w-10 lg:h-10 xl:w-12 xl:h-12 transition-all duration-200 ${
                    isUploading
                      ? 'bg-gray-400 text-gray-600 cursor-not-allowed opacity-50'
                      : 'bg-transparent text-gray-600 cursor-pointer hover:bg-gray-100 active:scale-95'
                  }`}
                >
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-6 h-6 lg:w-8 lg:h-8 xl:w-8 xl:h-8"
                    aria-hidden="true"
                  >
                    <path d="M10 12.5C11.3807 12.5 12.5 11.3807 12.5 10V5C12.5 3.61929 11.3807 2.5 10 2.5C8.61929 2.5 7.5 3.61929 7.5 5V10C7.5 11.3807 8.61929 12.5 10 12.5ZM10 12.5V15M10 15H8M10 15H12M6 9.5C6 9.5 6 11.5 10 11.5C14 11.5 14 9.5 14 9.5"
                      stroke="currentColor"
                      strokeWidth="1"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  </svg>
                </button>

                {/* Send Button */}
                <button
                  type="submit"
                  aria-label="Send message"
                  disabled={!hasText || isUploading}
                  className={`flex items-center justify-center rounded-full w-8 h-8 lg:w-10 lg:h-10 xl:w-10 xl:h-10 transition-all duration-200 ${
                    !hasText || isUploading
                      ? 'bg-gray-400 text-gray-600 cursor-not-allowed opacity-50'
                      : 'bg-[#676767] text-white cursor-pointer hover:bg-[#555] active:scale-95'
                  }`}
                >
                  {hasText || uploadedImage ? (
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-5 h-5"
                      aria-hidden="true"
                    >
                      <path d="M8.99992 16V6.41407L5.70696 9.70704C5.31643 10.0976 4.68342 10.0976 4.29289 9.70704C3.90237 9.31652 3.90237 8.6835 4.29289 8.29298L9.29289 3.29298L9.36907 3.22462C9.76184 2.90427 10.3408 2.92686 10.707 3.29298L15.707 8.29298L15.7753 8.36915C16.0957 8.76192 16.0731 9.34092 15.707 9.70704C15.3408 10.0732 14.7618 10.0958 14.3691 9.7754L14.2929 9.70704L10.9999 6.41407V16C10.9999 16.5523 10.5522 17 9.99992 17C9.44764 17 8.99992 16.5523 8.99992 16Z" />
                    </svg>
                  ) : (
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-5 h-5"
                      aria-hidden="true"
                    >
                      <path d="M7.167 15.416V4.583a.75.75 0 0 1 1.5 0v10.833a.75.75 0 0 1-1.5 0Zm4.166-2.5V7.083a.75.75 0 0 1 1.5 0v5.833a.75.75 0 0 1-1.5 0ZM3 11.25V8.75a.75.75 0 0 1 1.5 0v2.5a.75.75 0 0 1-1.5 0Zm12.5 0V8.75a.75.75 0 0 1 1.5 0v2.5a.75.75 0 0 1-1.5 0Z" />
                    </svg>
                  )}
                </button>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default Input;