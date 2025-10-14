import React, { useState, useEffect } from 'react';
import axios from 'axios';
import BASE_URL from '../config/api';
import PPTX from 'pptxgenjs';
import TemplateConfig from '../pages/template.js';

const PPTChatComponent = ({ slides, onUpdate, onDownload, isEditing = false }) => {
  const [customizations, setCustomizations] = useState({});
  const [isGeneratingPPT, setIsGeneratingPPT] = useState(false);
  const [editingMode, setEditingMode] = useState(isEditing);

  // Initialize customizations when slides change
  useEffect(() => {
    if (slides && slides.length > 0) {
      const initialCustomizations = {};
      slides.forEach((slide, i) => {
        const keyword = slide?.title || "random";
        initialCustomizations[i] = { keyword };
        handleImageChange(i, keyword);
      });
      setCustomizations(initialCustomizations);
    }
  }, [slides]);

  const handleImageChange = async (slideIndex, keyword) => {
    try {
      const encodedKey = encodeURIComponent(keyword);
      const response = await axios.get(`${BASE_URL}/api/ppt/unsplash?keyword=${encodedKey}`);

      // Fetch actual image as Blob
      const imgResponse = await axios.get(response.data.url, { responseType: 'blob' });

      const reader = new FileReader();
      reader.onloadend = () => {
        const base64data = reader.result;
        setCustomizations(prev => ({
          ...prev,
          [slideIndex]: { 
            ...prev[slideIndex],
            image: base64data
          }
        }));
      };
      reader.readAsDataURL(imgResponse.data);
    } catch (err) {
      console.error('Image load failed:', err);
    }
  };

  const saveEdits = (index, field, value) => {
    const updatedSlides = [...slides];
    updatedSlides[index][field] = value;
    if (onUpdate) {
      onUpdate(updatedSlides);
    }
  };

  const applyTemplateStyles = (pptx, template = 'professional') => {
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

    return {
      layouts,
      fonts,
      colors,
      transitions
    };
  };

  const generateAndDownloadPPT = async () => {
    if (!slides || slides.length === 0) return;
    
    setIsGeneratingPPT(true);
    try {
      const pptx = new PPTX();
      const { layouts } = applyTemplateStyles(pptx, 'professional');

      slides.forEach((slide, index) => {
        const currentSlide = pptx.addSlide('MASTER_SLIDE');
        const layout = layouts[index % layouts.length] || {};

        if (!slide || typeof slide?.title !== 'string') {
          console.error(`Invalid slide at index ${index}:`, slide);
          return;
        }

        // Add title
        currentSlide.addText(slide.title || "Untitled Slide", {
          x: layout.title?.x ?? 0.5,
          y: layout.title?.y ?? 0.2,
          w: layout.title?.w ?? 9,
          fontSize: 24,
          color: layout.title?.color ?? TemplateConfig.professional.colors.text
        });

        // Add image if available
        const img = customizations[index]?.image;
        if (img) {
          currentSlide.addImage({
            path: img,
            x: layout.image?.x ?? 0.5,
            y: layout.image?.y ?? 0.8,
            w: layout.image?.w ?? 4.5,
            h: layout.image?.h ?? 4.0
          });
        }

        // Add content
        currentSlide.addText(customizations[index]?.content || slide.content, {
          x: layout.content?.x ?? 5.5,
          y: layout.content?.y ?? 0.8,
          w: layout.content?.w ?? 4.0,
          h: layout.content?.h ?? 4.0,
          fontSize: 18,
          color: TemplateConfig.professional.colors.text,
          align: layout.content?.align || 'left',
          valign: layout.content?.valign || 'top'
        });
      });

      await pptx.writeFile('chat-presentation.pptx');
      
      if (onDownload) {
        onDownload();
      }
    } catch (error) {
      console.error('PPT generation failed:', error);
      alert('Failed to generate presentation. Please try again.');
    } finally {
      setIsGeneratingPPT(false);
    }
  };

  if (!slides || slides.length === 0) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
        <p className="text-gray-500 text-sm">No presentation data available.</p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <h3 className="text-white font-medium text-sm">AI Generated Presentation</h3>
            <span className="bg-white/20 text-white text-xs px-2 py-1 rounded-full">
              {slides.length} slides
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setEditingMode(!editingMode)}
              className="text-white hover:text-blue-100 transition-colors p-1"
              title={editingMode ? "View Mode" : "Edit Mode"}
            >
              {editingMode ? (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              )}
            </button>
            <button
              onClick={generateAndDownloadPPT}
              disabled={isGeneratingPPT}
              className="bg-white/20 hover:bg-white/30 text-white px-3 py-1 rounded-md text-xs font-medium transition-colors disabled:opacity-50"
            >
              {isGeneratingPPT ? (
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Generating...</span>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>Download</span>
                </div>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Slides Content */}
      <div className="p-4 max-h-96 overflow-y-auto">
        {editingMode ? (
          // Editing Mode
          <div className="space-y-4">
            {slides.map((slide, i) => (
              <div key={i} className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-medium">
                    {i + 1}
                  </div>
                  <span className="text-sm font-medium text-gray-700">Slide {i + 1}</span>
                </div>
                
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Title</label>
                    <input
                      value={slide.title}
                      onChange={(e) => saveEdits(i, 'title', e.target.value)}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Enter slide title"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Content</label>
                    <textarea
                      value={slide.content}
                      onChange={(e) => saveEdits(i, 'content', e.target.value)}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                      rows="3"
                      placeholder="Enter slide content"
                    />
                  </div>

                  {(customizations[i]?.image || slide.image) && (
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Image</label>
                      <img 
                        src={customizations[i]?.image || slide.image} 
                        alt="Slide Preview"
                        className="rounded-md max-w-full h-auto border border-gray-200 max-h-32"
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          // View Mode
          <div className="space-y-3">
            {slides.map((slide, i) => (
              <div key={i} className="border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition-colors">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0 mt-1">
                    {i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-gray-900 text-sm mb-1">{slide.title}</h4>
                    <p className="text-gray-600 text-xs leading-relaxed line-clamp-3">{slide.content}</p>
                    {customizations[i]?.image && (
                      <img 
                        src={customizations[i].image} 
                        alt="Slide Preview"
                        className="mt-2 rounded-md max-w-full h-auto border border-gray-200 max-h-20"
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PPTChatComponent;
