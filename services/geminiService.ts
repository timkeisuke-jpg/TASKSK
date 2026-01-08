import { GoogleGenAI, Type } from "@google/genai";
import { Task } from "../types";

// Always use the injected API key
const getClient = () => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        throw new Error("API Key is missing.");
    }
    return new GoogleGenAI({ apiKey });
};

export const suggestSubtasks = async (taskTitle: string, context: string): Promise<string[]> => {
  try {
    const ai = getClient();
    const prompt = `
      Task: "${taskTitle}"
      Context: "${context}"
      Objective: Decompose this task into 3-6 concrete, actionable subtasks in Japanese.
      Make them concise.
      Return strictly a JSON array of strings.
    `;
    
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });
    return response.text ? JSON.parse(response.text) : [];
  } catch (error) {
    console.error("Gemini Error:", error);
    return [];
  }
};

export const suggestTaskIdeas = async (): Promise<string[]> => {
    try {
        const ai = getClient();
        const prompt = `
            Suggest 5 diverse, productive task titles for a user who wants to get things done.
            Mix of work, personal, and health. Japanese.
            Return JSON array of strings.
        `;
        const response = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: { type: Type.ARRAY, items: { type: Type.STRING } }
            }
        });
        return response.text ? JSON.parse(response.text) : ["メールの整理", "散歩に行く", "読書をする"];
    } catch {
        return ["タスクを追加する", "目標を立てる"];
    }
};

export const suggestHabitIdeas = async (): Promise<string[]> => {
    try {
        const ai = getClient();
        const prompt = `
            Suggest 5 good daily habits for productivity and health. Japanese.
            Short titles.
            Return JSON array of strings.
        `;
        const response = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: { type: Type.ARRAY, items: { type: Type.STRING } }
            }
        });
        return response.text ? JSON.parse(response.text) : ["水を飲む", "ストレッチ", "読書"];
    } catch {
        return ["運動する", "早起きする"];
    }
};

export const analyzeCategory = async (taskTitle: string, existingCategories: string[]): Promise<string> => {
    try {
        const ai = getClient();
        const prompt = `
            Task: "${taskTitle}"
            Existing Categories: ${JSON.stringify(existingCategories)}
            
            Objective: Select the best fit category from the existing list. 
            If none fit well, create a new short category name (max 6 chars, Japanese or English).
            
            Return JSON: { "category": "Name" }
        `;

        const response = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        category: { type: Type.STRING }
                    }
                }
            }
        });
        const result = response.text ? JSON.parse(response.text) : null;
        return result?.category || "Other";
    } catch (e) {
        console.error(e);
        return "Other";
    }
};

export const getAICoaching = async (tasks: Task[]): Promise<string> => {
  try {
    const ai = getClient();
    const completed = tasks.filter(t => t.completed).length;
    const total = tasks.length;
    
    const prompt = `Progress: ${completed}/${total} tasks completed today. Give a very short (max 40 chars), punchy, motivating coaching message in Japanese with exactly one emoji at the end.`;
    
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    return response.text || "今日も一歩ずつ進みましょう！✨";
  } catch {
    return "自分のペースで進めましょう。🌱";
  }
};

export const processVoiceCommand = async (transcript: string): Promise<{title: string, category: string}> => {
    try {
        const ai = getClient();
        const prompt = `
          Analyze this voice command: "${transcript}"
          Extract the core task title and suggest a category.
          Return JSON: { title: string, category: string }
        `;
        
        const response = await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        title: { type: Type.STRING },
                        category: { type: Type.STRING }
                    }
                }
            }
        });
        const result = response.text ? JSON.parse(response.text) : null;
        return result || { title: transcript, category: "Life" };
    } catch {
        return { title: transcript, category: "Life" };
    }
};