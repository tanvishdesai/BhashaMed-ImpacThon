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
    C -->|Image Processing| D[OCR Engine (Google Vision/Tesseract)]
    D -->|Extracted Text| E[Translation Service (Google Translate)]
    E -->|Translated Text| F[Text-to-Speech Engine (gTTS)]
    F -->|Audio File| C
    C -->|JSON Response (Text + Audio URL)| B
    B -->|Display & Play| A
```

## Tech Stack
*   **Frontend:** React.js (optimized for mobile) or Streamlit (for rapid prototyping).
*   **Backend:** Python (Flask).
*   **AI Services (APIs):**
    *   **OCR:** Google Cloud Vision API (Recommended for handwriting) or Tesseract (Open Source).
    *   **Translation:** Google Translate API or `googletrans` library.
    *   **TTS:** gTTS (Google Text-to-Speech) or pyttsx3.
*   **Database:** SQLite (to store user history, optional).

## Modules
1.  **Image Upload Module:** Captures image from camera or gallery.
2.  **Preprocessing Module:** Enhances contrast, removes noise to improve OCR accuracy.
3.  **OCR Module:** Extracts raw text from the image.
4.  **Parser Module:** Uses Regex or simple NLP to identify "Medicine Name", "Dosage" (e.g., 1-0-1), and "Instructions".
5.  **Localization Module:** Translates the parsed instructions.
6.  **Audio Module:** Generates an MP3 file of the translated instructions.

## ML Model & Training
*   **Primary Approach (API-based):** For a hackathon, training a handwriting recognition model from scratch is difficult and time-consuming. Using **Google Cloud Vision API** is recommended as it handles handwriting exceptionally well.
*   **Alternative (Open Source ML):**
    *   **Model:** **Tesseract OCR** (LSTM based).
    *   **Training:** You can fine-tune Tesseract on a dataset of medical handwriting samples if you want to show "custom training".
    *   **Dataset:** [IAM Handwriting Database](https://fki.tic.heia-fr.ch/databases/iam-handwriting-database) or a custom dataset of doctor's prescriptions.

## Implementation Steps
1.  **API Setup:** Get API keys for Google Cloud Vision (free tier available).
2.  **Backend Setup:** Create a Flask app with a route `/analyze`.
3.  **OCR Integration:**
    *   Send image to Vision API.
    *   Receive JSON response.
4.  **Logic Implementation:**
    *   Write a script to clean the text.
    *   Use `googletrans` to translate English -> Gujarati.
    *   Use `gTTS` to save the Gujarati text as `output.mp3`.
5.  **Frontend:**
    *   Build a simple UI with a big "Camera" button.
    *   Display the English text, Translated text, and an Audio Player.
