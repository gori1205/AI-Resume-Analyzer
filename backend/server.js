require("dotenv").config();

const fs = require("fs");
const pdfParse = require("pdf-parse");
const express = require("express");
const cors = require("cors");
const multer = require("multer");

const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
console.log("Model:", process.env.GEMINI_MODEL);
const model = genAI.getGenerativeModel({
  model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
});

const app = express();

app.use(cors());
app.use(express.json());

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "./uploads");
},
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });

function parseAiJson(text) {
  const cleanedText = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  return JSON.parse(cleanedText);
}
app.get("/", (req, res) => {
  res.send("AI Resume Analyzer Backend is Running 🚀");
});
app.post("/upload", upload.single("resume"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    console.log("File path:", req.file.path);

    const pdfBuffer = fs.readFileSync(req.file.path);
    console.log("PDF loaded into buffer");

    const data = await pdfParse(pdfBuffer);
    const prompt = `
You are an ATS Resume Analyzer.

Analyze the resume and return ONLY valid JSON.

For learningRoadmap, provide 3-5 concrete, prioritized learning actions. For recommendedRoles, list 3 realistic job titles based on the candidate's experience.

Do NOT return markdown.
Do NOT return \`\`\`.

Return exactly this structure:

{
  "atsScore": 0,
  "summary": "",
  "strengths": [],
  "weaknesses": [],
  "missingSkills": [],
  "suggestions": [],
  "learningRoadmap": [],
  "recommendedRoles": [],
  "interviewQuestions": []
}

Resume:

${data.text}
`;

const result = await model.generateContent(prompt);

const aiText = result.response.text();

const aiResponse = parseAiJson(aiText);
    console.log("PDF TEXT:");
    console.log(data.text);
    console.log("PDF parsed successfully");

    res.json({
      success: true,
      message: "Resume uploaded successfully",
      text: data.text,
      analysis: aiResponse,
    });

  }catch (error) {
  console.log("========== FULL ERROR ==========");
  console.error(error);

  res.status(500).json({
    success: false,
    message: error.message,
  });
}
});
app.post("/match-job", async (req, res) => {
  try {
    const resumeText = req.body?.resumeText?.trim();
    const jobDescription = req.body?.jobDescription?.trim();

    if (!resumeText || !jobDescription) {
      return res.status(400).json({
        success: false,
        message: "Resume text and Job Description are required.",
      });
    }

    const prompt = `
You are an AI Resume Job Matcher.

Compare the resume with the job description.

For atsKeywords, provide the most important job-description keywords the candidate should naturally include or emphasize in their resume.

Return ONLY valid JSON.

Do NOT return markdown.
Do NOT return \`\`\`.

Return exactly this format:

{
  "matchScore": 0,
  "matchingSkills": [],
  "missingSkills": [],
  "atsKeywords": [],
  "suggestions": []
}

Resume:

${resumeText}

Job Description:

${jobDescription}
`;

    const result = await model.generateContent(prompt);

    const aiText = result.response.text();

    const jobAnalysis = parseAiJson(aiText);

    res.json({
      success: true,
      analysis: jobAnalysis,
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

const port = process.env.PORT || 5000;

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
