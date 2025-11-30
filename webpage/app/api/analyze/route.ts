import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GEMINI_API_KEY not configured" }, { status: 500 });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite-preview-09-2025" });

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64Image = buffer.toString("base64");

    const prompt = `
      Analyze this prescription image. 
      Extract the following details in a structured JSON format:
      1. "medicine_name": Name of the medicine.
      2. "dosage": Dosage instructions (e.g., 1-0-1, 500mg).
      3. "instructions_translated": Translate the instructions to Gujarati.
      
      Return a list of objects, where each object represents one medicine.
      Example format:
      [
        { "medicine_name": "Paracetamol", "dosage": "500mg", "instructions_translated": "દિવસમાં બે વાર જમ્યા પછી" }
      ]
      Return ONLY valid JSON. Do not include markdown formatting like \`\`\`json.
    `;

    const result = await model.generateContent([
      prompt,
      {
        inlineData: {
          data: base64Image,
          mimeType: file.type,
        },
      },
    ]);

    const response = await result.response;
    const text = response.text();
    
    // Clean up markdown if present
    const cleanText = text.replace(/```json/g, "").replace(/```/g, "").trim();
    
    try {
      const jsonResponse = JSON.parse(cleanText);
      return NextResponse.json(jsonResponse);
    } catch (e) {
      console.error("JSON Parse Error:", text);
      return NextResponse.json({ error: "Failed to parse model response", raw: text }, { status: 500 });
    }

  } catch (error) {
    console.error("Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
