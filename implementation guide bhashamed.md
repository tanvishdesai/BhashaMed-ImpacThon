# Implementation Guide: BhashaMed

## Project Title
**BhashaMed: The Regional Prescription Decoder**

## Problem & Solution
*   **Problem:** Language barriers and illegible handwriting prevent rural patients and the elderly from understanding medical prescriptions, leading to incorrect dosages.
*   **Solution:** A mobile-friendly web application that uses OCR to read prescriptions, translates them into regional languages (e.g., Gujarati, Hindi), and provides audio instructions.

## Architecture
```mermaid
graph TD
    A[User/Mobile] -->|Upload Photo| B[Frontend (React/PWA)]
    B -->|Send Image| C[Backend API (Flask)]
    C -->|Image + Prompt| D[Google Gemini API (1.5 Flash)]
    D -->|Structured JSON (Medicine, Dosage, Instructions)| C
    C -->|Text-to-Speech| E[gTTS / ElevenLabs]
    E -->|Audio File| C
    C -->|JSON Response (Text + Audio URL)| B
    B -->|Display & Play| A
```

## Tech Stack
*   **Frontend:** React.js (optimized for mobile) or Streamlit (for rapid prototyping).
*   **Backend:** Python (Flask).
*   **AI Services (APIs):**
    *   **Core Logic:** **Google Gemini 1.5 Flash** (Multimodal LLM for OCR + Translation + Parsing).
    *   **TTS:** gTTS (Google Text-to-Speech) or ElevenLabs (for higher quality).
*   **Database:** SQLite (to store user history, optional).

## Modules
1.  **Image Upload Module:** Captures image from camera or gallery.
2.  **Gemini Client Module:** Sends the image to Gemini with a prompt like: *"Extract medicines, dosages, and translate instructions to Gujarati. Return JSON."*
3.  **Audio Module:** Generates an MP3 file of the translated instructions.

## ML Model & Training
*   **Model:** **Google Gemini 1.5 Flash** (via API).
*   **Why Gemini?**
    *   It is **multimodal**, meaning it can "see" the image directly.
    *   It handles **messy handwriting** significantly better than traditional OCR because it uses context (e.g., knowing "500mg" is a dosage).
    *   It performs **OCR, Information Extraction, and Translation** in a single step.
*   **Training:** **No training required.** We use "Prompt Engineering" to guide the model.

## Implementation Steps
1.  **API Setup:** Get a **Google Gemini API Key** (AI Studio).
2.  **Backend Setup:** Create a Flask app with a route `/analyze`.
3.  **Gemini Integration:**
    *   Install `google-generativeai`.
    *   Write a prompt: *"Analyze this prescription image. Identify the medicines, dosages (e.g., 1-0-1), and instructions. Translate instructions to Gujarati. Return ONLY JSON."*
4.  **Audio Generation:**
    *   Take the translated text from the JSON.
    *   Use `gTTS` to save it as `output.mp3`.
5.  **Frontend:**
    *   Build a simple UI with a big "Camera" button.
    *   Display the English text, Translated text, and an Audio Player.
