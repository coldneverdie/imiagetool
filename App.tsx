import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Upload, X, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Download, Wand2, Trash2, LayoutGrid, Rows, Columns, Settings2, Image as ImageIcon } from 'lucide-react';
import { UploadedImage, StitchSettings } from './types';
import { loadImageDimensions, generateStitchedImage } from './utils/canvasUtils';
import { generateImageCaption } from './services/gemini';
import { Button } from './components/Button';

// Default Settings
const DEFAULT_SETTINGS: StitchSettings = {
  mode: 'horizontal',
  columns: 2,
  gap: 20,
  padding: 40,
  backgroundColor: '#ffffff',
  scaleToFit: true,
  roundCorners: 0
};

export default function App() {
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [settings, setSettings] = useState<StitchSettings>(DEFAULT_SETTINGS);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiCaption, setAiCaption] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cleanup object URLs to avoid memory leaks
  useEffect(() => {
    return () => {
      images.forEach(img => URL.revokeObjectURL(img.url));
    };
  }, []); // Run only on unmount effectively, though images change. 
  // Real cleanup is complex in React StrictMode, we rely on browser GC mostly for small apps, 
  // but let's try to be clean when removing specific images.

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files) as File[];
      const processed = await Promise.all(newFiles.map(async (file) => {
        const { width, height, url } = await loadImageDimensions(file);
        return {
          id: Math.random().toString(36).substr(2, 9),
          file,
          url,
          width,
          height
        };
      }));
      setImages(prev => [...prev, ...processed]);
      // Reset input
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeImage = (id: string) => {
    setImages(prev => {
      const target = prev.find(i => i.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter(i => i.id !== id);
    });
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    setImages(prev => {
      const newArr = [...prev];
      if (index + direction < 0 || index + direction >= newArr.length) return prev;
      [newArr[index], newArr[index + direction]] = [newArr[index + direction], newArr[index]];
      return newArr;
    });
  };

  const refreshPreview = useCallback(async () => {
    if (images.length === 0) {
      setPreviewUrl(null);
      return;
    }
    setIsGenerating(true);
    // Small timeout to allow UI to show loading state
    setTimeout(async () => {
        const url = await generateStitchedImage(images, settings);
        setPreviewUrl(url);
        setIsGenerating(false);
        setAiCaption(null); // Reset caption on change
    }, 50);
  }, [images, settings]);

  useEffect(() => {
    refreshPreview();
  }, [refreshPreview]);

  const handleDownload = () => {
    if (!previewUrl) return;
    const link = document.createElement('a');
    link.download = `stitched-image-${Date.now()}.png`;
    link.href = previewUrl;
    link.click();
  };

  const handleAiCaption = async () => {
    if (!previewUrl) return;
    setIsAiLoading(true);
    const caption = await generateImageCaption(previewUrl);
    setAiCaption(caption);
    setIsAiLoading(false);
  };

  return (
    <div className="flex h-screen flex-col md:flex-row overflow-hidden bg-slate-950 text-slate-200 font-sans">
      
      {/* Sidebar Controls */}
      <aside className="w-full md:w-80 flex-shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col h-full overflow-y-auto z-10">
        <div className="p-6 border-b border-slate-800">
          <h1 className="text-xl font-bold bg-gradient-to-r from-brand-500 to-purple-500 bg-clip-text text-transparent flex items-center gap-2">
            <ImageIcon className="w-6 h-6 text-brand-500" />
            StitchMaster
          </h1>
          <p className="text-xs text-slate-500 mt-1">Professional Image Joiner</p>
        </div>

        <div className="flex-1 p-6 space-y-8">
          
          {/* Layout Mode */}
          <div className="space-y-3">
            <label className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <LayoutGrid className="w-4 h-4" /> Layout
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => setSettings(s => ({ ...s, mode: 'horizontal' }))}
                className={`flex flex-col items-center justify-center p-3 rounded-lg border transition-all ${
                  settings.mode === 'horizontal' 
                    ? 'bg-brand-500/10 border-brand-500 text-brand-500' 
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-750'
                }`}
              >
                <Columns className="w-6 h-6 mb-1" />
                <span className="text-[10px]">Horizontal</span>
              </button>
              <button
                onClick={() => setSettings(s => ({ ...s, mode: 'vertical' }))}
                className={`flex flex-col items-center justify-center p-3 rounded-lg border transition-all ${
                  settings.mode === 'vertical' 
                    ? 'bg-brand-500/10 border-brand-500 text-brand-500' 
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-750'
                }`}
              >
                <Rows className="w-6 h-6 mb-1" />
                <span className="text-[10px]">Vertical</span>
              </button>
              <button
                onClick={() => setSettings(s => ({ ...s, mode: 'grid' }))}
                className={`flex flex-col items-center justify-center p-3 rounded-lg border transition-all ${
                  settings.mode === 'grid' 
                    ? 'bg-brand-500/10 border-brand-500 text-brand-500' 
                    : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-750'
                }`}
              >
                <LayoutGrid className="w-6 h-6 mb-1" />
                <span className="text-[10px]">Grid</span>
              </button>
            </div>
          </div>

          {/* Settings Form */}
          <div className="space-y-4">
            <label className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <Settings2 className="w-4 h-4" /> Configuration
            </label>

            {settings.mode === 'grid' && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span>Columns</span>
                  <span className="text-brand-400">{settings.columns}</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={settings.columns}
                  onChange={(e) => setSettings(s => ({ ...s, columns: parseInt(e.target.value) }))}
                  className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-brand-500"
                />
              </div>
            )}

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span>Spacing (Gap)</span>
                <span className="text-brand-400">{settings.gap}px</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={settings.gap}
                onChange={(e) => setSettings(s => ({ ...s, gap: parseInt(e.target.value) }))}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-brand-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span>Padding</span>
                <span className="text-brand-400">{settings.padding}px</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={settings.padding}
                onChange={(e) => setSettings(s => ({ ...s, padding: parseInt(e.target.value) }))}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-brand-500"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span>Corner Radius</span>
                <span className="text-brand-400">{settings.roundCorners}px</span>
              </div>
              <input
                type="range"
                min="0"
                max="50"
                value={settings.roundCorners}
                onChange={(e) => setSettings(s => ({ ...s, roundCorners: parseInt(e.target.value) }))}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-brand-500"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
               <label className="text-sm text-slate-300">Scale to Match</label>
               <button 
                onClick={() => setSettings(s => ({...s, scaleToFit: !s.scaleToFit}))}
                className={`w-12 h-6 rounded-full p-1 transition-colors ${settings.scaleToFit ? 'bg-brand-600' : 'bg-slate-700'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-transform ${settings.scaleToFit ? 'translate-x-6' : 'translate-x-0'}`} />
               </button>
            </div>

             <div className="pt-2">
              <label className="block text-xs mb-2 text-slate-400">Background Color</label>
              <div className="flex gap-2">
                {['#ffffff', '#000000', '#f87171', '#fbbf24', '#34d399', '#60a5fa'].map(color => (
                  <button
                    key={color}
                    onClick={() => setSettings(s => ({ ...s, backgroundColor: color }))}
                    className={`w-6 h-6 rounded-full border border-slate-600 focus:ring-2 ring-offset-2 ring-offset-slate-900 focus:ring-brand-500 ${settings.backgroundColor === color ? 'ring-2 ring-brand-500 ring-offset-2 ring-offset-slate-900' : ''}`}
                    style={{ backgroundColor: color }}
                  />
                ))}
                <input 
                  type="color"
                  value={settings.backgroundColor}
                  onChange={(e) => setSettings(s => ({...s, backgroundColor: e.target.value}))}
                  className="w-6 h-6 p-0 border-0 rounded-full overflow-hidden cursor-pointer"
                />
              </div>
            </div>

          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-6 bg-slate-900/50 backdrop-blur border-t border-slate-800 space-y-3">
          <input
            type="file"
            multiple
            accept="image/*"
            ref={fileInputRef}
            className="hidden"
            onChange={handleFileUpload}
          />
          <Button 
            variant="secondary" 
            className="w-full gap-2 border border-dashed border-slate-600 bg-slate-800/50"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="w-4 h-4" /> Add Images
          </Button>
          
          <Button 
            variant="primary" 
            className="w-full gap-2 shadow-lg shadow-brand-500/20"
            onClick={handleDownload}
            disabled={!previewUrl}
          >
            <Download className="w-4 h-4" /> Download Result
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-full min-w-0">
        
        {/* Toolbar */}
        <header className="h-16 border-b border-slate-800 flex items-center justify-between px-6 bg-slate-900/50 backdrop-blur z-10">
           <div className="flex items-center gap-4">
             <span className="text-sm font-medium text-slate-400">
               {images.length} Image{images.length !== 1 ? 's' : ''} Loaded
             </span>
             {images.length > 0 && (
                <button 
                  onClick={() => setImages([])} 
                  className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Clear All
                </button>
             )}
           </div>

           <div className="flex gap-2">
             {previewUrl && (
                <Button 
                  size="sm" 
                  variant="ghost" 
                  className="text-brand-400 hover:text-brand-300"
                  onClick={handleAiCaption}
                  isLoading={isAiLoading}
                >
                  <Wand2 className="w-4 h-4 mr-2" />
                  Generate Caption (AI)
                </Button>
             )}
           </div>
        </header>

        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden relative">
           
           {/* Image List (Left/Bottom depending on layout, but sticking to Left rail for desktop) */}
           {images.length > 0 && (
             <div className="w-full md:w-64 bg-slate-900 border-r border-slate-800 flex flex-col overflow-hidden flex-shrink-0">
                <div className="p-3 bg-slate-800/50 text-xs font-semibold text-slate-400 uppercase tracking-wider text-center">
                  Order & Selection
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-2">
                  {images.map((img, idx) => (
                    <div key={img.id} className="group relative bg-slate-800 rounded-lg p-2 flex gap-3 items-center hover:bg-slate-750 transition-colors border border-transparent hover:border-slate-600">
                      <div className="w-12 h-12 rounded bg-slate-700 overflow-hidden flex-shrink-0 relative">
                         <img src={img.url} alt="" className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-300 truncate font-medium">{img.file.name}</p>
                        <p className="text-[10px] text-slate-500">{img.width}x{img.height}</p>
                      </div>
                      
                      {/* Controls */}
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-800/90 rounded-lg p-1">
                        <button onClick={() => moveImage(idx, -1)} disabled={idx === 0} className="p-1 hover:text-brand-400 disabled:opacity-30">
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button onClick={() => moveImage(idx, 1)} disabled={idx === images.length - 1} className="p-1 hover:text-brand-400 disabled:opacity-30">
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button onClick={() => removeImage(img.id)} className="p-1 hover:text-red-400">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
             </div>
           )}

           {/* Preview Area */}
           <div className="flex-1 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] bg-slate-950 overflow-auto relative p-8 flex items-center justify-center">
              {images.length === 0 ? (
                <div className="text-center p-12 border-2 border-dashed border-slate-700 rounded-2xl bg-slate-900/50 backdrop-blur max-w-md">
                   <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Upload className="w-8 h-8 text-slate-500" />
                   </div>
                   <h3 className="text-lg font-medium text-slate-200 mb-2">No Images Selected</h3>
                   <p className="text-slate-400 text-sm mb-6">Upload multiple images to start stitching them together.</p>
                   <Button onClick={() => fileInputRef.current?.click()}>Select Images</Button>
                </div>
              ) : (
                <div className="relative group max-w-full max-h-full shadow-2xl">
                   {isGenerating && (
                     <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm z-20 flex items-center justify-center rounded">
                        <div className="animate-spin w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full" />
                     </div>
                   )}
                   {previewUrl && (
                     <img 
                      src={previewUrl} 
                      alt="Stitched Result" 
                      className="max-w-full max-h-[80vh] object-contain rounded-sm border border-slate-700 bg-[url('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAMUlEQVQ4T2NkYGAQYcAP3uCTZhw1gGGYhAGBZIA/nYDCgBDAm9BGDWAAjyQc6OUPCMQ4gGAE/i/DswAAAABJRU5ErkJggg==')]" 
                     />
                   )}
                </div>
              )}

              {/* AI Caption Overlay */}
              {aiCaption && (
                 <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-slate-900/90 backdrop-blur border border-slate-700 p-4 rounded-xl shadow-2xl max-w-lg w-full z-30 animate-in slide-in-from-bottom-5 fade-in">
                    <div className="flex justify-between items-start mb-2">
                       <div className="flex items-center gap-2 text-brand-400 text-xs font-bold uppercase tracking-wider">
                          <Wand2 className="w-3 h-3" /> Gemini Analysis
                       </div>
                       <button onClick={() => setAiCaption(null)} className="text-slate-500 hover:text-white">
                          <X className="w-4 h-4" />
                       </button>
                    </div>
                    <div className="text-sm text-slate-200 whitespace-pre-line leading-relaxed">
                       {aiCaption}
                    </div>
                 </div>
              )}
           </div>

        </div>
      </main>
    </div>
  );
}