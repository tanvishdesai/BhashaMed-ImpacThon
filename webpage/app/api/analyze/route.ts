import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";

// Helper function to clean JSON string
function cleanJsonString(text: string): string {
  return text.replace(/```json/g, "").replace(/```/g, "").trim();
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const language = (formData.get("language") as string) || "Gujarati"; // Default to Gujarati

    console.log(`Analyzing prescription. Target Language: ${language}`);

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const apiKeyPro = process.env.GEMINI_API_KEY_PRO;

    if (!apiKey) {
      return NextResponse.json({ error: "GEMINI_API_KEY not configured" }, { status: 500 });
    }
    if (!apiKeyPro) {
      return NextResponse.json({ error: "GEMINI_API_KEY_PRO not configured" }, { status: 500 });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const genAIPro = new GoogleGenerativeAI(apiKeyPro);

    // Define models for the council
    const modelFlash = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite-preview-09-2025" });
    const modelPro = genAIPro.getGenerativeModel({ model: "gemini-2.5-flash-lite-preview-09-2025" });

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64Image = buffer.toString("base64");
    const inlineData = {
      inlineData: {
        data: base64Image,
        mimeType: file.type,
      },
    };

    // Base prompt for extraction
    const basePrompt = `
      Analyze this prescription image. 
      Extract the following details in a structured JSON format:
      1. "medicine_name": Name of the medicine.
      2. "dosage": Dosage instructions (e.g., 1-0-1, 500mg).
      3. "instructions_translated": Translate the instructions to ${language}. Ensure the text is in the ${language} script.
      
      Return a list of objects, where each object represents one medicine.
      Return ONLY valid JSON.
    `;

    // Define the council members with slightly different roles/prompts to encourage diversity
    const councilMembers = [
      {
        name: "Agent_Flash_1",
        model: modelFlash,
        prompt: basePrompt + "\nFocus on accurately reading the medicine names, even if handwritten poorly."
      },
      {
        name: "Agent_Flash_2",
        model: modelFlash,
        prompt: basePrompt + "\nFocus on accurately extracting the numerical dosages and frequencies."
      },
      {
        name: "Agent_Pro_1",
        model: modelPro,
        prompt: basePrompt + "\nYou are a senior expert. Pay close attention to the overall context and handwriting nuances."
      }
    ];

    console.log("Starting Council of LLMs analysis (Sequential)...");

    const councilResults = [];

    // Run council members sequentially to avoid rate limits and track errors per key
    for (const member of councilMembers) {
      try {
        console.log(`Running ${member.name}...`);
        const result = await member.model.generateContent([member.prompt, inlineData]);
        const response = await result.response;
        councilResults.push({ name: member.name, output: cleanJsonString(response.text()), error: null });
      } catch (error: any) {
        const keyName = member.name.includes("Pro") ? "GEMINI_API_KEY_PRO" : "GEMINI_API_KEY";
        console.error(`Error from ${member.name} using ${keyName}:`, error);

        // If it's a quota/rate limit error, fail fast and tell the user
        if (String(error).includes("429") || String(error).includes("quota")) {
          return NextResponse.json({
            error: `Quota exceeded for ${keyName} (${member.name}).`,
            details: error.message || String(error)
          }, { status: 429 });
        }

        councilResults.push({ name: member.name, output: null, error: String(error) });
      }
    }

    // Filter valid results
    const validOutputs = councilResults
      .filter(r => r.output !== null)
      .map(r => `--- Analysis from ${r.name} ---\n${r.output}\n`);

    if (validOutputs.length === 0) {
      return NextResponse.json({ error: "All models failed to analyze the image. Check server logs for details." }, { status: 500 });
    }

    // The Judge Step
    const judgePrompt = `
      You are a Senior Pharmacist and Medical Expert.
      You have received ${validOutputs.length} different interpretations of a prescription from your junior pharmacists.
      
      Here are their reports:
      ${validOutputs.join("\n")}
      
      Your Task:
      1. Look at the ORIGINAL IMAGE provided again.
      2. Review the reports above.
      3. Identify the correct medicine names and dosages. If there are conflicts (e.g., one says "500mg" and another "650mg"), use your visual expertise to decide the truth from the image.
      4. Correct any spelling mistakes in medicine names.
      5. Return the FINAL, AUTHORITATIVE JSON list of medicines.
      
      CRITICAL INSTRUCTION:
      The field "instructions_translated" MUST be in ${language} language and script.
      If the junior pharmacists provided the wrong language, YOU MUST TRANSLATE IT TO ${language} correctly.

      Format:
      [
        { "medicine_name": "...", "dosage": "...", "instructions_translated": "..." }
      ]
      Return ONLY valid JSON. No markdown, no explanations.
    `;

    console.log("Council finished. Judge is deliberating...");

    let finalJsonText = "";
    try {
      const judgeResult = await modelPro.generateContent([judgePrompt, inlineData]);
      const judgeResponse = await judgeResult.response;
      finalJsonText = cleanJsonString(judgeResponse.text());
    } catch (error: any) {
      console.error("Judge Error:", error);
      if (String(error).includes("429") || String(error).includes("quota")) {
        return NextResponse.json({
          error: "Quota exceeded during Judge step (GEMINI_API_KEY_PRO).",
          details: error.message
        }, { status: 429 });
      }
      throw error; // Re-throw other errors to be caught by outer catch
    }

    let jsonResponse;
    try {
      // Attempt to parse. If fails, try to extract JSON array with regex
      try {
        jsonResponse = JSON.parse(finalJsonText);
      } catch (parseErr) {
        const jsonMatch = finalJsonText.match(/\[.*\]/);
        if (jsonMatch) {
          jsonResponse = JSON.parse(jsonMatch[0]);
        } else {
          throw parseErr;
        }
      }

      // --- New Step: Predict Disease ---
      console.log("Predicting disease based on medicines...");
      const medicineNames = jsonResponse.map((m: any) => m.medicine_name).join(", ");

      const diseasePrompt = `
        Based on the following list of medicines prescribed to a patient: ${medicineNames}
        
        What is the most likely disease or condition being treated? 
        Provide the output in the following JSON format:
        {
          "likely_disease": "Name of the disease",
          "reasoning": "A brief explanation of why this disease is likely based on the medicines."
        }

        If the medicines are generic or common (like Paracetamol), mention that it could be for general symptoms.
        Return ONLY valid JSON.
      `;

      let predictedDisease = { likely_disease: "Could not determine.", reasoning: "" };
      try {
        const diseaseResult = await modelPro.generateContent(diseasePrompt);
        const diseaseResponse = await diseaseResult.response;
        const diseaseText = cleanJsonString(diseaseResponse.text());
        try {
           predictedDisease = JSON.parse(diseaseText);
        } catch (e) {
             // Fallback if not JSON
             predictedDisease = { likely_disease: diseaseText, reasoning: "" };
        }

      } catch (err: any) {
        console.error("Error predicting disease:", err);
        if (String(err).includes("429") || String(err).includes("quota")) {
           predictedDisease = { likely_disease: "Prediction unavailable", reasoning: "Quota exceeded (GEMINI_API_KEY_PRO)." };
        } else {
           predictedDisease = { likely_disease: "Prediction unavailable", reasoning: "An error occurred." };
        }
      }

      return NextResponse.json({
        medicines: jsonResponse,
        predicted_disease: predictedDisease,
        council_analysis: councilResults // Return the raw outputs of the agents
      });

    } catch (e) {
      console.error("Judge JSON Parse Error:", finalJsonText);
      // Fallback: Try to return one of the valid outputs if Judge fails
      try {
        const fallback = JSON.parse(councilResults.find(r => r.output)?.output || "[]");
        return NextResponse.json({
          medicines: fallback,
          predicted_disease: { likely_disease: "Prediction unavailable", reasoning: "Judge failed to produce valid JSON. Fallback results shown." },
          council_analysis: councilResults
        });
      } catch (fallbackError) {
        return NextResponse.json({ error: "Failed to parse final response", raw: finalJsonText }, { status: 500 });
      }
    }

  } catch (error) {
    console.error("Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
