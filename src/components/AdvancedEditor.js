import { useEffect, useRef, useState, } from 'react';
import { SketchPicker } from 'react-color';
import { FaExpand, FaCompress, FaSave } from 'react-icons/fa';
import axios from 'axios';
import BASE_URL from '../config/api';

const AdvancedEditor = ({ html, css, js, onUpdate }) => {
  const iframeRef = useRef();
  const [selectedElement, setSelectedElement] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [cssProperties, setCssProperties] = useState({
    color: '',
    backgroundColor: '',
    fontSize: '',
    width: '',
    height: '',
    padding: '',
    margin: '',
    border: ''
  });

  const generateFullHtml = () => `
    <!DOCTYPE html>
    <html>
      <head>
        <style id="editor-styles">
          ${css}
          .selected-element { outline: 2px dashed #3B82F6 !important; }
        </style>
      </head>
      <body>
        ${html}
        <script id="editor-scripts">
          try {
            ${js}
          } catch(e) {
            console.error('Editor script error:', e);
          }
        </script>
      </body>
    </html>
  `;

  const extractStyles = (element) => {
    if (!element) return;
    const computed = getComputedStyle(element);
    return {
      color: computed.color,
      backgroundColor: computed.backgroundColor,
      fontSize: computed.fontSize,
      width: computed.width,
      height: computed.height,
      padding: computed.padding,
      margin: computed.margin,
      border: computed.border
    };
  };

  useEffect(() => {
    const iframe = iframeRef.current;
    setSelectedElement(null);
    if (!iframe) return;

    const handleLoad = () => {
      const doc = iframe.contentDocument;
      if (!doc) return;

      const handleClick = (e) => {
        doc.querySelectorAll('.selected-element').forEach(el => {
          el.classList.remove('selected-element');
        });
        
        e.target.classList.add('selected-element');
        setSelectedElement(e.target);
        setCssProperties(extractStyles(e.target));
      };

      doc.addEventListener('click', handleClick);

      return () => {
        doc.removeEventListener('click', handleClick);
      };
    };

    const blob = new Blob([generateFullHtml()], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    iframe.src = url;
    iframe.addEventListener('load', handleLoad);

    return () => {
      iframe.removeEventListener('load', handleLoad);
      URL.revokeObjectURL(url);
    };
  }, [html, css, js]);

  const handleStyleChange = (property, value) => {
    if (!selectedElement) return;
    
    const doc = iframeRef.current?.contentDocument;
    if (!doc) return;

    selectedElement.style[property] = value;
    setCssProperties(prev => ({
      ...prev,
      [property]: value
    }));
    
    // Mark as having unsaved changes
    setHasUnsavedChanges(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    const doc = iframeRef.current?.contentDocument;
    if (!doc) {
      alert('Preview not ready. Please wait for the preview to load.');
      setIsSaving(false);
      return;
    }

    try {
      // Extract updated content from iframe
      const stylesEl = doc.querySelector('#editor-styles');
      const scriptsEl = doc.querySelector('#editor-scripts');
      
      if (!stylesEl || !scriptsEl) {
        throw new Error('Editor content not found');
      }

      // Get the current styles from the iframe
      let styles = stylesEl.innerHTML;
      
      // Extract all inline styles from elements and convert to CSS rules
      const elementsWithStyles = doc.querySelectorAll('[style]');
      let inlineStylesCSS = '';
      
      elementsWithStyles.forEach((element, index) => {
        const inlineStyle = element.getAttribute('style');
        if (inlineStyle && inlineStyle.trim()) {
          // Generate a unique class name for this element
          const className = `inline-style-${index}`;
          element.classList.add(className);
          
          // Create CSS rule for this inline style
          inlineStylesCSS += `.${className} { ${inlineStyle} }\n`;
          
          // Remove inline style to clean up HTML
          element.removeAttribute('style');
        }
      });
      
      // Combine original CSS with inline styles
      const combinedCSS = styles + (inlineStylesCSS ? '\n/* Inline styles converted to CSS */\n' + inlineStylesCSS : '');
      
      const scripts = scriptsEl.innerHTML.replace(/^try\s*{([\s\S]*?)}\s*catch.*$/m, '$1');
      const updatedHtml = doc.body.innerHTML.replace(/<script id="editor-scripts">[\s\S]*?<\/script>/, '');

      // Validate that we have content to save
      if (!updatedHtml.trim() && !combinedCSS.trim() && !scripts.trim()) {
        alert('No content to save. Please add some HTML, CSS, or JavaScript.');
        setIsSaving(false);
        return;
      }

      // Update parent component with the cleaned up content
      if (onUpdate) {
        onUpdate({
          html: updatedHtml,
          css: combinedCSS,
          js: scripts
        });
      }

      // Get authentication token
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('Authentication required. Please log in again.');
      }

      // Save to backend with authentication
      const response = await axios.post(`${BASE_URL}/api/project/save`, {
        html: updatedHtml,
        css: combinedCSS,
        js: scripts,
        name: projectName || 'Untitled Project',
      }, {
        headers: {
          'Authorization': token,
          'Content-Type': 'application/json'
        }
      });

      if (response.status === 201) {
        const savedProjectName = projectName || 'Untitled Project';
        alert(`✅ Project "${savedProjectName}" saved successfully!`);
        setHasUnsavedChanges(false); // Clear unsaved changes flag
      } else {
        throw new Error('Unexpected response from server');
      }

    } catch (err) {
      console.error('Save failed:', err);
      
      let errorMessage = 'Error saving project';
      
      if (err.response) {
        // Server responded with error status
        if (err.response.status === 401) {
          errorMessage = 'Authentication failed. Please log in again.';
        } else if (err.response.status === 400) {
          errorMessage = err.response.data.error || 'Invalid data. Please check your content.';
        } else {
          errorMessage = `Server error: ${err.response.status}`;
        }
      } else if (err.request) {
        // Network error
        errorMessage = 'Network error. Please check your connection.';
      } else if (err.message) {
        // Other error
        errorMessage = err.message;
      }
      
      alert(`❌ ${errorMessage}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={`flex flex-col ${isExpanded ? 'fixed inset-0 z-50 bg-white p-4' : 'h-[600px]'}`}>
      <div className="flex justify-between items-center bg-gray-100 p-2 border-b border-gray-300">
        <h3 className="font-bold">Preview</h3>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="projectName" className="text-sm font-medium text-gray-700">Project Name:</label>
            <input
              id="projectName"
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Enter project name..."
              className="px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="flex gap-2">
            <button 
              onClick={handleSave}
              disabled={isSaving}
              className={`p-2 px-3 rounded-md text-sm font-medium transition-colors ${
                isSaving 
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed' 
                  : hasUnsavedChanges
                    ? 'bg-orange-100 text-orange-700 hover:bg-orange-200 hover:text-orange-800'
                    : 'bg-green-100 text-green-700 hover:bg-green-200 hover:text-green-800'
              }`}
              title={isSaving ? "Saving..." : hasUnsavedChanges ? "Save Project (unsaved changes)" : "Save Project"}
            >
              {isSaving ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                  <span>Saving...</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <FaSave />
                  <span>{hasUnsavedChanges ? 'Save*' : 'Save'}</span>
                </div>
              )}
            </button>
            <button 
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1 text-gray-600 hover:text-blue-600"
            >
              {isExpanded ? <FaCompress /> : <FaExpand />}
            </button>
          </div>
        </div>
      </div>
      
      <div className="flex flex-1 overflow-hidden">
        <div className={`flex-1 ${isExpanded ? 'h-[calc(100vh-50px)]' : 'h-full'}`}>
          <iframe
            ref={iframeRef}
            className="w-full h-full border-0"
            title="Advanced Editor"
          />
        </div>
        
        <div className="w-80 border-l border-gray-300 bg-white overflow-y-auto">
          <div className="p-4">
            <h3 className="font-bold mb-4">Element Properties</h3>
            
            {selectedElement ? (
              <div>
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-1">Tag: {selectedElement.tagName}</label>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Text Color</label>
                    <SketchPicker
                      color={cssProperties.color}
                      onChangeComplete={(color) => handleStyleChange('color', color.hex)}
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-1">Background</label>
                    <SketchPicker
                      color={cssProperties.backgroundColor}
                      onChangeComplete={(color) => handleStyleChange('backgroundColor', color.hex)}
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-1">Font Size</label>
                    <input
                      type="text"
                      value={cssProperties.fontSize}
                      onChange={(e) => handleStyleChange('fontSize', e.target.value)}
                      className="w-full p-2 border rounded"
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-sm font-medium mb-1">Width</label>
                      <input
                        type="text"
                        value={cssProperties.width}
                        onChange={(e) => handleStyleChange('width', e.target.value)}
                        className="w-full p-2 border rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Height</label>
                      <input
                        type="text"
                        value={cssProperties.height}
                        onChange={(e) => handleStyleChange('height', e.target.value)}
                        className="w-full p-2 border rounded"
                      />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-sm font-medium mb-1">Padding</label>
                      <input
                        type="text"
                        value={cssProperties.padding}
                        onChange={(e) => handleStyleChange('padding', e.target.value)}
                        className="w-full p-2 border rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Margin</label>
                      <input
                        type="text"
                        value={cssProperties.margin}
                        onChange={(e) => handleStyleChange('margin', e.target.value)}
                        className="w-full p-2 border rounded"
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-1">Border</label>
                    <input
                      type="text"
                      value={cssProperties.border}
                      onChange={(e) => handleStyleChange('border', e.target.value)}
                      className="w-full p-2 border rounded"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-gray-500">Click on an element to edit its properties</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdvancedEditor;