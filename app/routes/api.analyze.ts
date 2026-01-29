import type { Route } from "./+types/api.analyze";
import { analyzeFoodPackage, isVisionConfigured, type CheckMode } from "~/lib/vision.server";

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const formData = await request.formData();
    const imageData = formData.get("image") as string;
    const mode = (formData.get("mode") as CheckMode) || 'vegetarian';

    if (!imageData) {
      return Response.json(
        { error: "No image data provided" },
        { status: 400 }
      );
    }

    // Check if Vision API is configured
    if (!isVisionConfigured()) {
      return Response.json({
        success: false,
        error: "AI Vision not configured. Please add OPENAI_API_KEY to environment variables.",
        needsConfig: true,
      });
    }

    // Analyze the food package with the specified mode
    const result = await analyzeFoodPackage(imageData, mode);

    return Response.json(result);
  } catch (error) {
    console.error("Analyze API Error:", error);
    return Response.json(
      { error: "Failed to analyze image", success: false },
      { status: 500 }
    );
  }
}
