import React, { useState,useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import PPTX from 'pptxgenjs';
import TemplateConfig from './template.js';
import BASE_URL from '../config/api.js';


export default function PPTGenerator() {
  const [prompt, setPrompt] = useState('');
  const [template, setTemplate] = useState('professional');
  const [animation, setAnimation] = useState('fade');
  const [slides, setSlides] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [customizations, setCustomizations] = useState({});
  const [errors, setErrors] = useState({});
  // const [image,setImage] = useState({});

  const navigate = useNavigate();

  // const applyTemplateStyles = (pptx) => {
  //   const { colors, layouts } = TemplateConfig[template];
  //   pptx.defineSlideMaster({
  //     title: 'MASTER_SLIDE',
  //     background: { color: colors.background },
  //     objects: [
  //       { rect: { x: 0, y: 0, w: '100%', h: 0.5, fill: colors.header } },
  //     ],
  //     slideNumber: { x: 0.3, y: '90%' }
  //   });
  //   return layouts;
  // };
  const applyTemplateStyles = (pptx, template) => {
    const config = TemplateConfig[template];
    if (!config) throw new Error(`Template '${template}' not found`);

    const { colors, fonts, layouts, transitions } = config;

    pptx.defineSlideMaster({
      title: 'MASTER_SLIDE',
      background: { color: colors.background },
      objects: [
        {
          rect: {
            x: 0,
            y: 0,
            w: '100%',
            h: 0.5,
            fill: colors.header
          }
        }
      ],
      slideNumber: { x: 0.3, y: '90%', color: colors.text, fontSize: 10 }
    });

    // You might apply transitions and fonts later during slide creation
    return {
      layouts,
      fonts,
      colors,
      transitions
    };
  };


  // const fetchImage = async (slideIndex, slides) => {
  //   try {
  //     const newImage = await axios.get(`${BASE_URL}/api/ppt/unsplash?keyword=${slides.content}`);
  //     setImage(prev => ({
  //       ...prev,
  //       [slideIndex]: { ...prev[slideIndex], image: newImage.data.url }
  //     }));
  //     console.log(image);
  //   } catch (err) {
  //     console.error('Image load failed:', err);
  //   }

  // }
const generatePPT = async () => {
  // fetchImage();
  const pptx = new PPTX();
  const { layouts } = applyTemplateStyles(pptx,template);

  slides.forEach((slide, index) => {
    const currentSlide = pptx.addSlide('MASTER_SLIDE');
    const layout = layouts[index % layouts.length] || { };


    if (!slide || typeof slide?.title !== 'string') {
    console.error(`Invalid slide at index ${index}:`, slide);
    return; // Skip this slide
  }

    // Add title
    currentSlide.addText(slide.title || "Untitled Slide", {
      x: layout.title?.x ?? 0.5,
      y: layout.title?.y ?? 0.2,
      w: layout.title?.w ?? 9,
      fontSize: 24,
      color: layout.title?.color ?? TemplateConfig[template].colors.text
    });

    // Add image if available (use 'path' for the URL)
    const img = customizations[index]?.image;
    if (img) {
      currentSlide.addImage({
        path: img,           // use 'path' for remote URL&#8203;:contentReference[oaicite:8]{index=8}
        x: layout.image.x,
        y: layout.image.y,
        w: layout.image.w,
        h: layout.image.h
      });
    }

    // Add content
    currentSlide.addText(customizations[index]?.content || slide.content, {
      x: layout.content.x,
      y: layout.content.y,
      w: layout.content.w,
      h: layout.content.h,
      fontSize: 18,
      color: TemplateConfig[template].colors.text,
      align: layout.content.align || 'left',
      valign: layout.content.valign || 'top'
    });
  });

  // Wait for PPTX to finish writing (with images embedded)
  await pptx.writeFile('custom-presentation.pptx');
};



  const validateForm = () => {
    const newErrors = {};
    
    if (!prompt.trim()) {
      newErrors.prompt = 'Please enter a presentation topic';
    } else if (prompt.trim().length < 10) {
      newErrors.prompt = 'Please provide more details about your presentation topic (at least 10 characters)';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const generateWithAI = async () => {
    if (!validateForm()) {
      return;
    }
    
    setIsLoading(true);
    setErrors({});
    try {
      const response = await axios.post(`${BASE_URL}/api/ppt/generate`, {
        prompt,
        template,
        animationStyle: animation
      }, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });
      setSlides(response.data.slides);
    } catch (error) {
      console.error('Generation failed:', error);
      setErrors({ general: error.response?.data?.message || 'Failed to generate presentation. Please try again.' });
    } finally {
      setIsLoading(false);
    }
  };

  const saveEdits = (index, field, value) => {
    const updatedSlides = [...slides];
    updatedSlides[index][field] = value;
    setSlides(updatedSlides);
  };




const handleImageChange = async (slideIndex, keyword) => {
  try {
    const encodedKey = encodeURIComponent(keyword); 
    const response = await axios.get(`${BASE_URL}/api/ppt/unsplash?keyword=${encodedKey}`);

    // Fetch actual image as Blob
    const imgResponse = await axios.get(response.data.url, { responseType: 'blob' });

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64data = reader.result;  // base64 encoded image
      setCustomizations(prev => ({
        ...prev,
        [slideIndex]: { 
          ...prev[slideIndex],
          image: base64data  // now image is base64
        }
      }));
    };
    reader.readAsDataURL(imgResponse.data);
  } catch (err) {
    console.error('Image load failed:', err);
  }
};

useEffect(() => {
  slides.forEach((slide, i) => {
    const keyword = slide?.title || "random";
    setCustomizations(prev => ({
      ...prev,
      [i]: { ...prev[i], keyword }
    }));
    handleImageChange(i, keyword);
  });
}, [slides]);



  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-500 to-blue-600 px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => navigate(-1)} 
                className="text-white hover:text-blue-100 transition-colors p-2 hover:bg-white/10 rounded-lg"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <div>
                <h1 className="text-xl font-bold text-white">AI Presentation Generator</h1>
                <p className="text-blue-100 text-sm">Create stunning presentations with AI</p>
              </div>
            </div>
          </div>
        </div>

        <div className="p-8">
          {!isEditing ? (
            <div className="space-y-6">
              {/* Error Message */}
              {errors.general && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-600 text-sm">{errors.general}</p>
                </div>
              )}
              
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-2">Presentation Topic</label>
                <textarea
                  value={prompt}
                  onChange={(e) => {
                    setPrompt(e.target.value);
                    if (errors.prompt) {
                      setErrors({ ...errors, prompt: null });
                    }
                  }}
                  placeholder="Describe your presentation topic... e.g., 'Create a presentation about sustainable energy solutions for businesses'"
                  className={`w-full h-32 p-4 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none ${
                    errors.prompt ? 'border-red-300 bg-red-50' : 'border-gray-300'
                  }`}
                />
                {errors.prompt && <p className="text-red-500 text-sm mt-1">{errors.prompt}</p>}
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-2">Template Style</label>
                  <select 
                    value={template} 
                    onChange={(e) => setTemplate(e.target.value)} 
                    className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  >
                    <option value="professional">Professional</option>
                    <option value="creative">Creative</option>
                    <option value="minimal">Minimal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-2">Animation Style</label>
                  <select 
                    value={animation} 
                    onChange={(e) => setAnimation(e.target.value)} 
                    className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  >
                    <option value="fade">Fade</option>
                    <option value="zoom">Zoom</option>
                    <option value="fly-in">Fly In</option>
                  </select>
                </div>
              </div>
              
              <button 
                onClick={generateWithAI} 
                disabled={isLoading}
                className={`w-full py-4 px-6 rounded-lg text-white font-medium transition-all transform hover:scale-[1.02] active:scale-[0.98] ${
                  isLoading 
                    ? 'bg-blue-400 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-lg hover:shadow-blue-500/25'
                }`}
              >
                {isLoading ? (
                  <div className="flex items-center justify-center gap-3">
                    <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>Generating Presentation...</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    <span>Generate with AI</span>
                  </div>
                )}
              </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-lg font-bold text-gray-900 mb-2">Edit Your Presentation</h2>
              <p className="text-gray-600 text-sm">Customize your slides and download when ready</p>
            </div>
            
            <div className="grid gap-6">
              {slides.map((slide, i) => (
                <div key={i} className="bg-gray-50 border border-gray-200 rounded-xl p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm font-medium">
                      {i + 1}
                    </div>
                    <h3 className="font-medium text-gray-900 text-sm">Slide {i + 1}</h3>
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-2">Slide Title</label>
                      <input
                        value={slide.title}
                        onChange={(e) => saveEdits(i, 'title', e.target.value)}
                        className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                        placeholder="Enter slide title"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-2">Slide Content</label>
                      <textarea
                        value={slide.content}
                        onChange={(e) => saveEdits(i, 'content', e.target.value)}
                        className="w-full h-24 border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
                        placeholder="Enter slide content"
                      />
                    </div>

                    {(customizations[i]?.image || slide.image) && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Slide Image</label>
                        <img 
                          src={customizations[i]?.image || slide.image} 
                          alt="Slide Preview"
                          className="rounded-lg max-w-full h-auto border border-gray-200"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
            
            <div className="flex justify-between pt-4 border-t border-gray-200">
              <button 
                onClick={() => setIsEditing(false)} 
                className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-all font-medium"
              >
                Back to Generator
              </button>
              <button 
                onClick={generatePPT} 
                className="px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg hover:from-green-600 hover:to-green-700 transition-all font-medium shadow-lg hover:shadow-green-500/25"
              >
                Save and Download
              </button>
            </div>
          </div>
        )}

        {slides.length > 0 && !isEditing && (
          <div className="mt-8 pt-6 border-t border-gray-200">
            <button 
              onClick={() => setIsEditing(true)} 
              className="w-full py-3 px-6 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-lg hover:from-blue-600 hover:to-blue-700 transition-all font-medium shadow-lg hover:shadow-blue-500/25"
            >
              Edit Presentation
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
