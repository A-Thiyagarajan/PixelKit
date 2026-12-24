import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Sparkles, Upload, Download, Search, Sun, Moon, Menu, X, Heart,
  ShieldCheck, Minimize2, Maximize2, RefreshCw, Crop, RotateCw,
  FlipHorizontal, FlipVertical, Sliders, Type, Code2, Info, Pipette,
  Scissors, Combine, Share2, Eraser, Square, Smile, ArrowRight, Check,
  Copy, Trash2, ZoomIn, ZoomOut, ChevronDown, Eye, Zap, Lock,
  AlertCircle, CheckCircle2, Clock, ArrowLeft, Wand2, Layers, Link2, Unlink2,
  Image as ImageIcon, LayoutGrid
} from 'lucide-react';

// --- Tool Registry ---
const SIDEBAR_ITEMS = [
  { id: 'home', name: 'Home', sub: 'Your creative workspace', icon: ImageIcon },
  { id: 'compressor', name: 'Compress', sub: 'Reduce image size', icon: Minimize2 },
  { id: 'converter', name: 'Convert', sub: 'Change file format', icon: RefreshCw },
  { id: 'cropper', name: 'Image Cropper', sub: 'Crop & frame photos', icon: Crop },
  { id: 'resizer', name: 'Resize', sub: 'Change dimensions', icon: Maximize2 },
  { id: 'editor', name: 'Studio Editor', sub: 'Filters & adjustments', icon: Wand2 },
  { id: 'tools', name: 'All Tools', sub: '17 free utilities', icon: LayoutGrid },
];

const CATEGORIES = ['All', 'Compress', 'Resize', 'Convert', 'Edit', 'Create', 'Color', 'Advanced'];

const TOOLS_LIST = [
  { id: 'compressor', name: 'Image Compressor', category: 'Compress', desc: 'Shrink JPG, PNG, and WebP sizes with live quality control and before/after slider.', icon: Minimize2 },
  { id: 'converter', name: 'Image Converter', category: 'Convert', desc: 'Convert between JPG, PNG, and WebP with transparency guidance.', icon: RefreshCw },
  { id: 'cropper', name: 'Image Cropper', category: 'Edit', desc: 'Crop with rule-of-thirds overlay, aspect presets, social presets, zoom & rotate.', icon: Crop },
  { id: 'resizer', name: 'Image Resizer', category: 'Resize', desc: 'Scale by exact pixels or percentage while preserving aspect ratio.', icon: Maximize2 },
  { id: 'editor', name: 'Studio Editor', category: 'Edit', desc: 'Non-destructive Canvas editor for brightness, contrast, saturation & rotation.', icon: Wand2 },
  { id: 'rotator', name: 'Rotator & Flipper', category: 'Edit', desc: 'Rotate 90°, 180°, or custom angle and flip horizontally or vertically.', icon: RotateCw },
  { id: 'filters', name: 'Image Filters', category: 'Edit', desc: 'Fine-tune brightness, contrast, saturation, blur, grayscale & sepia.', icon: Sliders },
  { id: 'watermark', name: 'Watermark Tool', category: 'Create', desc: 'Stamp custom text watermarks with opacity and position control.', icon: Type },
  { id: 'base64', name: 'Base64 Converter', category: 'Advanced', desc: 'Encode any image into a Base64 data URL and copy in one click.', icon: Code2 },
  { id: 'metadata', name: 'Metadata Viewer', category: 'Advanced', desc: 'Inspect dimensions, aspect ratio, MIME type, and file size.', icon: Info },
  { id: 'colorpicker', name: 'Color Picker', category: 'Color', desc: 'Click any pixel to extract HEX, RGB, and HSL values.', icon: Pipette },
  { id: 'rounded', name: 'Rounded Corners', category: 'Create', desc: 'Round corners smoothly and export as transparent PNG.', icon: Square },
  { id: 'meme', name: 'Meme Generator', category: 'Create', desc: 'Add classic top and bottom text with bold outlines.', icon: Smile },
  { id: 'bgremover', name: 'Background Remover', category: 'Edit', desc: 'Remove solid color backgrounds locally with tolerance slider.', icon: Eraser },
  { id: 'splitter', name: 'Image Splitter', category: 'Advanced', desc: 'Split images into equal grid rows and columns.', icon: Scissors },
  { id: 'merger', name: 'Image Merger', category: 'Create', desc: 'Combine multiple images side-by-side or vertically.', icon: Combine },
  { id: 'social', name: 'Social Resizer', category: 'Resize', desc: 'Editable presets for YouTube, Instagram, Facebook & LinkedIn.', icon: Share2 },
];

const CROP_RATIOS = [
  { id: '1:1', label: '1:1', value: 1 },
  { id: '4:3', label: '4:3', value: 4 / 3 },
  { id: '16:9', label: '16:9', value: 16 / 9 },
  { id: '9:16', label: '9:16', value: 9 / 16 },
  { id: '3:2', label: '3:2', value: 3 / 2 },
  { id: 'custom', label: 'Custom', value: null },
];

const SOCIAL_CROPS = [
  { name: 'YouTube', ratio: '16:9', value: 16 / 9, color: 'text-rose-500' },
  { name: 'Instagram', ratio: '1:1', value: 1, color: 'text-pink-500' },
  { name: 'Facebook', ratio: '16:9', value: 16 / 9, color: 'text-blue-500' },
];

const SUPPORTED_FORMATS = [
  { ext: 'JPG', name: 'Joint Photographic', color: 'bg-amber-500' },
  { ext: 'PNG', name: 'Portable Network', color: 'bg-blue-500' },
  { ext: 'WebP', name: 'Modern Format', color: 'bg-emerald-500' },
  { ext: 'AVIF', name: 'Next Gen Format', color: 'bg-violet-500' },
  { ext: 'GIF', name: 'Graphics Interchange', color: 'bg-orange-500' },
  { ext: 'BMP', name: 'Bitmap Image', color: 'bg-cyan-500' },
];

// --- Utility Functions ---
const formatBytes = (bytes) => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

const dataUrlBytes = (dataUrl) => {
  if (!dataUrl) return 0;
  const base64 = dataUrl.split(',')[1] || '';
  return Math.round((base64.length * 3) / 4);
};

const loadImageElement = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image.'));
    img.src = src;
  });

const readFileAsDataURL = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });

const triggerDownload = (dataUrl, filename) => {
  const link = document.createElement('a');
  link.href = dataUrl.replace(/^data:image\/webp(?=;base64,)/, 'data:application/octet-stream');
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const checkerboardStyle = (isDark) => ({
  backgroundColor: isDark ? '#0B1012' : '#EEF2F6',
  backgroundImage: isDark
    ? 'linear-gradient(45deg, #161F22 25%, transparent 25%), linear-gradient(-45deg, #161F22 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #161F22 75%), linear-gradient(-45deg, transparent 75%, #161F22 75%)'
    : 'linear-gradient(45deg, #DCE3EC 25%, transparent 25%), linear-gradient(-45deg, #DCE3EC 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #DCE3EC 75%), linear-gradient(-45deg, transparent 75%, #DCE3EC 75%)',
  backgroundSize: '18px 18px',
  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
});

// --- Shared Components ---
function ToastContainer({ toasts, onDismiss }) {
  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl border text-xs font-semibold ${
            t.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : t.type === 'info'
              ? 'bg-slate-900 text-white border-slate-700'
              : 'bg-emerald-600 text-white border-emerald-500'
          }`}
        >
          {t.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span className="flex-1">{t.message}</span>
          <button onClick={() => onDismiss(t.id)} className="opacity-80 hover:opacity-100"><X className="w-3.5 h-3.5" /></button>
        </div>
      ))}
    </div>
  );
}

function Dropzone({ onFile, isDark, notify, title = 'Drop your images here', sub = 'Supports: JPG, PNG, WebP, GIF, BMP' }) {
  const [drag, setDrag] = useState(false);
  const inputRef = useRef(null);

  const handleFiles = (files) => {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name)) {
      notify?.('Please choose a valid image file.', 'error');
      return;
    }
    if (file.size > 40 * 1024 * 1024) {
      notify?.('Choose an image smaller than 40 MB to avoid running out of browser memory.', 'error');
      return;
    }
    onFile(file);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); handleFiles(e.dataTransfer.files); }}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
      className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 sm:p-9 text-center flex flex-col items-center justify-center transition-all ${
        drag
          ? isDark ? 'border-emerald-400 bg-emerald-500/10' : 'border-blue-500 bg-blue-500/10'
          : isDark ? 'border-[#26353A] bg-[#0F1618] hover:border-emerald-500/60' : 'border-slate-300 bg-slate-50 hover:border-blue-400'
      }`}
    >
      <input ref={inputRef} type="file" accept="image/*" aria-label="Select image file" className="hidden" onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }} />
      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 ${isDark ? 'bg-emerald-500/15 text-emerald-400' : 'bg-blue-500/10 text-blue-600'}`}>
        <Upload className="w-6 h-6" />
      </div>
      <p className="font-bold text-sm">{title}</p>
      <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>or click to browse</p>
      <p className={`text-[11px] mt-3 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{sub}</p>
    </div>
  );
}

function CompareSlider({ originalSrc, processedSrc, origSize, compSize, savingsPct, isDark }) {
  const [pos, setPos] = useState(50);
  const ref = useRef(null);
  const dragging = useRef(false);

  const move = (clientX) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setPos((Math.max(0, Math.min(clientX - rect.left, rect.width)) / rect.width) * 100);
  };

  return (
    <div
      ref={ref}
      style={checkerboardStyle(isDark)}
      onMouseDown={(e) => { dragging.current = true; move(e.clientX); }}
      onMouseMove={(e) => { if (dragging.current) move(e.clientX); }}
      onMouseUp={() => { dragging.current = false; }}
      onMouseLeave={() => { dragging.current = false; }}
      onTouchStart={(e) => { dragging.current = true; move(e.touches[0].clientX); }}
      onTouchMove={(e) => { if (dragging.current) move(e.touches[0].clientX); }}
      onTouchEnd={() => { dragging.current = false; }}
      className={`relative w-full h-72 sm:h-80 rounded-2xl overflow-hidden select-none border cursor-ew-resize ${isDark ? 'border-[#233036]' : 'border-slate-200'}`}
    >
      <img src={processedSrc} alt="Compressed" className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
      <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <img src={originalSrc} alt="Original" className="absolute inset-0 w-full h-full object-contain" />
      </div>
      <div className="absolute top-0 bottom-0 w-0.5 bg-white/90 shadow-md pointer-events-none" style={{ left: `${pos}%` }}>
        <div className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full flex items-center justify-center shadow-lg border-2 border-white ${isDark ? 'bg-emerald-500 text-white' : 'bg-blue-600 text-white'}`}>
          <span className="text-[11px] font-bold">⇄</span>
        </div>
      </div>
      <div className="absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-black/70 backdrop-blur-sm text-white text-[11px] leading-tight">
        <div className="opacity-75 text-[10px]">Original</div>
        <div className="font-bold font-mono">{formatBytes(origSize)}</div>
      </div>
      <div className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-black/70 backdrop-blur-sm text-white text-[11px] leading-tight text-right">
        <div className="opacity-75 text-[10px]">Output</div>
        <div className="font-bold font-mono flex items-center gap-1.5">
          <span>{formatBytes(compSize)}</span>
          {savingsPct > 0 && <span className="px-1.5 py-0.5 rounded bg-emerald-500/30 text-emerald-300 text-[10px]">-{savingsPct}%</span>}
        </div>
      </div>
    </div>
  );
}

// --- 1. COMPRESSOR & CONVERTER VIEW (Matches Reference Screenshot 1) ---
function CompressorView({ mode = 'compressor', file, setFile, isDark, notify }) {
  const [origUrl, setOrigUrl] = useState(null);
  const [origDims, setOrigDims] = useState({ w: 0, h: 0 });
  const [format, setFormat] = useState(mode === 'converter' ? 'webp' : 'jpeg');
  const [quality, setQuality] = useState(80);
  const [resizeOn, setResizeOn] = useState(false);
  const [maxW, setMaxW] = useState(1920);
  const [maxH, setMaxH] = useState(1080);
  const [keepRatio, setKeepRatio] = useState(true);
  const [resizeMode, setResizeMode] = useState('dimensions');
  const [resizePercent, setResizePercent] = useState(100);
  const [compareOn, setCompareOn] = useState(true);
  const [outputUrl, setOutputUrl] = useState(null);
  const [outDims, setOutDims] = useState({ w: 0, h: 0 });
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (!file) return;
    let active = true;
    readFileAsDataURL(file).then(async (url) => {
      if (!active) return;
      setOrigUrl(url);
      const img = await loadImageElement(url);
      if (!active) return;
      setOrigDims({ w: img.width, h: img.height });
      setMaxW(img.width);
      setMaxH(img.height);
    }).catch(() => notify('Failed to load image.', 'error'));
    return () => { active = false; };
  }, [file, notify]);

  const processImage = useCallback(async () => {
    if (!origUrl) return;
    setProcessing(true);
    try {
      const img = await loadImageElement(origUrl);
      let w = img.width;
      let h = img.height;
      if (resizeOn && maxW > 0 && maxH > 0) {
        if (mode === 'resizer' && resizeMode === 'percentage') {
          w = Math.max(1, Math.round(img.width * resizePercent / 100));
          h = Math.max(1, Math.round(img.height * resizePercent / 100));
        } else if (keepRatio) {
          const ratio = Math.min(maxW / w, maxH / h, 1);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        } else {
          w = Math.max(1, Math.round(maxW));
          h = Math.max(1, Math.round(maxH));
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (format === 'jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      const mime = format === 'png' ? 'image/png' : format === 'webp' ? 'image/webp' : 'image/jpeg';
      const result = canvas.toDataURL(mime, quality / 100);
      setOutputUrl(result);
      setOutDims({ w, h });
    } catch {
      notify('Error processing image.', 'error');
    } finally {
      setProcessing(false);
    }
  }, [origUrl, format, quality, resizeOn, maxW, maxH, keepRatio, resizeMode, resizePercent, mode, notify]);

  useEffect(() => {
    if (origUrl) {
      const t = setTimeout(processImage, 120);
      return () => clearTimeout(t);
    }
  }, [origUrl, processImage]);

  const origSize = file ? file.size : 0;
  const compSize = outputUrl ? dataUrlBytes(outputUrl) : 0;
  const savingsPct = origSize > 0 && compSize > 0 ? Math.max(0, Math.round(((origSize - compSize) / origSize) * 100)) : 0;

  const panelCls = isDark ? 'bg-[#121A1D] border-[#212E33]' : 'bg-white border-slate-200 shadow-sm';

  return (
    <div className="space-y-6">
      {/* Top Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-6 space-y-4">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.12]">
            {mode === 'converter' ? 'Convert Images,' : 'Compress Images,'}{' '}
            <span className={isDark ? 'text-emerald-400' : 'text-blue-600'}>Without</span> Losing Quality
          </h1>
          <p className={`text-sm leading-relaxed max-w-md ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Reduce image size in JPG, PNG, and WebP or convert formats instantly—100% inside your browser.
          </p>
          <div className="flex flex-wrap gap-4 pt-1 text-xs">
            {[
              { icon: ShieldCheck, t: '100% Private', s: 'All in browser' },
              { icon: Zap, t: 'Fast & Secure', s: 'No upload' },
              { icon: CheckCircle2, t: 'High Quality', s: 'Crisp output' },
            ].map((b) => (
              <div key={b.t} className="flex items-center gap-2">
                <b.icon className={`w-4 h-4 ${isDark ? 'text-emerald-400' : 'text-blue-600'}`} />
                <div>
                  <div className="font-bold leading-none">{b.t}</div>
                  <div className={`text-[10px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{b.s}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-6">
          <Dropzone onFile={(f) => { setFile(f); notify(`Loaded ${f.name}`); }} isDark={isDark} notify={notify} />
        </div>
      </div>

      {/* Main Split: Settings + Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Settings Panel */}
        <div className={`lg:col-span-5 p-5 sm:p-6 rounded-2xl border space-y-5 ${panelCls}`}>
          <div className="flex items-center gap-2 font-bold text-sm">
            <Sliders className={`w-4 h-4 ${isDark ? 'text-emerald-400' : 'text-blue-600'}`} />
            Compression Settings
          </div>

          <div className="space-y-2">
            <label className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Output Format</label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'jpeg', label: 'JPG' },
                { id: 'png', label: 'PNG' },
                { id: 'webp', label: 'WebP' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setFormat(opt.id)}
                  className={`py-2 rounded-xl text-xs font-bold border transition ${
                    format === opt.id
                      ? isDark
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-blue-600 border-blue-600 text-white'
                      : isDark
                      ? 'bg-[#0C1214] border-[#212E33] text-slate-300 hover:border-slate-500'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <button
                onClick={() => setFormat('webp')}
                className={`py-2 rounded-xl text-xs font-bold border transition ${
                  isDark ? 'bg-[#0C1214] border-[#212E33] text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
                title="WebP recommended for smallest web size"
              >
                Auto
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-semibold">
              <span>Quality: {quality}%</span>
              <span className={isDark ? 'text-emerald-400' : 'text-blue-600'}>{quality}%</span>
            </div>
            <input
              aria-label="Compression quality"
              type="range"
              min="5"
              max="100"
              value={quality}
              onChange={(e) => setQuality(parseInt(e.target.value, 10))}
              className={`w-full ${isDark ? 'accent-emerald-500' : 'accent-blue-600'}`}
            />
            <div className={`flex justify-between text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>Low Size</span>
              <span>Best Quality</span>
            </div>
          </div>

          <div className={`pt-3 border-t space-y-3 ${isDark ? 'border-[#212E33]' : 'border-slate-200'}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Resize (Optional)</span>
              <button
                aria-label="Toggle resize"
                aria-pressed={resizeOn}
                onClick={() => setResizeOn((v) => !v)}
                className={`w-10 h-5 rounded-full p-0.5 transition ${resizeOn ? (isDark ? 'bg-emerald-500' : 'bg-blue-600') : isDark ? 'bg-[#212E33]' : 'bg-slate-300'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-transform ${resizeOn ? 'translate-x-5' : ''}`} />
              </button>
            </div>
            {resizeOn && (
              <div className="space-y-3">
              {mode === 'resizer' && <div className="grid grid-cols-2 gap-2"><button aria-pressed={resizeMode === 'dimensions'} onClick={() => setResizeMode('dimensions')} className={`rounded-lg border px-2 py-2 text-xs ${resizeMode === 'dimensions' ? 'border-blue-500 text-blue-600' : ''}`}>Dimensions</button><button aria-pressed={resizeMode === 'percentage'} onClick={() => setResizeMode('percentage')} className={`rounded-lg border px-2 py-2 text-xs ${resizeMode === 'percentage' ? 'border-blue-500 text-blue-600' : ''}`}>Percentage</button></div>}
              {mode === 'resizer' && resizeMode === 'percentage' ? <label className="block text-xs text-slate-500">Scale: {resizePercent}%<input aria-label="Resize percentage" type="range" min="10" max="200" value={resizePercent} onChange={(e) => setResizePercent(+e.target.value)} className="mt-2 w-full accent-blue-600"/></label> : <div className="grid grid-cols-11 gap-2 items-center">
                <div className="col-span-5">
                  <label className="text-[10px] text-slate-400 block mb-1">Max Width (px)</label>
                  <input
                    type="number"
                    value={maxW}
                    onChange={(e) => setMaxW(Math.max(1, parseInt(e.target.value || '1', 10)))}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none ${isDark ? 'bg-[#0C1214] border-[#212E33]' : 'bg-slate-50 border-slate-200'}`}
                  />
                </div>
                <button
                  onClick={() => setKeepRatio((r) => !r)}
                  className="col-span-1 mt-4 flex justify-center text-emerald-400"
                  title="Toggle aspect ratio lock"
                >
                  {keepRatio ? <Link2 className="w-4 h-4" /> : <Unlink2 className="w-4 h-4 opacity-50" />}
                </button>
                <div className="col-span-5">
                  <label className="text-[10px] text-slate-400 block mb-1">Max Height (px)</label>
                  <input
                    type="number"
                    value={maxH}
                    onChange={(e) => setMaxH(Math.max(1, parseInt(e.target.value || '1', 10)))}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none ${isDark ? 'bg-[#0C1214] border-[#212E33]' : 'bg-slate-50 border-slate-200'}`}
                  />
                </div>
              </div>}
              </div>
            )}
          </div>

          <button
            onClick={processImage}
            disabled={!origUrl || processing}
            className={`w-full py-3 rounded-xl font-bold text-xs text-white flex items-center justify-center gap-2 transition disabled:opacity-40 ${
              isDark ? 'bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-900/40' : 'bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-600/20'
            }`}
          >
            <Zap className="w-4 h-4" /> {processing ? 'Processing...' : 'Compress Now'}
          </button>
        </div>

        {/* Preview Panel */}
        <div className={`lg:col-span-7 p-5 sm:p-6 rounded-2xl border flex flex-col justify-between space-y-4 ${panelCls}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Eye className={`w-4 h-4 ${isDark ? 'text-emerald-400' : 'text-blue-600'}`} />
              Preview
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>Compare</span>
              <button
                onClick={() => setCompareOn((c) => !c)}
                className={`w-9 h-5 rounded-full p-0.5 transition ${compareOn ? (isDark ? 'bg-emerald-500' : 'bg-blue-600') : isDark ? 'bg-[#212E33]' : 'bg-slate-300'}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white transition-transform ${compareOn ? 'translate-x-4' : ''}`} />
              </button>
            </label>
          </div>

          {!origUrl ? (
            <div style={checkerboardStyle(isDark)} className={`h-72 sm:h-80 rounded-2xl border flex flex-col items-center justify-center text-center p-6 ${isDark ? 'border-[#212E33]' : 'border-slate-200'}`}>
              <ImageIcon className="w-10 h-10 opacity-30 mb-2" />
              <p className="text-sm font-semibold opacity-70">No image selected yet</p>
              <p className="text-xs opacity-50 mt-1">Drop an image above to preview before & after savings</p>
            </div>
          ) : compareOn && outputUrl ? (
            <CompareSlider originalSrc={origUrl} processedSrc={outputUrl} origSize={origSize} compSize={compSize} savingsPct={savingsPct} isDark={isDark} />
          ) : (
            <div style={checkerboardStyle(isDark)} className={`h-72 sm:h-80 rounded-2xl border overflow-hidden flex items-center justify-center ${isDark ? 'border-[#212E33]' : 'border-slate-200'}`}>
              <img src={outputUrl || origUrl} alt="Preview" className="max-h-full max-w-full object-contain" />
            </div>
          )}

          {file && outputUrl && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                  Original: <strong>{formatBytes(origSize)}</strong> · {origDims.w}×{origDims.h}
                </span>
                <span className="flex items-center gap-2">
                  <span>Output: <strong>{formatBytes(compSize)}</strong> · {outDims.w}×{outDims.h}</span>
                  {savingsPct > 0 && <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 font-bold">-{savingsPct}%</span>}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => { triggerDownload(outputUrl, `pixelkit-compressed.${format}`); notify('Downloaded compressed image!'); }}
                  className={`py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 ${isDark ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-blue-600 hover:bg-blue-700'}`}
                >
                  <Download className="w-4 h-4" /> Download
                </button>
                <button
                  onClick={() => { setFile(null); setOrigUrl(null); setOutputUrl(null); }}
                  className={`py-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-2 ${isDark ? 'border-[#212E33] hover:bg-white/5' : 'border-slate-200 hover:bg-slate-50'}`}
                >
                  <Trash2 className="w-4 h-4" /> Clear Image
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Format Support Strip */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center gap-2 text-xs font-bold">
          <Sparkles className={`w-3.5 h-3.5 ${isDark ? 'text-emerald-400' : 'text-blue-600'}`} />
          We Support All Major Formats
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {SUPPORTED_FORMATS.map((f) => (
            <div key={f.ext} className={`p-3 rounded-xl border flex items-center gap-3 ${panelCls}`}>
              <div className={`w-9 h-9 rounded-lg ${f.color} text-slate-950 text-[10px] font-black flex items-center justify-center shrink-0`}>{f.ext}</div>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{f.ext}</div>
                <div className={`text-[10px] truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{f.name}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// --- 2. IMAGE CROPPER VIEW (Matches Reference Screenshot 2) ---
function CropperView({ file, setFile, isDark, notify }) {
  const [src, setSrc] = useState(null);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [ratio, setRatio] = useState(16 / 9);
  const [activeRatioId, setActiveRatioId] = useState('16:9');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    if (!file) return;
    readFileAsDataURL(file).then(async (url) => {
      setSrc(url);
      const img = await loadImageElement(url);
      setDims({ w: img.width, h: img.height });
    }).catch(() => notify('Failed to load image.', 'error'));
  }, [file, notify]);

  const handleCropExport = async () => {
    if (!src) return;
    try {
      const img = await loadImageElement(src);
      const targetRatio = ratio || img.width / img.height;
      let cropW = img.width;
      let cropH = img.height;
      if (img.width / img.height > targetRatio) {
        cropW = img.height * targetRatio;
      } else {
        cropH = img.width / targetRatio;
      }
      cropW = cropW / zoom;
      cropH = cropH / zoom;
      const sx = (img.width - cropW) / 2;
      const sy = (img.height - cropH) / 2;

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(cropW);
      canvas.height = Math.round(cropH);
      const ctx = canvas.getContext('2d');
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(img, sx, sy, cropW, cropH, -canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
      triggerDownload(canvas.toDataURL('image/png'), 'pixelkit-cropped.png');
      notify('Exported cropped image!');
    } catch {
      notify('Crop export failed.', 'error');
    }
  };

  const panelCls = isDark ? 'bg-[#121A1D] border-[#212E33]' : 'bg-white border-slate-200 shadow-sm';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Image Cropper</h1>
          <p className={`text-xs sm:text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Crop your images to the perfect size and aspect ratio</p>
        </div>
        {file && (
          <button onClick={() => { setFile(null); setSrc(null); }} className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${panelCls}`}>
            Change Image
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Canvas Area */}
        <div className="lg:col-span-8 space-y-3">
          <div style={checkerboardStyle(isDark)} className={`relative rounded-2xl border min-h-[380px] sm:min-h-[430px] flex items-center justify-center overflow-hidden p-4 ${isDark ? 'border-[#212E33]' : 'border-slate-200'}`}>
            {!src ? (
              <div className="w-full max-w-md">
                <Dropzone onFile={(f) => { setFile(f); notify(`Loaded ${f.name}`); }} isDark={isDark} notify={notify} title="Drop an image to crop" />
              </div>
            ) : (
              <div className="relative overflow-hidden rounded-lg flex items-center justify-center max-w-full max-h-[400px]">
                <img
                  src={src}
                  alt="Crop preview"
                  className="max-h-[400px] object-contain transition-transform duration-150"
                  style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
                />
                {/* Rule-of-thirds overlay */}
                <div className="pointer-events-none absolute inset-4 border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] grid grid-cols-3 grid-rows-3">
                  {[...Array(9)].map((_, i) => (
                    <div key={i} className="border border-white/40 border-dashed" />
                  ))}
                </div>
              </div>
            )}
          </div>
          {file && (
            <div className={`px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${panelCls}`}>
              <span className="font-semibold truncate">{file.name} <span className={`font-mono font-normal ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>({dims.w} × {dims.h} px)</span></span>
              <span className="font-mono">{Math.round(zoom * 100)}% · {rotation}°</span>
            </div>
          )}
        </div>

        {/* Crop Settings Sidebar */}
        <div className={`lg:col-span-4 p-5 rounded-2xl border space-y-5 ${panelCls}`}>
          <h2 className="font-bold text-sm">Crop Settings</h2>

          <div className="space-y-2">
            <label className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Aspect Ratio</label>
            <div className="grid grid-cols-3 gap-2">
              {CROP_RATIOS.map((r) => (
                <button
                  key={r.id}
                  onClick={() => { setActiveRatioId(r.id); setRatio(r.value); }}
                  className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                    activeRatioId === r.id
                      ? isDark ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300' : 'bg-blue-50 border-blue-500 text-blue-600'
                      : isDark ? 'bg-[#0C1214] border-[#212E33] text-slate-300' : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Social Media</label>
            <div className="grid grid-cols-3 gap-2">
              {SOCIAL_CROPS.map((s) => (
                <button
                  key={s.name}
                  onClick={() => { setRatio(s.value); setActiveRatioId(s.ratio); }}
                  className={`p-2 rounded-xl border text-center transition ${isDark ? 'bg-[#0C1214] border-[#212E33] hover:border-slate-500' : 'bg-slate-50 border-slate-200 hover:border-blue-300'}`}
                >
                  <div className={`text-[11px] font-bold ${s.color}`}>{s.name}</div>
                  <div className="text-[10px] text-slate-500 font-mono">{s.ratio}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-semibold"><span>Zoom</span><span>{Math.round(zoom * 100)}%</span></div>
            <input type="range" min="1" max="2.5" step="0.05" value={zoom} onChange={(e) => setZoom(parseFloat(e.target.value))} className={`w-full ${isDark ? 'accent-emerald-500' : 'accent-blue-600'}`} />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-semibold"><span>Rotation</span><span>{rotation}°</span></div>
            <input type="range" min="-180" max="180" step="1" value={rotation} onChange={(e) => setRotation(parseInt(e.target.value, 10))} className={`w-full ${isDark ? 'accent-emerald-500' : 'accent-blue-600'}`} />
          </div>

          <div className="space-y-2 pt-2">
            <button
              onClick={() => { setZoom(1); setRotation(0); setRatio(16 / 9); setActiveRatioId('16:9'); }}
              className={`w-full py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${isDark ? 'border-[#212E33] hover:bg-white/5' : 'border-slate-200 hover:bg-slate-50'}`}
            >
              <RefreshCw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              onClick={handleCropExport}
              disabled={!src}
              className={`w-full py-3 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 disabled:opacity-40 ${isDark ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-blue-600 hover:bg-blue-700'}`}
            >
              <Crop className="w-4 h-4" /> Crop & Download
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- 3. STUDIO EDITOR VIEW ---
function EditorView({ file, setFile, isDark, notify }) {
  const [src, setSrc] = useState(null);
  const replaceInputRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);

  useEffect(() => {
    if (!file) { setSrc(null); return; }
    let active = true;
    readFileAsDataURL(file).then((url) => { if (active) setSrc(url); }).catch(() => { if (active) notify('Failed to load image.', 'error'); });
    return () => { active = false; };
  }, [file, notify]);

  const exportImage = async () => {
    if (!src) return;
    const img = await loadImageElement(src);
    const rad = (rotation * Math.PI) / 180;
    const sin = Math.abs(Math.sin(rad));
    const cos = Math.abs(Math.cos(rad));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * cos + img.height * sin);
    canvas.height = Math.round(img.width * sin + img.height * cos);
    const ctx = canvas.getContext('2d');
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(rad);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    triggerDownload(canvas.toDataURL('image/png'), 'pixelkit-edited.png');
    notify('Exported edited image!');
  };

  const panelCls = isDark ? 'bg-[#121A1D] border-[#212E33]' : 'bg-white border-slate-200 shadow-sm';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Studio Editor</h1>
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Adjust color, lighting, zoom, and rotation locally</p>
        </div>
        <div className="flex gap-2">
          {src && <><input ref={replaceInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => { const next = event.target.files?.[0]; if (next && next.type.startsWith('image/') && next.size <= 40 * 1024 * 1024) { setSrc(null); setFile(next); } else if (next) notify('Choose a valid image smaller than 40 MB.', 'error'); event.target.value = ''; }} /><button onClick={() => replaceInputRef.current?.click()} className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${panelCls}`}>Change Image</button></>}
          <button onClick={() => { setZoom(1); setRotation(0); setBrightness(100); setContrast(100); setSaturation(100); }} className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${panelCls}`}>Reset</button>
          <button onClick={exportImage} disabled={!src} className={`px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-40 ${isDark ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-blue-600 hover:bg-blue-700'}`}>
            <Download className="w-3.5 h-3.5" /> Export PNG
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div style={checkerboardStyle(isDark)} className={`lg:col-span-8 p-6 rounded-2xl border min-h-[380px] flex items-center justify-center overflow-hidden ${isDark ? 'border-[#212E33]' : 'border-slate-200'}`}>
          {!src ? (
            <div className="w-full max-w-md"><Dropzone onFile={(f) => { setFile(f); notify(`Loaded ${f.name}`); }} isDark={isDark} notify={notify} title="Drop an image to edit" /></div>
          ) : (
            <img src={src} alt="Editor preview" className="max-h-[420px] object-contain" style={{ transform: `scale(${zoom}) rotate(${rotation}deg)`, filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)` }} />
          )}
        </div>
        <div className={`lg:col-span-4 p-5 rounded-2xl border space-y-5 ${panelCls}`}>
          {[
            { l: 'Zoom', v: zoom, min: 0.25, max: 2, step: 0.05, s: setZoom, fmt: `${Math.round(zoom * 100)}%` },
            { l: 'Rotation', v: rotation, min: -180, max: 180, step: 1, s: setRotation, fmt: `${rotation}°` },
            { l: 'Brightness', v: brightness, min: 0, max: 200, step: 1, s: setBrightness, fmt: `${brightness}%` },
            { l: 'Contrast', v: contrast, min: 0, max: 200, step: 1, s: setContrast, fmt: `${contrast}%` },
            { l: 'Saturation', v: saturation, min: 0, max: 200, step: 1, s: setSaturation, fmt: `${saturation}%` },
          ].map((ctrl) => (
            <div key={ctrl.l} className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold"><span>{ctrl.l}</span><span>{ctrl.fmt}</span></div>
              <input type="range" min={ctrl.min} max={ctrl.max} step={ctrl.step} value={ctrl.v} onChange={(e) => ctrl.s(parseFloat(e.target.value))} className={`w-full ${isDark ? 'accent-emerald-500' : 'accent-blue-600'}`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function UtilityView({ id, file, setFile, isDark, notify }) {
  const tool = TOOLS_LIST.find((item) => item.id === id) || TOOLS_LIST[0];
  const [src, setSrc] = useState('');
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [output, setOutput] = useState('');
  const [value, setValue] = useState('');
  const [rows, setRows] = useState(2);
  const [cols, setCols] = useState(2);
  const [color, setColor] = useState('#ffffff');
  const [quality, setQuality] = useState(90);
  const [angle, setAngle] = useState(0);
  const [size, setSize] = useState(id === 'filters' ? 100 : 48);
  const [tolerance, setTolerance] = useState(id === 'filters' ? 100 : 32);
  const [picked, setPicked] = useState(null);
  const [base64, setBase64] = useState('');
  const [working, setWorking] = useState(false);
  const [mergeFiles, setMergeFiles] = useState([]);
  const [mergeGap, setMergeGap] = useState(0);
  const mergeInputRef = useRef(null);
  const [filterMode, setFilterMode] = useState('none');
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [watermarkOpacity, setWatermarkOpacity] = useState(65);
  const [watermarkPosition, setWatermarkPosition] = useState('bottom');
  const [memeBottom, setMemeBottom] = useState('BOTTOM TEXT');
  const [socialPreset, setSocialPreset] = useState('instagram');
  const isDarkBg = isDark;
  const panelCls = isDarkBg ? 'bg-[#121A1D] border-[#212E33]' : 'bg-white border-slate-200 shadow-sm';

  useEffect(() => {
    if (!file) { setSrc(''); setOutput(''); return; }
    let active = true;
    readFileAsDataURL(file).then(async (url) => {
      const img = await loadImageElement(url);
      if (active) { setSrc(url); setDims({ w: img.width, h: img.height }); setOutput(''); }
    }).catch(() => notify('This image could not be read by the browser.', 'error'));
    return () => { active = false; };
  }, [file, notify]);

  const download = (data = output, name = `pixelkit-${id}.png`) => {
    if (!data) return;
    triggerDownload(data, name);
    notify('Your image is ready.');
  };
  const render = useCallback(async () => {
    if (!src || id === 'metadata' || id === 'base64' || id === 'colorpicker') return;
    setWorking(true);
    try {
      if (id === 'merger') {
        if (mergeFiles.length < 2) throw new Error('Choose at least two images to merge.');
        const images = await Promise.all(mergeFiles.map(async (item) => loadImageElement(await readFileAsDataURL(item))));
        const canvas = document.createElement('canvas');
        canvas.width = images.reduce((sum, image) => sum + image.width, 0) + mergeGap * (images.length - 1);
        canvas.height = Math.max(...images.map((image) => image.height));
        const ctx = canvas.getContext('2d');
        let x = 0;
        images.forEach((image) => { ctx.drawImage(image, x, (canvas.height - image.height) / 2); x += image.width + mergeGap; });
        setOutput(canvas.toDataURL('image/png'));
        return;
      }
      const img = await loadImageElement(src);
      let w = img.width, h = img.height;
      if (id === 'social') {
        const sizes = { instagram: [1080, 1080], youtube: [1280, 720], facebook: [1200, 630], linkedin: [1200, 627] };
        [w, h] = sizes[socialPreset];
      }
      if (id === 'rotator' && Math.abs(angle % 180) === 90) [w, h] = [h, w];
      const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: id === 'bgremover' });
      if (id === 'rounded') { ctx.beginPath(); ctx.roundRect(0, 0, w, h, Math.min(size, w / 2, h / 2)); ctx.clip(); }
      if (id === 'rotator') { ctx.translate(w / 2, h / 2); ctx.rotate(angle * Math.PI / 180); ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1); ctx.drawImage(img, -img.width / 2, -img.height / 2); }
      else {
        if (id === 'meme') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
        if (id === 'bgremover') {
          ctx.drawImage(img, 0, 0, w, h);
          const image = ctx.getImageData(0, 0, w, h), d = image.data;
          const ref = [0, 1, 2].map((c) => Math.round((d[c] + d[(w - 1) * 4 + c] + d[((h - 1) * w) * 4 + c] + d[(h * w - 1) * 4 + c]) / 4));
          for (let p = 0; p < d.length; p += 4) if (Math.max(Math.abs(d[p]-ref[0]), Math.abs(d[p+1]-ref[1]), Math.abs(d[p+2]-ref[2])) < tolerance) d[p+3] = 0;
          ctx.putImageData(image, 0, 0);
        } else {
          const preset = filterMode === 'blur' ? 'blur(4px)' : 'none';
          ctx.filter = id === 'filters' ? preset : 'none';
          if (id === 'social') {
            const scale = Math.min(w / img.width, h / img.height);
            const drawW = img.width * scale, drawH = img.height * scale;
            ctx.drawImage(img, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
          } else ctx.drawImage(img, 0, 0, w, h);
          ctx.filter = 'none';
          if (id === 'filters') {
            const pixels = ctx.getImageData(0, 0, w, h);
            const data = pixels.data;
            const brightness = Number(value || 100) / 100;
            const contrast = Number(size || 100) / 100;
            const saturation = Number(tolerance || 100) / 100;
            for (let p = 0; p < data.length; p += 4) {
              let r = ((data[p] / 255 - .5) * contrast + .5) * 255 * brightness;
              let g = ((data[p + 1] / 255 - .5) * contrast + .5) * 255 * brightness;
              let b = ((data[p + 2] / 255 - .5) * contrast + .5) * 255 * brightness;
              const gray = .2126 * r + .7152 * g + .0722 * b;
              r = gray + (r - gray) * saturation;
              g = gray + (g - gray) * saturation;
              b = gray + (b - gray) * saturation;
              if (filterMode === 'grayscale') r = g = b = gray;
              if (filterMode === 'sepia') {
                const oldR = r, oldG = g, oldB = b;
                r = .393 * oldR + .769 * oldG + .189 * oldB;
                g = .349 * oldR + .686 * oldG + .168 * oldB;
                b = .272 * oldR + .534 * oldG + .131 * oldB;
              }
              data[p] = Math.max(0, Math.min(255, r));
              data[p + 1] = Math.max(0, Math.min(255, g));
              data[p + 2] = Math.max(0, Math.min(255, b));
            }
            ctx.putImageData(pixels, 0, 0);
          }
        }
        if (id === 'watermark' || id === 'meme') {
          const text = value || (id === 'meme' ? 'YOUR MEME HERE' : '© Your watermark');
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 ${Math.max(22, Math.round(w * size / 1000))}px Arial`;
          if (id === 'meme') {
            ctx.lineWidth = Math.max(3, w / 180); ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff';
            [[text, h * .1], [memeBottom, h * .9]].forEach(([caption, y]) => { ctx.strokeText(caption.toUpperCase(), w / 2, y, w * .92); ctx.fillText(caption.toUpperCase(), w / 2, y, w * .92); });
          } else {
            ctx.fillStyle = color; ctx.globalAlpha = watermarkOpacity / 100;
            const y = watermarkPosition === 'top' ? h * .08 : watermarkPosition === 'middle' ? h * .5 : h * .92;
            ctx.fillText(text, w / 2, y, w * .9); ctx.globalAlpha = 1;
          }
        }
      }
      setOutput(canvas.toDataURL(id === 'rounded' || id === 'bgremover' ? 'image/png' : 'image/jpeg', quality / 100));
    } catch { notify('Could not process this image. Try a smaller file.', 'error'); }
    finally { setWorking(false); }
  }, [src, id, angle, size, value, tolerance, color, quality, notify, mergeFiles, mergeGap, filterMode, flipX, flipY, watermarkOpacity, watermarkPosition, memeBottom, socialPreset]);

  const addMergeFiles = (files) => {
    const selected = Array.from(files || []);
    if (selected.length < 2 || selected.length > 10) { notify('Choose between 2 and 10 images to merge.', 'error'); return; }
    if (selected.some((item) => !item.type.startsWith('image/')) || selected.reduce((sum, item) => sum + item.size, 0) > 40 * 1024 * 1024) {
      notify('Choose supported images with a combined size below 40 MB.', 'error'); return;
    }
    setMergeFiles(selected);
    setFile(selected[0]);
  };

  const encode = async () => { if (!file) return; const data = await readFileAsDataURL(file); setBase64(data); };
  const splitDownload = async () => {
    if (!src) return;
    setWorking(true);
    try {
      const img = await loadImageElement(src);
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      for (let y=0; y<rows; y++) for (let x=0; x<cols; x++) {
        const canvas=document.createElement('canvas'); canvas.width=Math.ceil(img.width/cols); canvas.height=Math.ceil(img.height/rows);
        canvas.getContext('2d').drawImage(img, x*img.width/cols, y*img.height/rows, img.width/cols, img.height/rows, 0, 0, canvas.width, canvas.height);
        zip.file(`tile-${y+1}-${x+1}.png`, (await new Promise(r=>canvas.toBlob(r,'image/png'))));
      }
      const blob=await zip.generateAsync({type:'blob'}); const url=URL.createObjectURL(blob); triggerDownload(url,'pixelkit-split-images.zip'); setTimeout(()=>URL.revokeObjectURL(url),1000); notify('Image tiles downloaded.');
    } catch { notify('Could not split this image.', 'error'); } finally { setWorking(false); }
  };
  const pickColor = (e) => {
    const img = e.currentTarget, rect=img.getBoundingClientRect(), x=Math.max(0,Math.min(dims.w-1,Math.floor((e.clientX-rect.left)/rect.width*dims.w))), y=Math.max(0,Math.min(dims.h-1,Math.floor((e.clientY-rect.top)/rect.height*dims.h)));
    const c=document.createElement('canvas'); c.width=dims.w; c.height=dims.h; const ctx=c.getContext('2d'); ctx.drawImage(img,0,0,dims.w,dims.h); const d=ctx.getImageData(x,y,1,1).data; const hex='#'+[...d].slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join(''); setPicked(hex);
  };
  const pickedRgb = picked ? picked.match(/[\da-f]{2}/gi).map((valuePart) => parseInt(valuePart, 16)) : [];
  const pickedHsl = (() => {
    if (!pickedRgb.length) return '';
    const [r0,g0,b0]=pickedRgb.map((part)=>part/255); const max=Math.max(r0,g0,b0), min=Math.min(r0,g0,b0); let h=0; const l=(max+min)/2; let s=0;
    if(max!==min){const d=max-min;s=l>.5?d/(2-max-min):d/(max+min);if(max===r0)h=(g0-b0)/d+(g0<b0?6:0);else if(max===g0)h=(b0-r0)/d+2;else h=(r0-g0)/d+4;h*=60;}
    return `hsl(${Math.round(h)}, ${Math.round(s*100)}%, ${Math.round(l*100)}%)`;
  })();
  const copy = async (text) => { try { await navigator.clipboard.writeText(text); notify('Copied to clipboard.'); } catch { notify('Clipboard access is unavailable in this browser.', 'error'); } };

  return <div className="space-y-5">
    <div><p className={`text-xs font-bold uppercase tracking-widest ${isDark?'text-emerald-400':'text-blue-600'}`}>PixelKit utility</p><h1 className="mt-1 text-3xl font-extrabold">{tool.name}</h1><p className={`mt-1 text-sm ${isDark?'text-slate-400':'text-slate-500'}`}>{id==='bgremover'?'Remove a uniform solid-color backdrop locally. This is not AI subject detection.':tool.desc}</p></div>
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <section className={`rounded-2xl border p-4 sm:p-5 ${panelCls}`}>
        {!src ? (id === 'merger' ? <div className="rounded-2xl border-2 border-dashed p-8 text-center"><button onClick={() => mergeInputRef.current?.click()} className="rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white">Choose images to merge</button><p className="mt-2 text-xs text-slate-500">Select at least two images. They will be combined side by side.</p></div> : <Dropzone onFile={(f)=>setFile(f)} isDark={isDark} notify={notify} title={`Choose an image for ${tool.name.toLowerCase()}`} />) : <>
          <div className="flex min-h-72 items-center justify-center rounded-xl p-3" style={checkerboardStyle(isDark)}>
            <img onClick={id==='colorpicker'?pickColor:undefined} src={output||src} alt={`${tool.name} preview`} className={`max-h-[520px] max-w-full rounded-lg object-contain ${id==='colorpicker'?'cursor-crosshair':''}`} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs"><span className="truncate font-semibold">{file?.name}</span><span className="font-mono text-slate-500">{dims.w} × {dims.h} · {formatBytes(file?.size||0)}</span></div>
        </>}
      </section>
      <section className={`space-y-4 rounded-2xl border p-5 ${panelCls}`}>
        <h2 className="text-sm font-bold">{id==='metadata'?'Image details':'Settings'}</h2>
        {id==='merger'&&<><input ref={mergeInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(event) => { addMergeFiles(event.target.files); event.target.value = ''; }} /><button onClick={() => mergeInputRef.current?.click()} className="w-full rounded-xl border px-3 py-2 text-xs font-semibold">{mergeFiles.length ? `Choose images (${mergeFiles.length} selected)` : 'Choose at least two images'}</button><label className="block text-xs text-slate-500">Gap between images: {mergeGap}px<input aria-label="Merge image gap" type="range" min="0" max="200" value={mergeGap} onChange={(event) => setMergeGap(+event.target.value)} className="mt-2 w-full accent-emerald-500"/></label>{mergeFiles.length > 0 && <p className="text-xs text-slate-500">{mergeFiles.map((item) => item.name).join(', ')}</p>}</>}
        {id==='metadata' && file && <dl className="space-y-2 text-xs">{[['File name',file.name],['Format',file.type||'Unknown'],['File size',formatBytes(file.size)],['Dimensions',`${dims.w} × ${dims.h} px`],['Aspect ratio',(dims.w/dims.h).toFixed(3)],['Last modified',new Date(file.lastModified).toLocaleString()]].map(([a,b])=><div key={a} className="flex justify-between gap-3 border-b border-slate-500/10 pb-2"><dt className="text-slate-500">{a}</dt><dd className="text-right font-semibold">{b}</dd></div>)}</dl>}
        {id==='base64' && <><button onClick={encode} disabled={!file} className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-40">Encode image</button>{base64&&<><textarea readOnly value={base64} className="h-28 w-full rounded-xl border border-slate-500/20 bg-transparent p-2 text-[10px]"/><button onClick={()=>copy(base64)} className="w-full rounded-xl border px-3 py-2 text-xs font-semibold">Copy data URL</button><a download="pixelkit-image.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(base64)}`} className="block text-center text-xs font-semibold text-emerald-500">Download as text</a></>}</>}
        {id==='colorpicker' && src && <><p className="text-xs text-slate-500">Click a pixel in the image preview.</p>{picked&&<div className="space-y-2"><button onClick={()=>copy(picked)} className="flex w-full items-center gap-3 rounded-xl border p-3 text-sm font-mono"><i className="h-8 w-8 rounded-lg border" style={{background:picked}}/>{picked}<span className="ml-auto text-xs font-sans">Copy</span></button><p className="text-xs font-mono text-slate-500">rgb({pickedRgb.join(', ')}) · {pickedHsl}</p></div>}</>}
        {id==='splitter'&&<div className="grid grid-cols-2 gap-3">{[['Rows',rows,setRows],['Columns',cols,setCols]].map(([label,val,set])=><label key={label} className="text-xs text-slate-500">{label}<input type="number" min="1" max="10" value={val} onChange={e=>set(Math.max(1,Math.min(10,Number(e.target.value))))} className="mt-1 w-full rounded-lg border border-slate-500/20 bg-transparent p-2 text-sm text-current"/></label>)}</div>}
        {id==='rotator'&&<><label className="block text-xs text-slate-500">Rotation: {angle}°<input type="range" min="-180" max="180" value={angle} onChange={e=>setAngle(+e.target.value)} className="mt-2 w-full accent-emerald-500"/></label><div className="grid grid-cols-2 gap-2"><button onClick={()=>setFlipX(v=>!v)} className={`rounded-lg border px-2 py-2 text-xs ${flipX?'border-emerald-500 text-emerald-500':''}`}>Flip horizontal</button><button onClick={()=>setFlipY(v=>!v)} className={`rounded-lg border px-2 py-2 text-xs ${flipY?'border-emerald-500 text-emerald-500':''}`}>Flip vertical</button></div></>}
        {id==='rounded'&&<label className="block text-xs text-slate-500">Corner radius: {size}px<input type="range" min="0" max="300" value={size} onChange={e=>setSize(+e.target.value)} className="mt-2 w-full accent-emerald-500"/></label>}
        {id==='filters'&&<div className="space-y-3"><label className="block text-xs text-slate-500">Filter preset<select value={filterMode} onChange={e=>setFilterMode(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-500/20 bg-transparent p-2 text-current"><option value="none">Original</option><option value="grayscale">Grayscale</option><option value="sepia">Sepia</option><option value="blur">Blur</option></select></label>{[['Brightness',value||100,setValue,20,200],['Contrast',size,setSize,20,200],['Saturation',tolerance,setTolerance,0,200]].map(([label,val,set,min,max])=><label key={label} className="block text-xs text-slate-500">{label}: {val}<input type="range" min={min} max={max} value={val} onChange={e=>set(e.target.value)} className="mt-1 w-full accent-emerald-500"/></label>)}</div>}
        {['watermark','meme'].includes(id)&&<><label className="block text-xs text-slate-500">{id==='meme'?'Top text':'Text'}<input value={value} onChange={e=>setValue(e.target.value)} placeholder={id==='meme'?'TOP TEXT':'Your watermark'} className="mt-1 w-full rounded-lg border border-slate-500/20 bg-transparent p-2.5 text-sm text-current"/></label>{id==='meme'&&<label className="block text-xs text-slate-500">Bottom text<input value={memeBottom} onChange={e=>setMemeBottom(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-500/20 bg-transparent p-2.5 text-sm text-current"/></label>}<label className="block text-xs text-slate-500">Text size<input type="range" min="24" max="120" value={size} onChange={e=>setSize(+e.target.value)} className="mt-2 w-full accent-emerald-500"/></label>{id==='watermark'&&<><label className="flex items-center justify-between text-xs text-slate-500">Text color<input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label><label className="block text-xs text-slate-500">Opacity: {watermarkOpacity}%<input type="range" min="10" max="100" value={watermarkOpacity} onChange={e=>setWatermarkOpacity(+e.target.value)} className="mt-2 w-full accent-emerald-500"/></label><label className="block text-xs text-slate-500">Position<select value={watermarkPosition} onChange={e=>setWatermarkPosition(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-500/20 bg-transparent p-2 text-current"><option value="top">Top</option><option value="middle">Middle</option><option value="bottom">Bottom</option></select></label></>}</>}
        {id==='bgremover'&&<><p className="rounded-xl bg-amber-500/10 p-3 text-xs leading-5 text-amber-500">This removes pixels close to the average corner color. It works best on flat, uniform backgrounds and can affect similar colors in the subject.</p><label className="block text-xs text-slate-500">Color tolerance: {tolerance}<input type="range" min="5" max="100" value={tolerance} onChange={e=>setTolerance(+e.target.value)} className="mt-2 w-full accent-emerald-500"/></label></>}
        {id==='social'&&<label className="block text-xs text-slate-500">Post preset<select value={socialPreset} onChange={e=>setSocialPreset(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-500/20 bg-transparent p-2 text-current"><option value="instagram">Instagram · 1080 × 1080</option><option value="youtube">YouTube · 1280 × 720</option><option value="facebook">Facebook · 1200 × 630</option><option value="linkedin">LinkedIn · 1200 × 627</option></select></label>}
        {id!=='metadata'&&id!=='base64'&&id!=='colorpicker'&&<><label className="block text-xs text-slate-500">JPEG quality: {quality}%<input type="range" min="1" max="100" value={quality} onChange={e=>setQuality(+e.target.value)} className="mt-2 w-full accent-emerald-500"/></label>{id==='splitter'?<button onClick={splitDownload} disabled={!src||working} className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white disabled:opacity-40">{working?'Preparing tiles…':'Split & download ZIP'}</button>:<button onClick={render} disabled={!src||working||(id==='merger'&&mergeFiles.length<2)} className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white disabled:opacity-40">{working?'Processing…':id==='merger'?'Merge images':'Apply changes'}</button>}{output&&<button onClick={()=>download(output,`pixelkit-${id}.${['rounded','bgremover','merger'].includes(id)?'png':'jpg'}`)} className="w-full rounded-xl border px-4 py-2.5 text-xs font-bold">Download image</button>}</>}
        {file&&<button onClick={()=>{setFile(null);setSrc('');setOutput('');setBase64('');setMergeFiles([]);}} className="w-full rounded-xl border border-slate-500/20 px-3 py-2 text-xs font-semibold">Choose another image</button>}
        <p className="text-[10px] leading-4 text-slate-500">Your image is processed locally in this browser and is never uploaded.</p>
      </section>
    </div>
  </div>;
}

// --- Main App Shell with Persistent Sidebar ---
export default function App() {
  const [isDark, setIsDark] = useState(() => {
    try { return localStorage.getItem('pixelkit-theme') !== 'light'; } catch { return true; }
  });
  const [activeTool, setActiveTool] = useState(() => {
    const requested = window.location.hash.slice(1);
    return ['home', 'tools', ...TOOLS_LIST.map((tool) => tool.id)].includes(requested) ? requested || 'home' : 'home';
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sharedFile, setSharedFile] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    try { localStorage.setItem('pixelkit-theme', isDark ? 'dark' : 'light'); } catch {}
  }, [isDark]);

  useEffect(() => {
    const syncRoute = () => {
      const requested = window.location.hash.slice(1) || 'home';
      if (['home', 'tools', ...TOOLS_LIST.map((tool) => tool.id)].includes(requested)) {
        setActiveTool(requested);
        setMobileOpen(false);
      }
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const notify = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((p) => [...p, { id, message, type }]);
    setTimeout(() => setToasts((p) => p.filter((t) => t.id !== id)), 3200);
  }, []);

  const filteredTools = useMemo(() => TOOLS_LIST.filter((t) => {
    if (category !== 'All' && t.category !== category) return false;
    if (search.trim() && !`${t.name} ${t.desc} ${t.category}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [category, search]);

  const openView = (id) => {
    setActiveTool(id);
    setMobileOpen(false);
    try { localStorage.setItem('pixelkit-recent', JSON.stringify([id, ...JSON.parse(localStorage.getItem('pixelkit-recent') || '[]').filter((item) => item !== id)].slice(0, 6))); } catch {}
    window.location.hash = id === 'home' ? '' : id;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const sidebarCls = isDark ? 'bg-[#0C1214] border-[#1D292E]' : 'bg-white border-slate-200';

  return (
    <div className={`min-h-screen flex font-sans transition-colors duration-200 ${isDark ? 'bg-[#080D0E] text-slate-100' : 'bg-[#F4F6F9] text-slate-900'}`}>
      {/* Mobile Header */}
      <div className={`lg:hidden fixed top-0 left-0 right-0 h-14 z-30 px-4 border-b flex items-center justify-between ${sidebarCls}`}>
        <div className="flex items-center gap-2 font-extrabold text-sm">
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-white ${isDark ? 'bg-emerald-500' : 'bg-blue-600'}`}><ImageIcon className="w-4 h-4" /></div>
          PixelKit
        </div>
        <div className="flex items-center gap-2">
          <button aria-label="Toggle color theme" onClick={() => setIsDark((d) => !d)} className="p-2 rounded-lg border border-transparent hover:bg-slate-500/10">
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
          <button onClick={() => setMobileOpen((m) => !m)} className="p-2 rounded-lg border border-transparent hover:bg-slate-500/10">
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Sidebar */}
      <aside className={`fixed lg:sticky top-0 left-0 h-screen w-56 shrink-0 z-40 border-r flex flex-col justify-between p-4 transition-transform lg:translate-x-0 ${sidebarCls} ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-1 pt-1">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-md ${isDark ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'bg-blue-600 text-white'}`}>
              <ImageIcon className="w-5 h-5" />
            </div>
            <div className={`leading-tight ${isDark ? 'text-slate-100' : 'text-[#17212b]'}`}>
              <div className="font-extrabold text-sm">PixelKit</div>
              <div className={`text-[11px] font-semibold ${isDark ? 'text-emerald-400' : 'text-blue-600'}`}>Image Utility Studio</div>
            </div>
          </div>

          <nav className="space-y-1.5">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTool === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => openView(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                    isActive
                      ? isDark
                        ? 'bg-gradient-to-r from-emerald-600/35 to-emerald-500/10 border border-emerald-500/40 text-white'
                        : 'bg-blue-50 border border-blue-200 text-blue-700'
                      : isDark
                      ? 'text-slate-400 hover:bg-white/5 hover:text-slate-200 border border-transparent'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
                  }`}
                  style={!isDark ? { color: isActive ? '#1e3a8a' : '#334155' } : undefined}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? (isDark ? 'text-emerald-400' : 'text-blue-600') : ''}`} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold leading-none">{item.name}</div>
                    <div className={`text-[10px] mt-1 truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{item.sub}</div>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3">
          <div className={`p-3.5 rounded-2xl border space-y-1 ${isDark ? 'bg-[#121A1D] border-[#212E33]' : 'bg-slate-50 border-slate-200'}`}>
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Lock className={`w-3.5 h-3.5 ${isDark ? 'text-emerald-400' : 'text-blue-600'}`} />
              <span className={isDark ? 'text-emerald-400' : 'text-blue-600'}>100% Private</span>
            </div>
            <p className={`text-[11px] leading-snug ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Your images never leave your device.</p>
          </div>

          <button
            onClick={() => setIsDark((d) => !d)}
            style={!isDark ? { backgroundColor: '#ffffff', color: '#17212b' } : undefined}
            className={`w-full px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between transition ${isDark ? 'bg-[#121A1D] border-[#212E33] hover:border-slate-600' : 'bg-white border-slate-200 hover:border-slate-300'}`}
          >
            <span className="flex items-center gap-2">
              {isDark ? <Moon className="w-3.5 h-3.5 text-emerald-400" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
              {isDark ? 'Dark Emerald' : 'Clean Light'}
            </span>
            <span className={`text-[10px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>SWITCH</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className={`flex-1 min-w-0 ${activeTool === 'home' ? '' : 'pt-16 lg:pt-0'}`}>
        <div className={activeTool === 'home' ? 'w-full' : 'max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8'}>
          {activeTool === 'home' && (
            <div className={`home-page ${isDark ? "theme-dark" : "theme-light"}`}>
              <section className="home-hero">
                <div className="home-hero-inner">
                  <div className="home-copy">
                    <div className="privacy-pill"><ShieldCheck className="h-3.5 w-3.5" />Private by design &middot; processed on your device</div>
                    <h1>Your images.<br/><span>Your creativity.</span><br/>One powerful toolkit.</h1>
                    <p>Compress, resize, convert, crop and fine-tune your images with fast browser-based tools. No account. No uploads. Just drop in and get to work.</p>
                    <div className="home-actions">
                      <button onClick={() => openView('compressor')} className="home-primary"><Upload className="h-4 w-4"/>Start editing<ArrowRight className="h-4 w-4"/></button>
                      <button onClick={() => openView('tools')} className="home-secondary">Explore all tools</button>
                    </div>
                    <div className="home-trust"><span><Check/>No account required</span><span><Check/>Instant downloads</span><span><Check/>Files stay local</span></div>
                  </div>
                  <div className="studio-preview">
                    <div className="studio-chrome"><div className="window-dots"><i/><i/><i/></div><span>PIXELKIT &middot; STUDIO</span></div>
                    <div className="studio-art"><img src="./hero-arches.webp" alt="Sunlit desert arches in the PixelKit image preview"/><span className="preview-label"><ImageIcon/>Image preview</span><span className="export-label"><Download/>Ready to export <ArrowRight/></span></div>
                    <div className="preview-tools"><button onClick={() => openView('compressor')}><Minimize2/><span>Compress</span><i/></button><button onClick={() => openView('resizer')}><Maximize2/><span>Resize</span><i/></button><button onClick={() => openView('converter')}><RefreshCw/><span>Convert</span><i/></button></div>
                  </div>
                </div>
              </section>
              <section className="home-more">
                <div className="featured-heading"><h2>Featured Tools</h2><button onClick={() => openView('tools')}>View all <ArrowRight className="h-4 w-4"/></button></div>
                <div className="featured-grid">{['compressor','converter','cropper','bgremover','filters','merger'].map((id)=>{const t=TOOLS_LIST.find((item)=>item.id===id);const Icon=t.icon;return <button key={t.id} onClick={()=>openView(t.id)} className="featured-card"><span className="featured-icon"><Icon/></span><span className="featured-copy"><strong>{t.name}</strong><small>{t.desc.split('.')[0]}</small></span><span className="featured-arrow"><ArrowRight/></span><span className="featured-formats">{['JPG','PNG','WEBP'].map((format)=><i key={format}>{format}</i>)}</span><span className="featured-local"><ShieldCheck/> Local</span></button>})}</div>
              </section>
              <footer className="home-footer"><span>© {new Date().getFullYear()} PixelKit</span><span>Your images stay in this browser.</span></footer>
            </div>
          )}
          {(activeTool === 'compressor' || activeTool === 'converter' || activeTool === 'resizer') && (
            <CompressorView mode={activeTool} file={sharedFile} setFile={setSharedFile} isDark={isDark} notify={notify} />
          )}
          {activeTool === 'cropper' && (
            <CropperView file={sharedFile} setFile={setSharedFile} isDark={isDark} notify={notify} />
          )}
          {activeTool === 'editor' && (
            <EditorView file={sharedFile} setFile={setSharedFile} isDark={isDark} notify={notify} />
          )}
          {TOOLS_LIST.some((item) => item.id === activeTool && !['compressor', 'converter', 'cropper', 'resizer', 'editor'].includes(item.id)) && (
            <UtilityView key={activeTool} id={activeTool} file={sharedFile} setFile={setSharedFile} isDark={isDark} notify={notify} />
          )}
          {activeTool === 'tools' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">All Image Tools</h1>
                  <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>17 client-side utilities powered by your browser.</p>
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tools..." className={`pl-9 pr-3 py-2 rounded-xl border text-xs outline-none ${isDark ? 'bg-[#121A1D] border-[#212E33]' : 'bg-white border-slate-200'}`} />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCategory(c)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${
                      category === c
                        ? isDark ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-blue-600 border-blue-600 text-white'
                        : isDark ? 'bg-[#121A1D] border-[#212E33] text-slate-300' : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredTools.map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => openView(t.id)}
                      className={`text-left p-5 rounded-2xl border transition hover:-translate-y-0.5 ${isDark ? 'bg-[#121A1D] border-[#212E33] hover:border-emerald-500/60' : 'bg-white border-slate-200 hover:border-blue-400 shadow-sm'}`}
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${isDark ? 'bg-emerald-500/15 text-emerald-400' : 'bg-blue-50 text-blue-600'}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className={`text-[10px] font-mono font-bold uppercase ${isDark ? 'text-emerald-400' : 'text-blue-600'}`}>{t.category}</span>
                      <h3 className="font-bold text-sm mt-0.5">{t.name}</h3>
                      <p className={`text-xs mt-1 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{t.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>

      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />
    </div>
  );
}

