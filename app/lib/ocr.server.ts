import vision from '@google-cloud/vision';

// Initialize the client - will use GOOGLE_APPLICATION_CREDENTIALS env var
// or you can pass credentials directly
let client: InstanceType<typeof vision.ImageAnnotatorClient> | null = null;

function getClient() {
  if (!client) {
    // Check if we have credentials
    const credentials = process.env.GOOGLE_CLOUD_CREDENTIALS;
    if (credentials) {
      try {
        const parsed = JSON.parse(credentials);
        client = new vision.ImageAnnotatorClient({ credentials: parsed });
      } catch {
        // If not JSON, assume it's a file path
        client = new vision.ImageAnnotatorClient({
          keyFilename: credentials,
        });
      }
    } else {
      // Will use default credentials (GOOGLE_APPLICATION_CREDENTIALS)
      client = new vision.ImageAnnotatorClient();
    }
  }
  return client;
}

export interface OCRResult {
  success: boolean;
  text: string;
  confidence: number;
  error?: string;
}

/**
 * Extract text from an image using Google Cloud Vision OCR
 * @param imageData - Base64 encoded image data (without the data:image prefix)
 */
export async function extractTextFromImage(imageData: string): Promise<OCRResult> {
  try {
    const visionClient = getClient();
    
    // Remove data URL prefix if present
    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
    
    const [result] = await visionClient.textDetection({
      image: { content: base64Data },
    });
    
    const detections = result.textAnnotations;
    
    if (!detections || detections.length === 0) {
      return {
        success: false,
        text: '',
        confidence: 0,
        error: 'No text found in image. Please make sure the ingredients list is clearly visible.',
      };
    }
    
    // First annotation contains the full text
    const fullText = detections[0].description || '';
    
    // Calculate average confidence if available
    const fullTextAnnotation = result.fullTextAnnotation;
    let avgConfidence = 0.85; // Default confidence
    
    if (fullTextAnnotation?.pages) {
      const confidences: number[] = [];
      for (const page of fullTextAnnotation.pages) {
        for (const block of page.blocks || []) {
          if (block.confidence) {
            confidences.push(block.confidence);
          }
        }
      }
      if (confidences.length > 0) {
        avgConfidence = confidences.reduce((a, b) => a + b, 0) / confidences.length;
      }
    }
    
    return {
      success: true,
      text: fullText,
      confidence: avgConfidence,
    };
  } catch (error) {
    console.error('OCR Error:', error);
    return {
      success: false,
      text: '',
      confidence: 0,
      error: error instanceof Error ? error.message : 'Failed to process image',
    };
  }
}

/**
 * Fallback OCR using Tesseract.js (client-side, no API key needed)
 * This is used when Google Cloud credentials are not available
 */
export function isGoogleCloudConfigured(): boolean {
  return !!(
    process.env.GOOGLE_CLOUD_CREDENTIALS ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS
  );
}
