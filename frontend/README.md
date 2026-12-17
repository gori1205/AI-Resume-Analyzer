
# AI Resume Analyzer 🚀

An AI-powered Resume Analyzer that evaluates resumes, calculates ATS compatibility scores, identifies skill gaps, and matches candidates against job descriptions using Google Gemini AI.

## 🌐 Live Demo

[AI Resume Analyzer – Try it here](https://gori-ai-resume-frontend.onrender.com)

## ✨ Features

- **PDF Resume Upload:** Upload and extract text from PDF resumes.
- **AI Resume Detection:** Identifies resumes and rejects unrelated documents such as academic notes.
- **ATS Score Analysis:** Evaluates resumes and generates an ATS compatibility score.
- **Resume Feedback:** Identifies strengths, weaknesses, and improvement opportunities.
- **Skill Gap Detection:** Highlights missing or relevant skills.
- **Learning Roadmap:** Provides suggestions for improving technical skills.
- **Recommended Roles:** Suggests suitable career opportunities.
- **Job Description Matching:** Compares resumes against job descriptions.
- **ATS Keyword Analysis:** Identifies matching and missing keywords.
- **Interactive UI:** Modern interface with dark mode and responsive design.

## 🛠️ Tech Stack

### Frontend
- React.js
- Vite
- JavaScript
- CSS

### Backend
- Node.js
- Express.js
- Multer
- PDF-Parse

### AI Integration
- Google Gemini API

### Deployment
- GitHub
- Render

## 📂 Project Structure

```text
AI-Resume-Analyzer/
│
├── backend/
│   ├── server.js
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   └── App.jsx
│   ├── public/
│   ├── package.json
│   └── index.html
│
├── .gitignore
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/gori1205/AI-Resume-Analyzer.git
cd AI-Resume-Analyzer
```

### 2. Configure the backend

```bash
cd backend
npm install
```

Create a `.env` file inside the backend folder:

```env
PORT=5000
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=YOUR_SUPPORTED_GEMINI_MODEL
```

Start the backend:

```bash
npm start
```

### 3. Configure the frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the frontend folder:

```env
VITE_API_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Open the local URL displayed by Vite.

## 🔐 Environment Variables

Never upload your actual API key to GitHub.

For production deployment, configure the following environment variables in Render:

| Variable | Description |
|---|---|
| GEMINI_API_KEY | Google Gemini API key |
| GEMINI_MODEL | Supported Gemini model name |
| VITE_API_URL | Deployed backend URL |

## 🚀 Deployment

The application is deployed using Render:

- Frontend: Render Static Site
- Backend: Render Web Service
- AI: Google Gemini API

## 📸 Screenshots

Add screenshots of:
- Homepage
- Resume analysis results
- ATS score dashboard
- Job matching results
- Learning roadmap

## 🎯 Project Objective

The objective of this project is to simplify resume evaluation and help job seekers improve their resumes through AI-powered feedback, ATS compatibility analysis, and job-specific skill matching.

## 👩‍💻 Author

**Gori Biswas**

- GitHub: [gori1205](https://github.com/gori1205)

---

⭐ If you find this project useful, consider giving the repository a star!
