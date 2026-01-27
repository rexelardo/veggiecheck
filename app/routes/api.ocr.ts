import type { Route } from "./+types/api.ocr";
import { extractTextFromImage, isGoogleCloudConfigured } from "~/lib/ocr.server";
import { checkIngredients } from "~/lib/ingredients";

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const formData = await request.formData();
    const imageData = formData.get("image") as string;

    if (!imageData) {
      return Response.json(
        { error: "No image data provided" },
        { status: 400 }
      );
    }

    // Check if Google Cloud is configured
    if (!isGoogleCloudConfigured()) {
      // Return a message that OCR will happen client-side
      return Response.json({
        useClientOCR: true,
        message: "Using client-side OCR (Tesseract.js)",
      });
    }

    // Use Google Cloud Vision OCR
    const ocrResult = await extractTextFromImage(imageData);

    if (!ocrResult.success) {
      return Response.json(
        { error: ocrResult.error || "Failed to extract text from image" },
        { status: 400 }
      );
    }

    // Check if the extracted text contains ingredients
    const ingredientCheck = checkIngredients(ocrResult.text);

    return Response.json({
      success: true,
      extractedText: ocrResult.text,
      ocrConfidence: ocrResult.confidence,
      ingredientCheck,
    });
  } catch (error) {
    console.error("OCR API Error:", error);
    return Response.json(
      { error: "Failed to process image" },
      { status: 500 }
    );
  }
}
