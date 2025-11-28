import { GoogleGenAI } from "@google/genai";

const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found in environment variables");
  }
  return new GoogleGenAI({ apiKey });
};

export const generateImageCaption = async (base64Image: string): Promise<string> => {
  try {
    const ai = getAiClient();
    // Use flash for efficient multimodal vision tasks
    const modelId = "gemini-2.5-flash"; 
    
    const prompt = "Analyze this stitched image collage. Provide a creative, engaging title for it (max 10 words) and a brief, witty description (max 2 sentences) describing the collection. Format as: Title: [Title]\n\n[Description]";

    const response = await ai.models.generateContent({
      model: modelId,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "image/png",
              data: base64Image.split(',')[1], // Remove 'data:image/png;base64,' prefix
            }
          },
          { text: prompt }
        ]
      }
    });

    return response.text || "Could not generate caption.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    if (error instanceof Error) {
        return `Error: ${error.message}. Please check your API key.`;
    }
    return "An unexpected error occurred while generating the caption.";
  }
};