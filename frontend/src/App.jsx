import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

const TypewriterMarkdown = ({ content, speed = 10, onType }) => {
  const [displayedContent, setDisplayedContent] = useState('');

  useEffect(() => {
    let i = 0;
    const interval = setInterval(() => {
      setDisplayedContent(content.substring(0, i));
      if (i % 5 === 0 && onType) {
        onType();
      }
      i++;
      if (i > content.length) {
        clearInterval(interval);
        if (onType) onType();
      }
    }, speed);

    return () => clearInterval(interval);
  }, [content, speed]);

  return <ReactMarkdown>{displayedContent}</ReactMarkdown>;
};

function App() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Hello! I am your document intelligence AI. Ask me anything about your document or upload a new PDF below!' }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [activeSource, setActiveSource] = useState('DEFAULT PDF');
  const [speakingIndex, setSpeakingIndex] = useState(null);
  
  const [activeEngine, setActiveEngine] = useState('LOCAL ZERO-KEY');
  const [currentTheme, setCurrentTheme] = useState('CYBER_GLASS');
  const [showMenu, setShowMenu] = useState(false);

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    fetch(`${API_BASE_URL}/`)
      .then((res) => res.json())
      .then((data) => {
        if (data && data.active_engine) {
          setActiveEngine(data.active_engine);
        }
      })
      .catch(() => setActiveEngine('Offline'));
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSpeak = (text, index) => {
    if (!('speechSynthesis' in window)) {
      alert('Built-in text-to-speech is not supported by your browser.');
      return;
    }

    if (speakingIndex === index) {
      window.speechSynthesis.cancel();
      setSpeakingIndex(null);
      return;
    }

    window.speechSynthesis.cancel();

    const cleanText = text
      .replace(/#+\s?/g, '')
      .replace(/[*_]{1,3}/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/`{1,3}[^`]*`{1,3}/g, '')
      .replace(/---/g, '')
      .trim();

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    utterance.onend = () => setSpeakingIndex(null);
    utterance.onerror = () => setSpeakingIndex(null);

    setSpeakingIndex(index);
    window.speechSynthesis.speak(utterance);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.pdf')) {
      alert('Please select a PDF file.');
      return;
    }

    setUploading(true);
    const fileName = file.name;
    
    setMessages((prev) => [
      ...prev,
      { role: 'assistant', content: `📥 **Uploading & processing document:** \`${fileName}\`...\n\nExtracting text, pages, and embedded pictures into the vector database. Please wait a moment.` }
    ]);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Failed to upload PDF');
      }

      const data = await response.json();

      if (data.status === 'success') {
        const stats = data.stats;
        setActiveSource(fileName);
        setMessages((prev) => [
          ...prev,
          { 
            role: 'assistant', 
            content: `✅ **Ingestion Complete for \`${fileName}\`!**\n\n* **Pages Processed:** ${stats.pages}\n* **Images Extracted:** ${stats.images}\n* **Text Chunks Indexed:** ${stats.chunks}\n\nYou can now ask any question about **${fileName}**!` 
          }
        ]);
      } else {
        throw new Error(data.error || 'Upload error');
      }
    } catch (err) {
      console.error('File upload error:', err);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `❌ **Upload Error:** Failed to process \`${fileName}\`. Please ensure the backend is running.` }
      ]);
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading || uploading) return;

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeakingIndex(null);
    }

    const userMessage = { role: 'user', content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question: userMessage.content }),
      });

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const data = await response.json();
      let botContent = data.answer;
      
      if (data.sources && data.sources.length > 0) {
        const cleanSource = data.sources[0].split('\\').pop().split('/').pop();
        if (cleanSource && cleanSource !== 'undefined') {
          setActiveSource(cleanSource);
        }
      }

      setMessages((prev) => [...prev, { role: 'assistant', content: botContent }]);
    } catch (error) {
      console.error('Error fetching chat response:', error);
      setMessages((prev) => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error connecting to the server. Please make sure the FastAPI backend is running.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    /* Full-Screen Root Container */
    <div className={`relative h-screen w-full font-sans overflow-hidden flex flex-col transition-all duration-500 ${
      currentTheme === 'SPIDERMAN' 
        ? 'bg-[#000000] text-[#F0F4F8] spider-world-glitch' 
        : 'bg-[#2C3531] text-[#D1E8E2]'
    }`}>
      
      {/* Background Layer: Glow Halos for Spider-Man / Orbs for Cyber-Glass */}
      <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none z-0 flex items-center justify-center">
        {currentTheme === 'SPIDERMAN' ? (
          <>
            {/* Ambient Neon Halos */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-[#FF1973]/20 rounded-full filter blur-[140px] opacity-70 animate-pulse"></div>
            <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-[#00FFE7]/20 rounded-full filter blur-[130px] opacity-50"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-[#3A0CA3]/40 rounded-full filter blur-[140px] opacity-60"></div>

            {/* HD BLENDED SPIDER EMBLEM IMAGE */}
            <img 
              src="/spider_bg.png" 
              alt="Spider-Verse Emblem" 
              className="w-[85%] max-w-[900px] max-h-[85vh] spider-emblem-hd pointer-events-none select-none"
            />
          </>
        ) : (
          /* CYBER-GLASS BACKGROUND BLOBS */
          <>
            <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-[#116466] rounded-full filter blur-[128px] opacity-60 animate-blob"></div>
            <div className="absolute top-[20%] right-[-5%] w-[400px] h-[400px] bg-[#D9B08C] rounded-full filter blur-[128px] opacity-40 animate-blob animation-delay-2000"></div>
            <div className="absolute bottom-[-10%] left-[20%] w-[600px] h-[600px] bg-[#116466] rounded-full filter blur-[128px] opacity-50 animate-blob animation-delay-4000"></div>
          </>
        )}
      </div>

      {/* =========================================================
          CYBER-GLASS ANIMATED TECH LINES OVERLAY (VISIBLE ONLY ON CYBER-GLASS THEME)
         ========================================================= */}
      {currentTheme === 'CYBER_GLASS' && (
        <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none z-10">
          <svg className="w-full h-full opacity-80" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="cyber-grid" width="50" height="50" patternUnits="userSpaceOnUse">
                <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#116466" strokeWidth="1.2" strokeOpacity="0.4"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#cyber-grid)" />
            
            {/* Animated Motion Tech Lines (Drawing back & forth) */}
            <path d="M 0 120 L 350 120 L 450 350 L 1200 350" fill="none" stroke="#D9B08C" strokeWidth="3" className="tech-line" />
            <path d="M 150 850 L 400 600 L 900 600 L 1400 150" fill="none" stroke="#FFCB9A" strokeWidth="2.5" className="tech-line-reverse" />
            <path d="M 0 550 L 250 550 L 320 420 L 850 420 L 980 650 L 1600 650" fill="none" stroke="#116466" strokeWidth="4" className="tech-line" />
          </svg>
          
          {/* Laser Scanline */}
          <div className="absolute top-0 left-0 w-full h-2 bg-[#D9B08C]/40 shadow-[0_0_15px_#D9B08C] animate-scanline"></div>
        </div>
      )}

      {/* Main Interaction Layout Layer */}
      <div className="relative z-20 w-full h-full flex flex-col flex-1 bg-transparent">
        
        {/* Content Layer */}
        <div className="relative z-20 flex flex-col h-full w-full">
          
          {/* Header */}
          <header className={`px-8 py-4 border-b flex items-center justify-between backdrop-blur-md transition-all ${
            currentTheme === 'SPIDERMAN' 
              ? 'border-[#FF1973]/50 bg-[#000000]/70 glitch-spider-box' 
              : 'border-[#116466]/40 bg-[#2C3531]/80 shadow-lg'
          }`}>
            <div className="flex items-center gap-4">
              <div className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-xl shadow-lg border ${
                currentTheme === 'SPIDERMAN' 
                  ? 'bg-[#FF1973] text-[#00FFE7] border-[#00FFE7]/70 glitch-spider-box-fast' 
                  : 'bg-[#116466] text-[#FFCB9A] border-[#116466]/60 glitch-effect'
              }`}>
                {currentTheme === 'SPIDERMAN' ? '🕷️' : '⬡'}
              </div>
              <div>
                {/* Updated Title to PrismRAG */}
                <h1 className={`text-2xl font-black tracking-wider uppercase ${
                  currentTheme === 'SPIDERMAN' ? 'text-[#FF1973]' : 'text-[#FFCB9A]'
                }`}>
                  PrismRAG
                </h1>
                <p className={`text-xs font-mono uppercase tracking-widest mt-0.5 ${
                  currentTheme === 'SPIDERMAN' ? 'text-[#00FFE7]' : 'text-[#D9B08C]'
                }`}>
                  ZERO API KEY LOCAL RAG // ENGINE: {activeEngine} // SRC: {activeSource}
                </p>
              </div>
            </div>
            
            {/* Header Right Actions */}
            <div className="flex items-center gap-3">
              {/* Upload Button */}
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || loading}
                className={`flex items-center gap-2 px-4 py-2 font-mono text-xs uppercase tracking-wider rounded-md border transition-all disabled:opacity-50 shadow-md ${
                  currentTheme === 'SPIDERMAN'
                    ? 'bg-[#FF1973] hover:bg-[#00FFE7] text-white hover:text-black border-[#00FFE7]/60 glitch-spider-box-delayed'
                    : 'bg-[#116466] hover:bg-[#D9B08C] text-[#FFCB9A] hover:text-[#2C3531] border-[#116466]/80'
                }`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m6.75 12-3-3m0 0-3 3m3-3v6m-1.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                </svg>
                <span>{uploading ? 'Processing...' : 'Upload PDF'}</span>
              </button>

              {/* THREE DOTS MENU BUTTON */}
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setShowMenu(!showMenu)}
                  title="Select UI Theme"
                  className={`w-9 h-9 rounded-md flex items-center justify-center text-lg font-bold border transition-all ${
                    currentTheme === 'SPIDERMAN'
                      ? 'bg-[#000000] text-[#00FFE7] border-[#00FFE7]/70 hover:bg-[#FF1973]/40 glitch-spider-box-fast'
                      : 'bg-[#2C3531] text-[#FFCB9A] border-[#116466]/60 hover:bg-[#116466]/40'
                  }`}
                >
                  ⋮
                </button>

                {/* Dropdown Menu */}
                {showMenu && (
                  <div className={`absolute right-0 mt-2 w-56 rounded-xl border shadow-2xl backdrop-blur-2xl z-50 overflow-hidden py-2 font-mono text-xs ${
                    currentTheme === 'SPIDERMAN'
                      ? 'bg-[#000000]/95 border-[#00FFE7]/70 text-[#F0F4F8] glitch-spider-box'
                      : 'bg-[#2C3531]/95 border-[#116466]/50 text-[#D1E8E2]'
                  }`}>
                    <div className={`px-4 py-1.5 text-[10px] uppercase tracking-wider font-bold border-b mb-1 ${
                      currentTheme === 'SPIDERMAN' ? 'text-[#00FFE7] border-[#FF1973]/30' : 'text-[#FFCB9A] border-[#116466]/30'
                    }`}>
                      SELECT THEME
                    </div>

                    <button
                      onClick={() => { setCurrentTheme('CYBER_GLASS'); setShowMenu(false); }}
                      className={`w-full text-left px-4 py-2.5 flex items-center justify-between transition-colors ${
                        currentTheme === 'CYBER_GLASS' ? 'bg-[#116466]/40 text-[#FFCB9A] font-bold' : 'hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-2">🧪 Cyber-Glass Teal</span>
                      {currentTheme === 'CYBER_GLASS' && <span>✓</span>}
                    </button>

                    <button
                      onClick={() => { setCurrentTheme('SPIDERMAN'); setShowMenu(false); }}
                      className={`w-full text-left px-4 py-2.5 flex items-center justify-between transition-colors ${
                        currentTheme === 'SPIDERMAN' ? 'bg-[#FF1973]/30 text-[#00FFE7] font-bold' : 'hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-2">🕷️ Spider-Verse Emblem</span>
                      {currentTheme === 'SPIDERMAN' && <span>✓</span>}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Hidden File Input */}
          <input
            type="file"
            ref={fileInputRef}
            accept=".pdf"
            onChange={handleFileUpload}
            style={{ display: 'none' }}
          />

          {/* Chat Messages */}
          <main className="flex-1 overflow-y-auto p-6 sm:p-8 flex flex-col gap-8 scroll-smooth w-full max-w-5xl mx-auto">
            {messages.map((msg, index) => (
              <div 
                key={index} 
                className={`flex w-full items-start ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm mr-4 mt-1 border ${
                    currentTheme === 'SPIDERMAN' 
                      ? 'bg-[#FF1973] text-[#00FFE7] border-[#00FFE7]/70 glitch-spider-box-fast' 
                      : 'bg-[#116466] text-[#FFCB9A] border-[#116466]/60 glitch-effect'
                  }`}>
                    {currentTheme === 'SPIDERMAN' ? '🕷️' : '⬡'}
                  </div>
                )}

                {/* CHAT BUBBLE CONTAINER */}
                <div 
                  className={`relative group max-w-[85%] sm:max-w-[75%] rounded-2xl px-6 py-4 text-[15px] leading-relaxed markdown-body transition-all ${
                    msg.role === 'user' 
                      ? currentTheme === 'SPIDERMAN'
                        ? 'bg-[#FF1973]/90 text-white rounded-br-sm border-2 border-[#FF1973] glitch-spider-box'
                        : 'bg-[#116466]/90 text-[#D1E8E2] rounded-br-sm border border-[#116466]' 
                      : currentTheme === 'SPIDERMAN'
                        ? 'bg-[#000000]/85 border-2 border-[#00FFE7]/70 text-[#F0F4F8] rounded-bl-sm backdrop-blur-md glitch-spider-box-delayed'
                        : 'bg-[#2C3531]/85 border border-[#D9B08C]/40 text-[#D1E8E2] rounded-bl-sm backdrop-blur-md shadow-lg'
                  }`}
                >
                  {msg.role === 'assistant' ? (
                    <TypewriterMarkdown content={msg.content} onType={scrollToBottom} speed={10} />
                  ) : (
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  )}

                  {/* Browser Speech Reader Button */}
                  {msg.role === 'assistant' && (
                    <div className={`mt-3 pt-2 border-t flex items-center justify-between ${
                      currentTheme === 'SPIDERMAN' ? 'border-[#00FFE7]/30' : 'border-[#D9B08C]/20'
                    }`}>
                      <button
                        onClick={() => handleSpeak(msg.content, index)}
                        className={`flex items-center gap-1.5 text-xs font-mono py-1 px-2.5 rounded border transition-all ${
                          currentTheme === 'SPIDERMAN'
                            ? 'text-[#00FFE7] bg-[#FF1973]/30 border-[#00FFE7]/70 hover:bg-[#FF1973]/60'
                            : 'text-[#FFCB9A] bg-[#116466]/40 border-[#116466] hover:bg-[#116466]'
                        }`}
                        title={speakingIndex === index ? "Stop Reading" : "Read Aloud"}
                      >
                        {speakingIndex === index ? (
                          <>
                            <span className="w-2 h-2 rounded-full bg-[#FF1973] animate-ping"></span>
                            <span>Stop Voice</span>
                          </>
                        ) : (
                          <>
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5">
                              <path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.5A2.25 2.25 0 002.25 9.75v4.5c0 1.242 1.008 2.25 2.25 2.25h1.94l4.5 4.5c.944.945 2.56.276 2.56-1.06V4.06zM18.584 5.106a.75.75 0 011.06 0c3.808 3.807 3.808 9.98 0 13.788a.75.75 0 11-1.06-1.06 12.25 12.25 0 000-11.668.75.75 0 010-1.06z" />
                              <path d="M16.463 8.227a.75.75 0 011.06 0 7.75 7.75 0 010 10.96.75.75 0 11-1.06-1.06 6.25 6.25 0 000-8.84.75.75 0 010-1.06z" />
                            </svg>
                            <span>Read Aloud</span>
                          </>
                        )}
                      </button>
                      <span className={`text-[10px] font-mono uppercase ${
                        currentTheme === 'SPIDERMAN' ? 'text-[#FFD700]' : 'text-[#D9B08C]/70'
                      }`}>Browser Native TTS</span>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {(loading || uploading) && (
              <div className="flex w-full justify-start">
                 <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm mr-4 mt-1 border ${
                   currentTheme === 'SPIDERMAN' ? 'bg-[#FF1973] text-[#00FFE7] glitch-spider-box-fast' : 'bg-[#116466] text-[#FFCB9A] glitch-effect'
                 }`}>
                    {currentTheme === 'SPIDERMAN' ? '🕷️' : '⬡'}
                 </div>
                <div className={`rounded-2xl rounded-bl-sm px-6 py-5 flex items-center gap-3 backdrop-blur-md border-2 ${
                  currentTheme === 'SPIDERMAN' ? 'bg-[#000000]/95 border-[#00FFE7]/70 glitch-spider-box' : 'bg-[#2C3531]/90 border-[#116466]/60'
                }`}>
                  <div className="w-2.5 h-2.5 bg-[#00FFE7] rounded-full animate-pulse"></div>
                  <div className="w-2.5 h-2.5 bg-[#FF1973] rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                  <div className="w-2.5 h-2.5 bg-[#FFD700] rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                  <span className={`text-xs font-mono ml-2 ${
                    currentTheme === 'SPIDERMAN' ? 'text-[#00FFE7]' : 'text-[#FFCB9A]'
                  }`}>
                    {uploading ? 'Processing PDF & Extracting Images...' : 'Analyzing Query...'}
                  </span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </main>

          {/* Input Footer */}
          <footer className={`px-6 pt-4 pb-3 sm:px-8 sm:pt-6 sm:pb-4 bg-transparent border-t backdrop-blur-md transition-all ${
            currentTheme === 'SPIDERMAN' 
              ? 'border-[#FF1973]/40 bg-[#000000]/70 glitch-spider-box' 
              : 'border-[#116466]/30 bg-[#2C3531]/70'
          }`}>
            <form 
              onSubmit={handleSubmit}
              className="relative flex items-center w-full max-w-5xl mx-auto"
            >
              {/* PDF Upload Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading || uploading}
                title="Upload New PDF"
                className={`absolute left-3 z-20 p-2 transition-colors disabled:opacity-50 ${
                  currentTheme === 'SPIDERMAN' ? 'text-[#00FFE7] hover:text-[#FF1973]' : 'text-[#D9B08C] hover:text-[#FFCB9A]'
                }`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m18.375 12.739-7.693 7.693a4.5 4.5 0 0 1-6.364-6.364l10.94-10.94A3 3 0 1 1 19.5 7.372L8.552 18.32m.009-.01-.01.01m5.699-9.941-7.81 7.81a1.5 1.5 0 0 0 2.112 2.13" />
                </svg>
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question or upload a PDF..."
                className={`w-full rounded-none rounded-l-md py-4 pl-12 pr-16 focus:outline-none transition-all shadow-inner backdrop-blur-xl font-mono text-sm border-2 ${
                  currentTheme === 'SPIDERMAN'
                    ? 'bg-[#000000]/90 border-[#00FFE7]/70 text-[#F0F4F8] focus:ring-2 focus:ring-[#FF1973] focus:border-[#FF1973] placeholder-[#00FFE7]/70 glitch-spider-box-delayed'
                    : 'bg-[#2C3531]/90 border-[#116466]/60 text-[#D1E8E2] focus:ring-1 focus:ring-[#D9B08C] focus:border-[#D9B08C] placeholder-[#D9B08C]/60'
                }`}
                disabled={loading || uploading}
              />

              <button 
                type="submit" 
                disabled={!input.trim() || loading || uploading}
                className={`absolute right-0 top-0 bottom-0 w-14 border-2 rounded-none rounded-r-md flex items-center justify-center transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                  currentTheme === 'SPIDERMAN'
                    ? 'bg-[#FF1973] text-[#00FFE7] hover:bg-[#00FFE7] hover:text-black border-[#00FFE7]/70 glitch-spider-box-fast'
                    : 'bg-[#116466] text-[#FFCB9A] hover:bg-[#D9B08C] hover:text-[#2C3531] border-[#116466]'
                }`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                  <path d="M3.478 2.404a.75.75 0 0 0-.926.941l2.432 7.905H13.5a.75.75 0 0 1 0 1.5H4.984l-2.432 7.905a.75.75 0 0 0 0-1.218A60.517 60.517 0 0 0 3.478 2.404Z" />
                </svg>
              </button>
            </form>
            <div className="text-center mt-2 text-[10px] font-mono tracking-widest flex items-center justify-center gap-2">
              <span className={`w-1.5 h-1.5 rounded-full ${
                currentTheme === 'SPIDERMAN' ? 'bg-[#FF1973] glitch-spider-box-fast' : 'bg-[#116466] glitch-effect'
              }`}></span>
              <span className={currentTheme === 'SPIDERMAN' ? 'text-[#00FFE7]' : 'text-[#D9B08C]/70'}>
                PrismRAG // {currentTheme === 'SPIDERMAN' ? 'SPIDER-VERSE EMBLEM' : 'CYBER-GLASS ACTIVE'}
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}

export default App;
