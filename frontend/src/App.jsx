import React, { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Phone, PhoneOff, VolumeX, Sun, Moon } from 'lucide-react';

const RevoltVoiceChat = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('Disconnected');
  const [error, setError] = useState('');
  const [currentTranscript, setCurrentTranscript] = useState('');
  const [darkMode, setDarkMode] = useState(false);

  const wsRef = useRef(null);
  const recognitionRef = useRef(null);
  const synthRef = useRef(null);

  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onstart = () => {
        console.log('Speech recognition started');
        setIsListening(true);
        setError('');
      };

      recognitionRef.current.onresult = (event) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        
        setCurrentTranscript(transcript);
        
        
        if (event.results[event.results.length - 1].isFinal) {
          console.log('Final transcript:', transcript);
          setIsThinking(true); 
          sendTextToBackend(transcript);
        }
      };

      recognitionRef.current.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setError('Speech recognition error: ' + event.error);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        console.log('Speech recognition ended');
        setIsListening(false);
        setCurrentTranscript('');
      };
    } else {
      setError('Speech recognition not supported in this browser');
    }

    if ('speechSynthesis' in window) {
      synthRef.current = window.speechSynthesis;
    } else {
      setError('Speech synthesis not supported in this browser');
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (synthRef.current) {
        synthRef.current.cancel();
      }
    };
  }, []);

  const connectWebSocket = () => {
    try {
      if (wsRef.current) {
        wsRef.current.close();
      }

      console.log('Connecting to WebSocket...');
      wsRef.current = new WebSocket('wss://revai-rhmy.onrender.com');
      
      wsRef.current.onopen = () => {
        console.log('WebSocket connected');
        setConnectionStatus('Connected');
        setError('');
        
        wsRef.current.send(JSON.stringify({ type: 'start_session' }));
      };

      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('Received:', data.type);

          switch (data.type) {
            case 'session_started':
              setIsConnected(true);
              setConnectionStatus('Session Active');
              break;

            case 'audio_response':
              setIsThinking(false);
              speakText(data.audio); 
              break;

            case 'session_ended':
              setIsConnected(false);
              setConnectionStatus('Session Ended');
              break;

            case 'error':
              setError(data.message);
              break;

            default:
              console.log('Unknown message type:', data.type);
          }
        } catch (err) {
          console.error('Error parsing message:', err);
        }
      };

      wsRef.current.onclose = () => {
        console.log('WebSocket disconnected');
        setIsConnected(false);
        setConnectionStatus('Disconnected');
      };

      wsRef.current.onerror = (error) => {
        console.error('WebSocket error:', error);
        setError('Connection error');
      };

    } catch (err) {
      console.error('Failed to connect:', err);
      setError('Failed to connect to server');
    }
  };

  const sendTextToBackend = (text) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'text_from_speech',
        text: text
      }));
    }
  };

  const speakText = (text) => {
    if (synthRef.current && text) {
      synthRef.current.cancel();
      
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      
      const voices = synthRef.current.getVoices();
      const femaleVoice = voices.find(voice => 
        voice.name.includes('Female') || 
        voice.name.includes('Zira') || 
        voice.name.includes('Hazel') ||
        voice.gender === 'female'
      );
      
      if (femaleVoice) {
        utterance.voice = femaleVoice;
      }

      utterance.onstart = () => {
        setIsSpeaking(true);
      };

      utterance.onend = () => {
        setIsSpeaking(false);
      };

      utterance.onerror = (event) => {
        console.error('Speech synthesis error:', event);
        setIsSpeaking(false);
      };

      synthRef.current.speak(utterance);
    }
  };


  const startSession = () => {
    if (!isConnected) {
      connectWebSocket();
    } else {
      startListening();
    }
  };

  const startListening = () => {
    if (recognitionRef.current && !isListening) {
      try {
        recognitionRef.current.start();
      } catch (err) {
        console.error('Failed to start recognition:', err);
        setError('Failed to start speech recognition');
      }
    }
  };

  const stopListening = () => {
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
    }
  };

  const endSession = () => {
    if (wsRef.current) {
      wsRef.current.send(JSON.stringify({ type: 'end_session' }));
      wsRef.current.close();
    }
    
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    
    if (synthRef.current) {
      synthRef.current.cancel();
    }
    
    setIsConnected(false);
    setIsListening(false);
    setIsSpeaking(false);
    setConnectionStatus('Disconnected');
  };

  const stopSpeaking = () => {
    if (synthRef.current) {
      synthRef.current.cancel();
      setIsSpeaking(false);
    }
  };

  return (
    <div className={`min-h-screen transition-all duration-500 ${
      darkMode 
        ? 'bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900' 
        : 'bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50'
    } flex items-center justify-center p-4`}>
      
      {/* Dark Mode Toggle - Top Right of Page */}
      <div className="fixed top-4 right-4 z-20">
        <button
          onClick={() => setDarkMode(!darkMode)}
          className={`p-3 rounded-full transition-all duration-300 transform hover:scale-110 shadow-lg ${
            darkMode 
              ? 'bg-yellow-500 hover:bg-yellow-400 text-white shadow-yellow-500/25' 
              : 'bg-gray-700 hover:bg-gray-600 text-yellow-400 shadow-gray-700/25'
          }`}
        >
          {darkMode ? <Sun size={24} /> : <Moon size={24} />}
        </button>
      </div>
      
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className={`absolute top-1/4 left-1/4 w-64 h-64 rounded-full opacity-20 animate-pulse ${
          darkMode ? 'bg-blue-500' : 'bg-purple-300'
        }`}></div>
        <div className={`absolute bottom-1/4 right-1/4 w-48 h-48 rounded-full opacity-20 animate-bounce ${
          darkMode ? 'bg-purple-500' : 'bg-blue-300'
        }`} style={{ animationDelay: '1s' }}></div>
        <div className={`absolute top-1/2 right-1/3 w-32 h-32 rounded-full opacity-20 animate-ping ${
          darkMode ? 'bg-indigo-500' : 'bg-pink-300'
        }`} style={{ animationDelay: '2s' }}></div>
      </div>

      {/* Main Content - No Boundaries */}
      <div className="relative z-10 w-full max-w-md transition-all duration-500">
        
        {/* Header */}
        <div className="text-center mb-8">
          <div className={`rounded-2xl p-6 mb-6 transition-all duration-500 transform hover:scale-105 ${
            darkMode 
              ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg shadow-blue-500/25' 
              : 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg shadow-blue-500/25'
          }`}>
            <h1 className="text-3xl font-bold mb-2 animate-pulse">Rev</h1>
            <p className={`text-sm ${darkMode ? 'text-blue-100' : 'text-blue-100'}`}>
              Revolt Motors Voice Assistant
            </p>
          </div>
          
          {/* Connection Status */}
          <div className="flex items-center justify-center space-x-3 mb-4">
            <div className={`w-4 h-4 rounded-full transition-all duration-300 ${
              connectionStatus === 'Session Active' ? 'bg-green-500 animate-pulse shadow-lg shadow-green-500/50' :
              connectionStatus === 'Connected' ? 'bg-yellow-500 animate-pulse shadow-lg shadow-yellow-500/50' : 
              'bg-red-500 animate-pulse shadow-lg shadow-red-500/50'
            }`}></div>
            <span className={`text-sm font-medium ${
              darkMode ? 'text-gray-300' : 'text-gray-600'
            }`}>{connectionStatus}</span>
          </div>
        </div>

        {/* Current Status with Animations */}
        <div className="text-center mb-8 min-h-[80px] flex items-center justify-center">
          {isListening && (
            <div className={`rounded-xl p-4 transition-all duration-300 transform animate-pulse ${
              darkMode 
                ? 'bg-blue-900/50 border border-blue-500/30 text-blue-300' 
                : 'bg-blue-50 border border-blue-200 text-blue-800'
            }`}>
              <div className="flex items-center justify-center space-x-2">
                <div className="flex space-x-1">
                  <div className="w-2 h-6 bg-current rounded-full animate-bounce"></div>
                  <div className="w-2 h-6 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-6 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
                <span className="text-sm font-medium">Listening...</span>
              </div>
            </div>
          )}
          
          {isThinking && (
            <div className={`rounded-xl p-4 transition-all duration-300 transform ${
              darkMode 
                ? 'bg-purple-900/50 border border-purple-500/30 text-purple-300' 
                : 'bg-purple-50 border border-purple-200 text-purple-800'
            }`}>
              <div className="flex items-center justify-center space-x-3">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-current rounded-full animate-pulse"></div>
                  <div className="w-2 h-2 bg-current rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                  <div className="w-2 h-2 bg-current rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                  <div className="w-2 h-2 bg-current rounded-full animate-pulse" style={{ animationDelay: '0.6s' }}></div>
                  <div className="w-2 h-2 bg-current rounded-full animate-pulse" style={{ animationDelay: '0.8s' }}></div>
                </div>
                <span className="text-sm font-medium animate-pulse">🧠 Rev is thinking...</span>
              </div>
            </div>
          )}
          
          {isSpeaking && (
            <div className={`rounded-xl p-4 transition-all duration-300 transform animate-pulse ${
              darkMode 
                ? 'bg-green-900/50 border border-green-500/30 text-green-300' 
                : 'bg-green-50 border border-green-200 text-green-800'
            }`}>
              <div className="flex items-center justify-center space-x-2">
                <div className="flex space-x-1">
                  <div className="w-1 h-4 bg-current rounded-full animate-bounce"></div>
                  <div className="w-1 h-6 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-1 h-8 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  <div className="w-1 h-6 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></div>
                  <div className="w-1 h-4 bg-current rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                </div>
                <span className="text-sm font-medium">Rev is speaking...</span>
              </div>
            </div>
          )}
        </div>

        {/* Voice Controls */}
        <div className="flex justify-center space-x-8 mb-8">
          {!isConnected ? (
            <button
              onClick={startSession}
              className="group relative bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white p-6 rounded-full shadow-lg shadow-green-500/25 transition-all duration-300 transform hover:scale-110 hover:shadow-xl hover:shadow-green-500/40"
            >
              <Phone size={32} />
              <div className="absolute inset-0 rounded-full bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            </button>
          ) : (
            <>
              {!isListening ? (
                <button
                  onClick={startListening}
                  disabled={isSpeaking || isThinking}
                  className="group relative bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 disabled:from-gray-400 disabled:to-gray-500 text-white p-6 rounded-full shadow-lg shadow-blue-500/25 transition-all duration-300 transform hover:scale-110 hover:shadow-xl hover:shadow-blue-500/40 disabled:cursor-not-allowed disabled:transform-none"
                >
                  <Mic size={32} />
                  <div className="absolute inset-0 rounded-full bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </button>
              ) : (
                <button
                  onClick={stopListening}
                  className="group relative bg-gradient-to-r from-gray-500 to-gray-600 hover:from-gray-600 hover:to-gray-700 text-white p-6 rounded-full shadow-lg shadow-gray-500/25 transition-all duration-300 transform hover:scale-110 hover:shadow-xl animate-pulse"
                >
                  <MicOff size={32} />
                  <div className="absolute inset-0 rounded-full bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </button>
              )}

              {isSpeaking && (
                <button
                  onClick={stopSpeaking}
                  className="group relative bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white p-6 rounded-full shadow-lg shadow-orange-500/25 transition-all duration-300 transform hover:scale-110 hover:shadow-xl hover:shadow-orange-500/40 animate-pulse"
                >
                  <VolumeX size={32} />
                  <div className="absolute inset-0 rounded-full bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                </button>
              )}

              <button
                onClick={endSession}
                className="group relative bg-gradient-to-r from-red-500 to-pink-500 hover:from-red-600 hover:to-pink-600 text-white p-6 rounded-full shadow-lg shadow-red-500/25 transition-all duration-300 transform hover:scale-110 hover:shadow-xl hover:shadow-red-500/40"
              >
                <PhoneOff size={32} />
                <div className="absolute inset-0 rounded-full bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              </button>
            </>
          )}
        </div>

        {/* Instructions */}
        <div className={`text-center text-sm mb-6 transition-colors duration-500 ${
          darkMode ? 'text-gray-300' : 'text-gray-600'
        }`}>
          {!isConnected ? (
            <p className="animate-fade-in"> Click the phone icon to start your voice session with Rev</p>
          ) : !isListening && !isSpeaking ? (
            <p className="animate-fade-in">🎤 Click the microphone to ask Rev about Revolt Motors</p>
          ) : isListening ? (
            <p className="animate-fade-in">👂 Speak now... Rev is listening attentively</p>
          ) : (
            <p className="animate-fade-in">🤖 Rev is thinking and responding...</p>
          )}
        </div>

        {/* Error Display */}
        {error && (
          <div className={`rounded-xl p-4 mb-6 transition-all duration-300 transform animate-shake ${
            darkMode 
              ? 'bg-red-900/50 border border-red-500/30 text-red-300' 
              : 'bg-red-50 border border-red-200 text-red-600'
          }`}>
            <p className="text-sm font-medium">⚠️ {error}</p>
          </div>
        )}

        {/* Footer */}
        <div className={`text-center text-xs mt-8 transition-colors duration-500 ${
          darkMode ? 'text-gray-400' : 'text-gray-500'
        }`}>
          <p className="animate-fade-in"> Powered by Revolt Motors & Gemini AI </p>
        </div>
      </div>

      <style jsx = "true">{`
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        
        .animate-fade-in {
          animation: fade-in 0.5s ease-out;
        }
        
        .animate-shake {
          animation: shake 0.5s ease-in-out;
        }
      `}</style>
    </div>
  );
};

export default RevoltVoiceChat;
