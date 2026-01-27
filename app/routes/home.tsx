import { useState, useCallback, useRef, useEffect } from 'react';
import { Leaf, Camera, Upload, X, Check, AlertTriangle, Loader2, RotateCcw, ImageIcon, HelpCircle, Info } from 'lucide-react';

export function meta() {
  return [
    { title: "VeggieCheck - Is It Vegetarian?" },
    { name: "description", content: "Snap a photo of any food package to instantly check if it's vegetarian" },
  ];
}

type AppState = 'idle' | 'capturing' | 'analyzing' | 'result';

interface AnalysisResult {
  success: boolean;
  isFood: boolean;
  productName?: string;
  isVegetarian?: boolean;
  confidence: 'high' | 'medium' | 'low';
  reasoning?: string;
  nonVegIngredients?: string[];
  warnings?: string[];
  error?: string;
  needsConfig?: boolean;
}

export default function Home() {
  const [state, setState] = useState<AppState>('idle');
  const [imageData, setImageData] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCameraSupported, setIsCameraSupported] = useState(true);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Check camera support
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setIsCameraSupported(false);
    }
  }, []);

  // Cleanup camera stream
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  }, []);

  // Start camera
  const startCamera = useCallback(async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setState('capturing');
    } catch (err) {
      console.error('Camera error:', err);
      setError('Could not access camera. Please check permissions or upload an image instead.');
      setIsCameraSupported(false);
    }
  }, []);

  // Analyze image with AI
  const analyzeImage = useCallback(async (dataUrl: string) => {
    setImageData(dataUrl);
    setState('analyzing');
    setError(null);
    
    try {
      const formData = new FormData();
      formData.append('image', dataUrl);
      
      const response = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
      });
      
      const data: AnalysisResult = await response.json();
      
      if (data.needsConfig) {
        setError('AI Vision not configured. Please add your OpenAI API key.');
        setState('idle');
        return;
      }
      
      setResult(data);
      setState('result');
    } catch (err) {
      console.error('Analysis error:', err);
      setError('Failed to analyze image. Please try again.');
      setState('idle');
    }
  }, []);

  // Capture photo from camera and analyze
  const captureAndAnalyze = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    
    stopCamera();
    analyzeImage(dataUrl);
  }, [stopCamera, analyzeImage]);

  // Handle file upload
  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      analyzeImage(dataUrl);
    };
    reader.onerror = () => {
      setError('Failed to read image file');
    };
    reader.readAsDataURL(file);
  }, [analyzeImage]);

  // Trigger file input click
  const triggerFileUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // Reset to start
  const reset = useCallback(() => {
    stopCamera();
    setImageData(null);
    setResult(null);
    setError(null);
    setState('idle');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [stopCamera]);

  // Cancel camera capture
  const cancelCapture = useCallback(() => {
    stopCamera();
    setState('idle');
  }, [stopCamera]);

  return (
    <div className="app-container">
      {/* Hidden elements */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        style={{ display: 'none' }}
        aria-label="Upload image"
      />

      {/* Header - shown in idle and result states */}
      {(state === 'idle' || state === 'result') && (
        <header className="header">
          <div className="logo-wrapper">
            <Leaf strokeWidth={2.5} />
          </div>
          <h1 className="app-title">
            Veggie<span>Check</span>
          </h1>
          <p className="app-subtitle">
            {state === 'idle' 
              ? 'Snap a photo of any food package' 
              : 'Scan complete'}
          </p>
        </header>
      )}

      {/* Main Content */}
      <main className="main-content">
        {/* Idle State - Show capture options */}
        {state === 'idle' && (
          <div className="capture-options">
            {isCameraSupported && (
              <button className="capture-button primary" onClick={startCamera}>
                <div className="capture-icon">
                  <Camera size={32} />
                </div>
                <span className="capture-label">Take Photo</span>
                <span className="capture-hint">Point at the food package</span>
              </button>
            )}
            
            <button 
              className="capture-button secondary" 
              onClick={triggerFileUpload}
            >
              <div className="capture-icon">
                <Upload size={32} />
              </div>
              <span className="capture-label">Upload Image</span>
              <span className="capture-hint">From your gallery</span>
            </button>
            
            {error && (
              <div className="error-message">
                <AlertTriangle size={16} />
                {error}
              </div>
            )}
          </div>
        )}

        {/* Camera Capture State */}
        {state === 'capturing' && (
          <div className="camera-view">
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              muted
              className="camera-video"
            />
            <div className="camera-overlay">
              <div className="scan-frame">
                <div className="corner top-left" />
                <div className="corner top-right" />
                <div className="corner bottom-left" />
                <div className="corner bottom-right" />
              </div>
              <p className="camera-hint">Position the food package inside the frame</p>
            </div>
            <div className="camera-controls">
              <button className="camera-btn cancel" onClick={cancelCapture} aria-label="Cancel">
                <X size={24} />
              </button>
              <button className="camera-btn capture" onClick={captureAndAnalyze} aria-label="Take photo">
                <div className="shutter" />
              </button>
              <button 
                className="camera-btn upload" 
                onClick={triggerFileUpload}
                aria-label="Upload instead"
              >
                <ImageIcon size={24} />
              </button>
            </div>
          </div>
        )}

        {/* Analyzing State */}
        {state === 'analyzing' && (
          <div className="analyzing-view">
            {imageData && (
              <div className="analyzing-image-container">
                <img src={imageData} alt="Analyzing" className="analyzing-image" />
                <div className="analyzing-overlay">
                  <div className="scan-line" />
                </div>
              </div>
            )}
            <div className="analyzing-status">
              <Loader2 size={24} className="spin" />
              <span>Analyzing food package...</span>
            </div>
          </div>
        )}

        {/* Result State */}
        {state === 'result' && result && (
          <div className="result-view">
            {imageData && (
              <div className="result-image-container">
                <img src={imageData} alt="Scanned product" className="result-image" />
              </div>
            )}
            
            <ResultCard result={result} />
            
            <button className="scan-again-btn" onClick={reset}>
              <Camera size={20} />
              Scan Another Product
            </button>
          </div>
        )}
      </main>

      {/* Footer */}
      {state === 'idle' && (
        <footer className="footer">
          <p>Made with 🥬 for plant-based folks everywhere</p>
        </footer>
      )}
    </div>
  );
}

function ResultCard({ result }: { result: AnalysisResult }) {
  // Determine result type
  const getResultType = () => {
    if (!result.isFood) return 'not-food';
    if (result.isVegetarian === null || result.isVegetarian === undefined) return 'uncertain';
    if (!result.isVegetarian) return 'not-vegetarian';
    if (result.warnings && result.warnings.length > 0) return 'uncertain';
    return 'vegetarian';
  };

  const resultType = getResultType();

  const getTitle = () => {
    switch (resultType) {
      case 'vegetarian':
        return "It's Vegetarian! ✓";
      case 'uncertain':
        return 'Likely Vegetarian';
      case 'not-vegetarian':
        return 'Not Vegetarian';
      case 'not-food':
        return 'Not a Food Product';
    }
  };

  const getSubtitle = () => {
    if (result.productName && result.isFood) {
      return result.productName;
    }
    switch (resultType) {
      case 'vegetarian':
        return 'No animal products detected';
      case 'uncertain':
        return 'Some ingredients need verification';
      case 'not-vegetarian':
        return 'Contains animal-derived ingredients';
      case 'not-food':
        return 'Please scan a food package';
    }
  };

  const getIcon = () => {
    switch (resultType) {
      case 'vegetarian':
        return <Check size={28} strokeWidth={3} />;
      case 'uncertain':
        return <AlertTriangle size={28} strokeWidth={2.5} />;
      case 'not-vegetarian':
        return <X size={28} strokeWidth={3} />;
      case 'not-food':
        return <HelpCircle size={28} strokeWidth={2.5} />;
    }
  };

  return (
    <article className="result-card" role="status" aria-live="polite">
      <header className={`result-header ${resultType}`}>
        <div className="result-icon" aria-hidden="true">
          {getIcon()}
        </div>
        <div>
          <h3 className="result-title">{getTitle()}</h3>
          <p className="result-subtitle">{getSubtitle()}</p>
        </div>
      </header>

      <div className="result-details">
        {/* Non-vegetarian ingredients */}
        {result.nonVegIngredients && result.nonVegIngredients.length > 0 && (
          <div className="detail-section">
            <h4 className="detail-label">Non-Vegetarian Ingredients</h4>
            <div className="ingredient-tags">
              {result.nonVegIngredients.map((item, idx) => (
                <span key={idx} className="ingredient-tag danger">
                  {item}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Warnings */}
        {result.warnings && result.warnings.length > 0 && (
          <div className="detail-section">
            <h4 className="detail-label">Needs Verification</h4>
            <div className="ingredient-tags">
              {result.warnings.map((item, idx) => (
                <span key={idx} className="ingredient-tag warning">
                  {item}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Reasoning */}
        {result.reasoning && (
          <div className="detail-section">
            <h4 className="detail-label">Analysis</h4>
            <p className="reasoning-text">{result.reasoning}</p>
          </div>
        )}

        {/* Confidence indicator */}
        <div className="confidence-indicator">
          <Info size={14} />
          <span>
            {result.confidence === 'high' && 'High confidence analysis'}
            {result.confidence === 'medium' && 'Medium confidence - some uncertainty'}
            {result.confidence === 'low' && 'Low confidence - please verify'}
          </span>
        </div>
      </div>
    </article>
  );
}
