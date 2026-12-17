
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: "2mb" }));

// Gemini configuration
if (!process.env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is missing from backend/.env");
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const model = genAI.getGenerativeModel({
  model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  generationConfig: {
    responseMimeType: "application/json",
    temperature: 0.2
  }
});

// PDF upload configuration
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== "application/pdf") {
      return cb(new Error("Only PDF files are allowed."));
    }
    cb(null, true);
  }
});

// Parse Gemini JSON response
function parseGeminiJSON(response) {
  const text = response.response.text();

  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error("Gemini returned an invalid JSON response.");
  }
}

// Generate structured Gemini response
async function generateJSON(prompt) {
  const result = await model.generateContent(prompt);
  return parseGeminiJSON(result);
}

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    message: "AI Resume Analyzer backend is running."
  });
});

// Home route
app.get("/", (req, res) => {
  res.send("AI Resume Analyzer API is running.");
});

// ------------------------------------------
// RESUME UPLOAD AND DOCUMENT TYPE VALIDATION
// ------------------------------------------

app.post("/upload", upload.single("resume"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "Please upload a PDF file.",
        message: "Please upload a PDF file."
      });
    }

    // Check PDF file signature
    if (
      req.file.buffer.length < 5 ||
      req.file.buffer.subarray(0, 5).toString() !== "%PDF-"
    ) {
      return res.status(400).json({
        error: "The uploaded file is not a valid PDF.",
        message: "The uploaded file is not a valid PDF."
      });
    }

    console.log("Uploaded file:", req.file.originalname);
    console.log("File size:", req.file.size);

    // Extract PDF text
    const pdfData = await pdfParse(req.file.buffer);
    const resumeText = pdfData.text.trim();

    if (resumeText.length < 100) {
      return res.status(400).json({
        error: "Not enough readable text was found in this PDF.",
        message: "Please upload a text-based PDF resume."
      });
    }

    console.log("PDF text extracted successfully.");

    // STEP 1: Identify the document type
    const classificationPrompt = `
You are a strict document classification system.

Determine whether the following document is genuinely a
PERSONAL PROFESSIONAL RESUME or CV.

A genuine resume normally contains several of these:
- A person's name or contact information
- Professional summary or career objective
- Education history
- Skills
- Work experience, internships or projects
- Certifications or achievements

IMPORTANT:
- Academic notes are NOT resumes.
- Textbooks are NOT resumes.
- University study materials are NOT resumes.
- Question papers and exam preparation documents are NOT resumes.
- Assignment reports and technical articles are NOT resumes.
- A document discussing resume-writing is NOT itself a resume.
- Do not classify a document as a resume merely because it
  contains programming languages, skills or career-related words.
- A fresher resume can be valid even without work experience.
- Use the actual document structure and content.

Return ONLY valid JSON in this format:

{
  "isResume": true,
  "documentType": "Resume",
  "confidence": 95,
  "reason": "Short explanation"
}

If it is not a resume, set isResume to false and accurately
describe the documentType.

DOCUMENT TEXT:
${resumeText.substring(0, 18000)}
`;

    const classification = await generateJSON(classificationPrompt);

    console.log("Document classification:", classification);

    // STEP 2: Reject non-resume documents
    if (classification.isResume !== true) {
      return res.status(400).json({
        code: "NOT_A_RESUME",
        error: "This document does not appear to be a resume.",
        message:
          `This PDF appears to be ${classification.documentType || "another type of document"}. Please upload your professional resume in PDF format.`,
        documentType: classification.documentType || "Unknown",
        reason: classification.reason || "The document does not contain a professional resume structure."
      });
    }

    // STEP 3: Analyze genuine resumes only
    const analysisPrompt = `
You are an expert Applicant Tracking System (ATS) resume
analyzer and professional career coach.

Analyze the following genuine resume.

Return ONLY valid JSON with this exact structure:

{
  "atsScore": 0,
  "summary": "Professional resume summary",
  "strengths": ["Strength 1", "Strength 2"],
  "weaknesses": ["Weakness 1", "Weakness 2"],
  "missingSkills": ["Skill 1", "Skill 2"],
  "suggestions": ["Suggestion 1", "Suggestion 2"],
  "learningRoadmap": ["Step 1", "Step 2"],
  "recommendedRoles": ["Role 1", "Role 2"],
  "interviewQuestions": ["Question 1", "Question 2"]
}

Rules:
- Score the actual resume, not an imaginary ideal candidate.
- Do not invent experience, education, skills or achievements.
- Give practical and honest feedback.
- Consider fresher resumes fairly.
- Return arrays for all list fields.
- Keep the ATS score between 0 and 100.

RESUME TEXT:
${resumeText.substring(0, 18000)}
`;

    const analysis = await generateJSON(analysisPrompt);

    console.log("Resume analysis completed successfully.");

    return res.json({
      success: true,
      text: resumeText,
      analysis
    });

  } catch (error) {
    console.error("UPLOAD ERROR:", error);

    const isOverloaded =
      error.status === 503 ||
      error.status === 429 ||
      String(error.message).includes("503");

    return res.status(isOverloaded ? 503 : 500).json({
      error: isOverloaded
        ? "Gemini AI is temporarily unavailable. Please try again shortly."
        : error.message || "Resume analysis failed.",
      message: isOverloaded
        ? "Gemini AI is temporarily unavailable. Please try again shortly."
        : error.message || "Resume analysis failed."
    });
  }
});

// ------------------------------------------
// JOB DESCRIPTION MATCHING
// ------------------------------------------

app.post("/match-job", async (req, res) => {
  console.log("JOB MATCH REQUEST RECEIVED");

  console.log("Resume text length:", req.body.resumeText?.length);
  console.log("Job description length:", req.body.jobDescription?.length);
  try {
    const { resumeText, jobDescription } = req.body;

    if (!resumeText || !jobDescription) {
      return res.status(400).json({
        error: "Resume text and job description are required."
      });
    }

    const prompt = `
You are an expert recruitment and ATS matching system.

Compare the candidate's resume against the job description.

Return ONLY valid JSON in this structure:

{
  "matchScore": 0,
  "matchingSkills": ["Skill 1", "Skill 2"],
  "missingSkills": ["Skill 1", "Skill 2"],
  "atsKeywords": ["Keyword 1", "Keyword 2"],
  "suggestions": ["Suggestion 1", "Suggestion 2"]
}

Rules:
- MatchScore must be between 0 and 100.
- Only identify skills supported by the resume.
- Do not invent candidate qualifications.
- Give practical suggestions.

RESUME:
${String(resumeText).substring(0, 14000)}

JOB DESCRIPTION:
${String(jobDescription).substring(0, 10000)}
`;

    const jobAnalysis = await generateJSON(prompt);
    console.log("GEMINI JOB MATCH RESPONSE:", jobAnalysis);

  return res.json({
    success: true,
    analysis: jobAnalysis
  });

  } catch (error) {
    console.error("JOB MATCH ERROR:", error);

    return res.status(500).json({
      error: error.message || "Job matching failed."
    });
  }
});

// ------------------------------------------
// ERROR HANDLING
// ------------------------------------------

app.use((err, req, res, next) => {
  console.error("SERVER ERROR:", err.message);

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      error: err.code === "LIMIT_FILE_SIZE"
        ? "PDF size must be less than 10 MB."
        : err.message
    });
  }

  return res.status(400).json({
    error: err.message || "An unexpected error occurred."
  });
});

// Start server
app.listen(PORT, () => {
  console.log("----------------------------------");
  console.log(`Server: http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/health`);
  console.log(`Gemini model: ${process.env.GEMINI_MODEL}`);
  console.log("----------------------------------");
});
