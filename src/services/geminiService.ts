import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface HealthInsight {
  title: string;
  description: string;
  type: 'info' | 'warning' | 'success';
}

export async function getHealthInsights(metrics: any): Promise<HealthInsight[]> {
  const prompt = `Based on these health metrics: ${JSON.stringify(metrics)}, provide 3 short, actionable health insights. 
  Return exactly 3 insights.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              type: { 
                type: Type.STRING,
                enum: ['info', 'warning', 'success']
              }
            },
            required: ['title', 'description', 'type']
          }
        }
      }
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("Error fetching insights:", error);
    return [
      { title: "Stay Hydrated", description: "Remember to drink at least 8 glasses of water today.", type: "info" },
      { title: "Get Moving", description: "You're 2,000 steps away from your daily goal!", type: "success" },
      { title: "Sleep Quality", description: "Try to reduce screen time 1 hour before bed.", type: "warning" }
    ];
  }
}

export async function chatWithAI(message: string, history: { role: 'user' | 'model', parts: { text: string }[] }[]) {
  const contents = [...history, { role: 'user' as const, parts: [{ text: message }] }];
  
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents,
      config: {
        systemInstruction: "You are mHealth, a helpful and professional health assistant. Provide concise, evidence-based health information. Always advise consulting a doctor for medical emergencies.",
      },
    });

    return response.text || "I'm sorry, I couldn't generate a response.";
  } catch (error) {
    console.error("AI Chat error:", error);
    return "I am currently unable to process your request. Please try again later.";
  }
}
