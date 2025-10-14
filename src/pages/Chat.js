import { useEffect, useState, useRef, useCallback } from "react";
import axios from "axios";
import BASE_URL from "../config/api";
import { FiMenu, FiSend, FiSearch } from "react-icons/fi";
// import { FiPlus } from "react-icons/fi"; // Commented out - not used
import { ImSpinner8 } from "react-icons/im";
import "../styles/global.css";
import LogoutButton from "../components/LogoutButton";
import StackblitzLauncher from "../components/StackblitzLauncher";
import AdvancedEditor from '../components/AdvancedEditor';
import PPTChatComponent from '../components/PPTChatComponent';
import socket from "../config/Socket";


const Chat = () => {
  const [message, setMessage] = useState("");
  const [chats, setChats] = useState([]);
  const [error, setError] = useState("");
  const [threads, setThreads] = useState([]);
  const [currentThreadId, setCurrentThreadId] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  
  // Smooth streaming states
  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const streamingTimeoutRef = useRef(null);
  const scrollTimeoutRef = useRef(null);
  const animationFrameRef = useRef(null);

  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [weatherSearch, setWeatherSearch] = useState("");

  const [newsArticles, setNewsArticles] = useState([]);
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsError, setNewsError] = useState("");

  const [showAdvancedEditor, setShowAdvancedEditor] = useState(false);
  const [htmlForVisualEdit, setHtmlForVisualEdit] = useState('');

  const [htmlContent, setHtmlContent] = useState('');
  const [cssContent, setCssContent] = useState('');
  const [jsContent, setJsContent] = useState('');

  // PPT-related state
  const [pptSlides, setPptSlides] = useState([]);
  const [isGeneratingPPT, setIsGeneratingPPT] = useState(false);
  const [pptError, setPptError] = useState('');

  // const [streamingResponses, setStreamingResponses] = useState({}); // Commented out - not used

  const fetchNewsByCountry = async (countryCode) => {
    if (!countryCode) return;
    setNewsLoading(true);
    setNewsError("");
    try {
      const response = await axios.get(`${BASE_URL}/api/news`);
      setNewsArticles(response.data.articles);
    } catch (error) {
      setNewsError("Failed to fetch news.");
    } finally {
      setNewsLoading(false);
    }
  };
  useEffect(() => {
    if (weather && weather.sys && weather.sys.country) {
      fetchNewsByCountry(weather.sys.country);
    }
  }, [weather]);



  const fetchWeatherByCoords = async (lat, lon) => {
  setWeatherLoading(true);
  setWeatherError("");
  try {
    const response = await axios.get(
      `${BASE_URL}/api/weather/coords?lat=${lat}&lon=${lon}`
    );
    setWeather(response.data);
  } catch (error) {
    setWeatherError("Failed to fetch weather data.");
  } finally {
    setWeatherLoading(false);
  }
};

  const fetchWeatherByCity = async (city) => {
  if (!city) return;
  setWeatherLoading(true);
  setWeatherError("");
  try {
    const response = await axios.get(
      `${BASE_URL}/api/weather/city?city=${city}`
    );
    setWeather(response.data);
  } catch (error) {
    setWeatherError("City not found.");
  } finally {
    setWeatherLoading(false);
  }
};

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          fetchWeatherByCoords(position.coords.latitude, position.coords.longitude);
        },
        () => {
          setWeatherError("Geolocation permission denied.");
        }
      );
    } else {
      setWeatherError("Geolocation is not supported by this browser.");
    }
  }, []);




  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Optimized smooth scrolling with debouncing
  const smoothScrollToBottom = useCallback(() => {
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = setTimeout(() => {
      scrollToBottom();
    }, 50); // Debounce scroll calls
  }, []);

  // Smooth streaming text update using requestAnimationFrame
  const updateStreamingText = useCallback((newText) => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    
    animationFrameRef.current = requestAnimationFrame(() => {
      setStreamingText(newText);
      smoothScrollToBottom();
    });
  }, [smoothScrollToBottom]);

  const fetchThreads = async () => {
    console.log("Fetching threads..."); // Log the start of the fetch

    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(
        `${BASE_URL}/api/auth/threads`,
        { headers: { Authorization: token } }
      );
      setThreads(response.data);
    } catch (error) {
      console.error("Failed to fetch threads:", error);
    }
  };

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const token = query.get('token');

    if (token) {
      localStorage.setItem("token", token);
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    const initializeChat = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await axios.post(
          `${BASE_URL}/api/auth/start-chat`,
          {},
          { headers: { Authorization: token } }
        );
        setCurrentThreadId(response.data.threadId);
      } catch (error) {
        setError("Failed to initialize chat session");
      }
    };



    initializeChat();
    fetchThreads();
  }, []);

  useEffect(() => {
    const fetchChats = async () => {
      if (!currentThreadId) return;

      try {
        const token = localStorage.getItem("token");
        if (!token) throw new Error("Unauthorized. Please log in again.");

        const response = await axios.get(
          `${BASE_URL}/api/auth/get-history?threadId=${currentThreadId}`,
          { headers: { Authorization: token } }
        );

        setChats(response.data);
        setError("");
      } catch (err) {
        setError(err.response?.data?.message || "Failed to fetch chats.");
      }
    };

    fetchChats();
  }, [currentThreadId]);

  useEffect(() => {
    scrollToBottom();
  }, [chats]);

  // const handleNewChat = async () => { // Commented out - not used
  //   try {
  //     const token = localStorage.getItem("token");
  //     const response = await axios.post(
  //       `${BASE_URL}/api/auth/start-chat`,
  //       { newThread: true },
  //       { headers: { Authorization: token } }
  //     );
  //     setCurrentThreadId(response.data.threadId);
  //     setChats([]);
  //   } catch (error) {
  //     setError("Failed to create new chat");
  //   }
  // };

  const switchThread = async (threadId) => {
    try {
      const token = localStorage.getItem("token");
      await axios.get(
        `${BASE_URL}/api/auth/thread/${threadId}`,
        { headers: { Authorization: token } }
      );
      setCurrentThreadId(threadId);
    } catch (error) {
      setError("Failed to switch chat");
    }
  };

  const generatePresentation = async (prompt) => {
    setIsGeneratingPPT(true);
    setPptError('');
    
    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(`${BASE_URL}/api/ppt/generate`, {
        prompt: prompt,
        template: 'professional',
        animationStyle: 'fade'
      }, {
        headers: {
          Authorization: token
        }
      });
      
      setPptSlides(response.data.slides);
      return response.data.slides;
    } catch (error) {
      console.error('PPT generation failed:', error);
      setPptError(error.response?.data?.error || 'Failed to generate presentation. Please try again.');
      throw error;
    } finally {
      setIsGeneratingPPT(false);
    }
  };

  const updatePptSlides = (updatedSlides) => {
    setPptSlides(updatedSlides);
  };

  const handlePptDownload = () => {
    // This will be handled by the PPTChatComponent
    console.log('PPT download initiated');
  };


  const sendMessage = async () => {
    if (!message.trim() || isLoading) return;
    setIsLoading(true);

    // Step 1: Add initial user message with empty bot response
    setChats(prev => [...prev, {
      userMessage: message,
      botResponse: "",
      isStreaming: true
    }]);
    
    // Initialize streaming state
    setStreamingText('');
    setIsStreaming(true);

    try {
      const token = localStorage.getItem("token");
      let botResponse = "";

      if (message.toLowerCase().includes("show my events")) {
        const response = await axios.get(
          `${BASE_URL}/api/auth/calendar/events`,
          { headers: { Authorization: token } }
        );
        botResponse = response.data.length > 0
          ? response.data.map(event => `📅 ${event.summary} - ${event.start.dateTime}`).join("\n")
          : "No upcoming events found.";

        // ✅ Update last message with bot response
        setChats(prev => {
          const updated = [...prev];
          updated[updated.length - 1].botResponse = botResponse;
          return updated;
        });

      } else if (message.toLowerCase().startsWith("add event")) {
        const eventRegex = /add event (.+) on (\d{4}-\d{2}-\d{2}) from (\d{2}:\d{2}) to (\d{2}:\d{2})/i;
        const match = message.match(eventRegex);

        if (match) {
          // eslint-disable-next-line no-unused-vars
          const [_, summary, date, startTime, endTime] = match;

          const eventDetails = {
            summary,
            start: { dateTime: `${date}T${startTime}:00Z` },
            end: { dateTime: `${date}T${endTime}:00Z` }
          };

          try {
        const response = await axios.post(
          `${BASE_URL}/api/auth/calendar/event`,
          eventDetails,
          { headers: { Authorization: token } }
        );
            botResponse = `✅ Event '${response.data.summary}' added successfully!, click on link to view: ${response.data.htmlLink}`;
          } catch (err) {
            botResponse = `❌ Failed to add event: ${err.response?.data?.message || err.message}`;
          }
        } else {
          botResponse = `⚠️ Please provide event in format: "add event <title> on YYYY-MM-DD from HH:MM to HH:MM"`;
        }


        setChats(prev => {
          const updated = [...prev];
          updated[updated.length - 1].botResponse = botResponse;
          return updated;
        });

      } else if (message.toLowerCase().includes("delete event")) {
        const eventId = message.split(" ").pop();
        await axios.delete(`${BASE_URL}/api/auth/calendar/event/${eventId}`, {
          headers: { Authorization: token }
        });
        botResponse = "🗑 Event deleted successfully!";

        setChats(prev => {
          const updated = [...prev];
          updated[updated.length - 1].botResponse = botResponse;
          return updated;
        });

      } else if (message.toLowerCase().startsWith("create presentation")) {
        const presentationPrompt = message.replace(/^create presentation\s*/i, '').trim();
        
        if (!presentationPrompt) {
          botResponse = "⚠️ Please provide a topic for your presentation. Example: 'create presentation about sustainable energy'";
        } else {
          try {
            botResponse = "🎨 Generating your presentation...";
            
            // Update chat with loading message
            setChats(prev => {
              const updated = [...prev];
              updated[updated.length - 1].botResponse = botResponse;
              updated[updated.length - 1].isStreaming = false;
              return updated;
            });

            // Generate presentation
            const slides = await generatePresentation(presentationPrompt);
            
            // Update chat with PPT component
            setChats(prev => {
              const updated = [...prev];
              updated[updated.length - 1].botResponse = "✅ Presentation generated successfully! You can edit and download it below.";
              updated[updated.length - 1].pptSlides = slides;
              updated[updated.length - 1].isStreaming = false;
              return updated;
            });
          } catch (error) {
            botResponse = `❌ Failed to generate presentation: ${error.message}`;
            setChats(prev => {
              const updated = [...prev];
              updated[updated.length - 1].botResponse = botResponse;
              updated[updated.length - 1].isStreaming = false;
              return updated;
            });
          }
        }

      } else {
        // ✅ For streaming, don't update chats here. Let socket handlers do it.
          await axios.post(
            `${BASE_URL}/api/auth/stream-message`,
            { message, threadId: currentThreadId },
            { headers: { Authorization: token } }
          );
      }

      setMessage("");
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to process request.");
    } finally {
      setIsLoading(false);
    }
  };



  const handleSearch = async () => {
    if (!message.trim() || isLoading) return;
    setIsLoading(true);

    try {
      const token = localStorage.getItem("token");
      const response = await axios.post(
        `${BASE_URL}/api/auth/search`,
        { query: message },
        { headers: { Authorization: token } }
      );

      const searchResults = response.data.results;
      let botResponse = "Here are the latest web results:\n\n";

      searchResults.forEach((result, index) => {
        botResponse += `${index + 1}. ${result.title}\n`;
        botResponse += `${result.snippet}\n`;
        botResponse += `🔗 ${result.link}\n\n`;
      });

      setChats([...chats, { userMessage: message, botResponse }]);
      setMessage("");
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Search failed");
    } finally {
      setIsLoading(false);
    }
  };


  useEffect(() => {
    let accumulatedText = "";

    // Listen for stream chunks from the server
    socket.on("streamChunk", ({ partial, threadId }) => {
      if (threadId === currentThreadId) {
        accumulatedText += partial;
        setIsStreaming(true);
        
        // Update streaming text smoothly using requestAnimationFrame
        updateStreamingText(accumulatedText);
      }
    });

    // Listen for the final bot response event
    socket.on("botResponse", ({ botResponse, threadId }) => {
      if (threadId === currentThreadId) {
        // Clear any pending animations
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
        if (scrollTimeoutRef.current) {
          clearTimeout(scrollTimeoutRef.current);
        }

        // Final response handling - ensure we have the complete response
        setChats(prev => {
          const updated = [...prev];
          const lastIndex = updated.length - 1;
          if (lastIndex >= 0) {
            updated[lastIndex] = {
              ...updated[lastIndex],
              botResponse: botResponse, // Use complete server response
              isStreaming: false // Mark as complete
            };
          }
          return updated;
        });
        
        // Clear streaming state
        setStreamingText('');
        setIsStreaming(false);
        setIsLoading(false);
        accumulatedText = "";
        
        // Final scroll to bottom
        scrollToBottom();
      }
    });

    return () => {
      socket.off("streamChunk");
      socket.off("botResponse");
      
      // Cleanup animations on unmount
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
      if (streamingTimeoutRef.current) {
        clearTimeout(streamingTimeoutRef.current);
      }
    };
  }, [currentThreadId, updateStreamingText]);

  useEffect(() => {
    if (currentThreadId) {
      socket.emit("joinThread", { threadId: currentThreadId });
    }
  }, [currentThreadId]);


  const MessageBubble = ({ isUser, children }) => (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`max-w-[70%] rounded-lg p-4 transition-all duration-200 ${isUser
            ? 'bg-blue-600 text-white ml-auto hover:bg-blue-700'
            : 'bg-white text-gray-800 shadow-md hover:shadow-lg'
          }`}
      >
        {children}
      </div>
    </div>
  );

  const parseCodeBlocks = (botResponse) => {
    const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
    const blocks = [];
    let lastIndex = 0;
    let match;

    while ((match = codeBlockRegex.exec(botResponse))) {
      if (match.index > lastIndex) {
        const textPart = botResponse.slice(lastIndex, match.index);
        blocks.push(...parseTextFormatting(textPart));
      }

      blocks.push({
        type: 'code',
        language: match[1] || 'plaintext',
        code: match[2].trim()
      });

      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < botResponse.length) {
      const textPart = botResponse.slice(lastIndex);
      blocks.push(...parseTextFormatting(textPart));
    }

    return blocks;
  };

  const parseTextFormatting = (text) => {
    const formattedBlocks = [];
    const lines = text.split('\n');

    lines.forEach((line, lineIndex) => {
      // Handle empty lines as paragraph breaks
      if (line.trim() === '') {
        formattedBlocks.push({ type: 'paragraph-break' });
        return;
      }

      // Handle headers
      if (line.startsWith('###')) {
        formattedBlocks.push({
          type: 'header',
          level: 3,
          content: line.replace(/^###\s*/, '')
        });
        formattedBlocks.push({ type: 'newline' });
        return;
      }

      // Handle numbered lists
      if (/^\d+\.\s/.test(line)) {
        formattedBlocks.push({
          type: 'list-item',
          content: line.replace(/^\d+\.\s/, ''),
          listType: 'numbered'
        });
        formattedBlocks.push({ type: 'newline' });
        return;
      }

      // Handle bullet points
      if (/^[-*+]\s/.test(line)) {
        formattedBlocks.push({
          type: 'list-item',
          content: line.replace(/^[-*+]\s/, ''),
          listType: 'bullet'
        });
        formattedBlocks.push({ type: 'newline' });
        return;
      }

      // Handle inline formatting - improved regex to catch all markdown
      let processedLine = line;
      let inlineRegex = /(\*\*(.*?)\*\*|__(.*?)__|~~(.*?)~~|\*(.*?)\*|`(.*?)`)/g;
      let lastIndex = 0;
      let match;

      while ((match = inlineRegex.exec(processedLine))) {
        if (match.index > lastIndex) {
          formattedBlocks.push({
            type: 'text',
            content: processedLine.slice(lastIndex, match.index)
          });
        }

        if (match[2]) {
          formattedBlocks.push({ type: 'bold', content: match[2] });
        } else if (match[3]) {
          formattedBlocks.push({ type: 'underline', content: match[3] });
        } else if (match[4]) {
          formattedBlocks.push({ type: 'strikethrough', content: match[4] });
        } else if (match[5]) {
          formattedBlocks.push({ type: 'italic', content: match[5] });
        } else if (match[6]) {
          formattedBlocks.push({ type: 'inline-code', content: match[6] });
        }

        lastIndex = match.index + match[0].length;
      }

      if (lastIndex < processedLine.length) {
        formattedBlocks.push({
          type: 'text',
          content: processedLine.slice(lastIndex)
        });
      }

      // Add line break except for the last line
      if (lineIndex < lines.length - 1) {
        formattedBlocks.push({ type: 'newline' });
      }
    });

    return formattedBlocks;
  };


  //*********FOR INLINEEDITOR.JS*********************** */
  const previewProject = (files) => {
    if (!files || files.length === 0) {
      alert("No files to preview");
      return;
    }

    let html = '<div>No HTML content</div>';
    let css = '/* No CSS content */';
    let js = '// No JavaScript content';

    files.forEach(file => {
      switch (file.language.toLowerCase()) {
        case 'html':
          html = file.code || html;
          break;
        case 'css':
          css = file.code || css;
          break;
        case 'javascript':
          js = file.code || js;
          break;
        default:
          break;
      }
    });

    setHtmlContent(html);
    setCssContent(css);
    setJsContent(js);
    setShowAdvancedEditor(true);
  };

  //*******FOR ADVANCED-EDITOR********* */



  useEffect(() => {
    console.log("HTML for editor:", htmlForVisualEdit);
  }, [htmlForVisualEdit]);


  const previewCode = (code, language = 'html') => {
    const newWindow = window.open("", "_blank");
    newWindow.document.write(`
      <html>
        <head>
          <title>Code Preview</title>
          <style>
            body { padding: 20px; font-family: Arial; }
            pre { background: #f4f4f4; padding: 10px; }
          </style>
        </head>
        <body>
          <pre><code>${code}</code></pre>
          ${language === 'html' ? `<div>${code}</div>` : ''}
          ${language === 'javascript' ? `<script>try {${code}} catch(e) {}</script>` : ''}
        </body>
      </html>
    `);
    newWindow.document.close();
  };

  return (
    <div className="flex h-screen bg-gradient-to-br from-gray-50 to-gray-100 text-gray-800 overflow-hidden">
      {/* Sidebar */}
      <div className={`w-64 bg-white border-r border-gray-200 shadow-xl transition-all duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 fixed h-full z-10`}>
        {/* <div className="p-4 border-b border-gray-200">
          <button
            onClick={handleNewChat}
            className="flex items-center justify-center w-full gap-2 px-4 py-3 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
          >
            <FiPlus className="text-lg" /> New Chat
          </button>
        </div> */}
         <div className="p-3 border-b border-gray-100">
           <div className="text-center">
             <h2 className="text-lg font-semibold mb-2 text-gray-800">Weather</h2>
             <div className="relative">
               <input
                 type="text"
                 value={weatherSearch}
                 onChange={(e) => setWeatherSearch(e.target.value)}
                 onKeyDown={(e) => e.key === "Enter" && fetchWeatherByCity(weatherSearch)}
                 placeholder="Search city"
                 className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
               />
               <button
                 onClick={() => fetchWeatherByCity(weatherSearch)}
                 className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-500 hover:text-blue-600 transition-colors"
               >
                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                 </svg>
               </button>
             </div>

             {weatherLoading && <p className="mt-2 text-gray-600 text-xs">Loading...</p>}
             {weatherError && <p className="mt-2 text-red-600 text-xs">{weatherError}</p>}

             {weather && (
               <div className="mt-3 bg-gray-50 rounded-lg p-2">
                 <div className="flex items-center justify-between">
                   <div className="text-left">
                     <h3 className="text-sm font-semibold text-gray-800">{weather.name}</h3>
                     <p className="text-xl font-bold text-blue-600">{Math.round(weather.main.temp)}°C</p>
                     <p className="capitalize text-gray-600 text-xs">{weather.weather[0].description}</p>
                   </div>
                   <img
                     src={`https://openweathermap.org/img/wn/${weather.weather[0].icon}@2x.png`}
                     alt={weather.weather[0].description}
                     className="w-12 h-12"
                   />
                 </div>
               </div>
             )}
           </div>
         </div>
        <div className="p-4">
          <h2 className="text-lg font-semibold text-center text-gray-800 mb-3">Top News</h2>
          <div className="border-t border-gray-200 pt-4 overflow-y-auto max-h-90">
            
            {newsLoading && <p className="text-center text-gray-600 text-sm">Loading news...</p>}
            {newsError && <p className="text-center text-red-600 text-sm">{newsError}</p>}
            {!newsLoading && !newsError && newsArticles.length === 0 && <p className="text-center text-gray-500 text-sm">No news available.</p>}
            <div className="space-y-3">
              {newsArticles.map((article, index) => (
                <div key={index} className="bg-gray-50 rounded-lg p-3 hover:bg-gray-100 transition-colors">
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-800 hover:underline text-sm leading-relaxed block"
                  >
                    {article.title}
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>


        <div className="overflow-y-auto h-[calc(100%-60px)]">
          {threads.map((thread) => (
            <div
              key={thread.threadId}
              className={`p-3 mx-2 my-1 rounded-lg cursor-pointer transition-colors ${currentThreadId === thread.threadId
                  ? 'bg-blue-100 text-blue-800'
                  : 'hover:bg-gray-100'
                }`}
              onClick={() => switchThread(thread.threadId)}
            >
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                <span className="truncate">Chat {thread.lastMessage?.userMessage || "New Chat"}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-col flex-1 md:ml-64">
        {/* Header */}
        <header className="sticky top-0 z-10 bg-white border-b border-gray-200 shadow-sm">
          <div className="flex items-center justify-between p-4">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 rounded-lg md:hidden hover:bg-gray-100 transition-colors"
            >
              <FiMenu size={20} />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <h1 className="text-xl font-semibold text-gray-900">Omni AI Chat</h1>
            </div>
            <div className="flex gap-2">
              <LogoutButton className="p-2 text-gray-600 rounded-lg hover:bg-gray-100 transition-colors" />
            </div>
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-6 bg-gradient-to-br from-gray-50 to-gray-100">
          {error && (
            <div className="error-message bg-red-50 border border-red-200 text-red-600 p-4 rounded-lg mb-4 shadow-sm">
              {error}
            </div>
          )}

          {chats.filter(chat => chat.userMessage && chat.userMessage.trim() !== '').map((chat, idx) => (
            <div key={idx} className="space-y-4">
              <MessageBubble isUser={true}>
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-white text-xs font-medium">U</span>
                  </div>
                  <div>
                    <span className="font-semibold text-white text-sm">You</span>
                    <div className="text-white text-sm">{chat.userMessage}</div>
                  </div>
                </div>
              </MessageBubble>

              <MessageBubble isUser={false}>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                      <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                      </svg>
                    </div>
                    <span className="font-semibold text-gray-900 text-sm">Omni AI</span>
                  </div>
                  <div className="ml-9">
                    {(chat.botResponse || (chat.isStreaming && streamingText)) ? (
                    (() => {
                      // Use streaming text if currently streaming, otherwise use final response
                      const responseText = chat.isStreaming && streamingText ? streamingText : chat.botResponse;
                      const blocks = parseCodeBlocks(responseText);
                      const projectFiles = blocks.filter(b => b.type === 'code');

                      return (
                        <>
                          {blocks.map((block, i) => {
                            if (block.type === 'text') {
                              // Process inline formatting within text blocks
                              const processInlineText = (text) => {
                                // First, clean up any remaining markdown syntax as fallback
                                let cleanText = text;
                                
                                const parts = [];
                                const regex = /(\*\*(.*?)\*\*|__(.*?)__|~~(.*?)~~|\*(.*?)\*|`(.*?)`)/g;
                                let lastIndex = 0;
                                let match;

                                while ((match = regex.exec(cleanText))) {
                                  if (match.index > lastIndex) {
                                    parts.push(cleanText.slice(lastIndex, match.index));
                                  }

                                  if (match[2]) {
                                    parts.push(<strong key={`bold-${i}-${match.index}`} className="font-bold">{match[2]}</strong>);
                                  } else if (match[3]) {
                                    parts.push(<u key={`underline-${i}-${match.index}`}>{match[3]}</u>);
                                  } else if (match[4]) {
                                    parts.push(<s key={`strike-${i}-${match.index}`}>{match[4]}</s>);
                                  } else if (match[5]) {
                                    parts.push(<em key={`italic-${i}-${match.index}`} className="italic">{match[5]}</em>);
                                  } else if (match[6]) {
                                    parts.push(<code key={`code-${i}-${match.index}`} className="bg-gray-100 px-1 py-0.5 rounded text-sm font-mono">{match[6]}</code>);
                                  }

                                  lastIndex = match.index + match[0].length;
                                }

                                if (lastIndex < cleanText.length) {
                                  parts.push(cleanText.slice(lastIndex));
                                }

                                // If no parts were created, return cleaned text (fallback for any remaining markdown)
                                if (parts.length === 0) {
                                  return cleanText.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1');
                                }

                                return parts.length > 0 ? parts : cleanText;
                              };

                              return <span key={i}>{processInlineText(block.content)}</span>;
                            }
                            else if (block.type === 'newline') {
                              return <br key={i} />;
                            }
                            else if (block.type === 'paragraph-break') {
                              return <div key={i} className="h-2"></div>;
                            }
                            else if (block.type === 'header') {
                              return (
                                <div key={i} className="font-bold text-lg mt-4 mb-2">
                                  {block.content}
                                </div>
                              );
                            }
                            else if (block.type === 'list-item') {
                              // Process inline formatting within list items
                              const processInlineText = (text) => {
                                // First, clean up any remaining markdown syntax as fallback
                                let cleanText = text;
                                
                                const parts = [];
                                const regex = /(\*\*(.*?)\*\*|__(.*?)__|~~(.*?)~~|\*(.*?)\*|`(.*?)`)/g;
                                let lastIndex = 0;
                                let match;

                                while ((match = regex.exec(cleanText))) {
                                  if (match.index > lastIndex) {
                                    parts.push(cleanText.slice(lastIndex, match.index));
                                  }

                                  if (match[2]) {
                                    parts.push(<strong key={`bold-${i}-${match.index}`} className="font-bold">{match[2]}</strong>);
                                  } else if (match[3]) {
                                    parts.push(<u key={`underline-${i}-${match.index}`}>{match[3]}</u>);
                                  } else if (match[4]) {
                                    parts.push(<s key={`strike-${i}-${match.index}`}>{match[4]}</s>);
                                  } else if (match[5]) {
                                    parts.push(<em key={`italic-${i}-${match.index}`} className="italic">{match[5]}</em>);
                                  } else if (match[6]) {
                                    parts.push(<code key={`code-${i}-${match.index}`} className="bg-gray-100 px-1 py-0.5 rounded text-sm font-mono">{match[6]}</code>);
                                  }

                                  lastIndex = match.index + match[0].length;
                                }

                                if (lastIndex < cleanText.length) {
                                  parts.push(cleanText.slice(lastIndex));
                                }

                                // If no parts were created, return cleaned text (fallback for any remaining markdown)
                                if (parts.length === 0) {
                                  return cleanText.replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1');
                                }

                                return parts.length > 0 ? parts : cleanText;
                              };

                              return (
                                <div key={i} className="ml-4 mb-1">
                                  {block.listType === 'numbered' ? (
                                    <span className="text-gray-600">• </span>
                                  ) : (
                                    <span className="text-gray-600">• </span>
                                  )}
                                  {processInlineText(block.content)}
                                </div>
                              );
                            }
                            else if (block.type === 'bold') {
                              return <strong key={i} className="font-bold">{block.content}</strong>;
                            }
                            else if (block.type === 'italic') {
                              return <em key={i} className="italic">{block.content}</em>;
                            }
                            else if (block.type === 'inline-code') {
                              return (
                                <code key={i} className="bg-gray-100 px-1 py-0.5 rounded text-sm font-mono">
                                  {block.content}
                                </code>
                              );
                            }

                            else if (block.type === 'code' && block.code.trim() !== '') {
                              return (
                                <div key={i} className="code-block border border-gray-200 rounded-xl mb-4 shadow-sm overflow-hidden">
                                  <div className="code-header flex justify-between items-center bg-gray-50 border-b border-gray-200 px-4 py-3">
                                    <span className="language-tag font-semibold text-sm text-gray-700 uppercase">
                                      {block.language}
                                    </span>
                                    <div className="flex gap-2">
                                      <button
                                        className="copy-btn bg-blue-500 text-white px-6 py-3 rounded-lg text-sm hover:bg-blue-600 transition-all font-medium"
                                        onClick={() => navigator.clipboard.writeText(block.code)}
                                      >
                                        Copy
                                      </button>
                                      <button
                                        className="preview-btn bg-green-500 text-white px-6 py-3 rounded-lg text-sm hover:bg-green-600 transition-all font-medium"
                                        onClick={() => previewCode(block.code, block.language)}
                                      >
                                        Preview
                                      </button>
                                    </div>
                                  </div>
                                  <pre className="p-4 text-sm bg-white text-gray-800 overflow-x-auto"><code>{block.code}</code></pre>
                                </div>
                              );
                            }
                            else if (block.type === 'search') {
                              return (
                                <div key={i} className="bg-white border border-gray-300 p-4 rounded-lg shadow text-sm">
                                  <h3 className="text-base font-semibold text-gray-800 mb-2">Search Results for "{block.query}"</h3>
                                  <ul className="space-y-2">
                                    {block.results.map((result, j) => (
                                      <li key={j}>
                                        <a href={result.link} target="result.link" rel="noopener noreferrer" className="text-blue-600 font-medium hover:underline">
                                          {result.title}
                                        </a>
                                        <p className="text-gray-600 text-xs">{result.snippet}</p>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              );
                            }
                            else if (block.type === 'calendar') {
                              return (
                                <div key={i} className="bg-purple-50 border border-purple-300 p-4 rounded-lg shadow text-sm">
                                  <h3 className="text-base font-semibold text-purple-800 mb-2">📅 Upcoming Events</h3>
                                  <ul className="space-y-3">
                                    {block.events.map((event, j) => (
                                      <li key={j} className="bg-white p-3 rounded-lg border border-purple-200">
                                        <div className="font-medium text-purple-700">{event.summary}</div>
                                        <div className="text-xs text-gray-600">
                                          🕒 {new Date(event.start).toLocaleString()} – {new Date(event.end).toLocaleString()}
                                        </div>
                                        {event.location && (
                                          <div className="text-xs text-gray-600">📍 {event.location}</div>
                                        )}
                                        {event.description && (
                                          <div className="text-xs text-gray-500 italic mt-1">{event.description}</div>
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              );
                            }


                            return null; // 👈 prevent rendering empty or unknown types
                          })}
                          {projectFiles.length > 1 && (
                            <div className="flex justify-center gap-2 mt-4">
                              <StackblitzLauncher
                                html={projectFiles.find(f => f.language === "html")?.code || "<div>...</div>"}
                                css={projectFiles.find(f => f.language === "css")?.code || ""}
                                js={projectFiles.find(f => f.language === "javascript")?.code || ""} 
                              />
                              <button
                                className="preview-btn bg-green-500 text-white px-6 py-3 rounded-lg text-sm hover:bg-green-600 transition-all font-medium"
                                onClick={() => previewProject(projectFiles)}
                              >
                                Preview Full Project
                              </button>
                            </div>
                          )}

                        </>
                      );
                    })()
                  ) : (
                    <div className="text-gray-500 italic">
                      {(isLoading || isStreaming) && idx === chats.length - 1 ? (
                        <div className="flex items-center gap-2">
                          <div className="flex space-x-1">
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
                            <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                          </div>
                          <span>Assistant is typing...</span>
                        </div>
                      ) : (
                        "No response available"
                      )}
                    </div>
                  )}
                  
                  {/* PPT Component */}
                  {chat.pptSlides && chat.pptSlides.length > 0 && (
                    <div className="mt-4">
                      <PPTChatComponent 
                        slides={chat.pptSlides}
                        onUpdate={(updatedSlides) => {
                          setChats(prev => prev.map((c, index) => 
                            index === idx ? { ...c, pptSlides: updatedSlides } : c
                          ));
                        }}
                        onDownload={handlePptDownload}
                        isEditing={false}
                      />
                    </div>
                  )}
                  </div>
                </div>
              </MessageBubble>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="sticky bottom-0 p-6 bg-white border-t border-gray-200 shadow-xl">
          <div className="flex gap-4 items-center">
            <div className="flex-1 relative">
              <input
                ref={inputRef}
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ask me anything... (Try: 'create presentation about AI', 'create a website about cats', 'add event Meeting on 2024-01-15 from 09:00 to 10:00')"
                className="w-full px-6 py-4 rounded-xl border border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all duration-200 pr-20 text-sm bg-gray-50 focus:bg-white"
                onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex gap-2">
                <button
                  onClick={handleSearch}
                  disabled={isLoading}
                  className="p-2 rounded-lg hover:bg-gray-100 transition-colors text-gray-500 hover:text-blue-600"
                  title="Web Search"
                >
                  <FiSearch size={20} />
                </button>
              </div>
            </div>

            <button
              onClick={sendMessage}
              disabled={isLoading}
              className={`px-8 py-4 rounded-xl flex items-center gap-3 transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] ${
                isLoading
                  ? 'bg-blue-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-lg hover:shadow-blue-500/25'
              }`}
            >
              {isLoading ? (
                <ImSpinner8 className="animate-spin text-white text-xl" />
              ) : (
                <>
                  <FiSend size={20} className="text-white" />
                  <span className="text-white font-medium">Generate</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {showAdvancedEditor && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-full max-w-6xl h-[90vh] flex flex-col">
            <div className="flex justify-between items-center p-4 border-b">
              <h2 className="text-xl font-semibold">Advanced Editor</h2>
              <button
                onClick={() => setShowAdvancedEditor(false)}
                className="text-red-600 hover:text-red-800 px-4 py-2 rounded"
              >
                Close
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <AdvancedEditor
                html={htmlContent}
                css={cssContent}
                js={jsContent}
                onUpdate={({ html, css, js }) => {
                  setHtmlContent(html);
                  setCssContent(css);
                  setJsContent(js);
                }}
              />
            </div>
          </div>
        </div>
      )}

    </div>

  );
};

export default Chat;