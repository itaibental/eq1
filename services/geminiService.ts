import { GoogleGenAI, Type } from "@google/genai";
import { AIPresetResponse } from "../types";

const initGenAI = () => {
  if (!process.env.API_KEY) {
    console.warn("API_KEY not found in environment variables");
    return null;
  }
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export const generateEQPreset = async (userPrompt: string): Promise<AIPresetResponse | null> => {
  const ai = initGenAI();
  if (!ai) return null;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Create an audio equalizer preset based on this description: "${userPrompt}". 
      The equalizer has 10 bands.
      Return the gain values (dB, -12 to +12) for each band.
      Also return:
      - reverb wet amount (0.0 to 1.0)
      - distortion amount (0 to 100)
      - pitch/speed factor (0.5 to 2.0, where 1.0 is normal)
      - compressor threshold (-60 to 0 dB, usually -20 for light, -40 for heavy)
      - compressor ratio (1 to 20, usually 2 to 4 for music, 8+ for limiting)
      
      Give it a creative name and short description in Hebrew.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            bands: {
              type: Type.ARRAY,
              items: { type: Type.NUMBER },
              description: "Array of exactly 10 gain values in dB."
            },
            reverb: { type: Type.NUMBER },
            distortion: { type: Type.NUMBER },
            pitch: { type: Type.NUMBER },
            compressorThreshold: { type: Type.NUMBER },
            compressorRatio: { type: Type.NUMBER }
          },
          required: ["name", "description", "bands", "reverb", "distortion", "pitch", "compressorThreshold", "compressorRatio"]
        }
      }
    });

    const json = JSON.parse(response.text || '{}');
    return json as AIPresetResponse;
  } catch (error) {
    console.error("Gemini API Error:", error);
    return null;
  }
};
