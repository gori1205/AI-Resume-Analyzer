
import { useRef, useState } from "react";
import {
  FaBriefcase,
  FaChartLine,
  FaCheckCircle,
  FaClipboardCheck,
  FaCloudUploadAlt,
  FaCopy,
  FaExclamationTriangle,
  FaFileAlt,
  FaGraduationCap,
  FaLightbulb,
  FaMoon,
  FaRobot,
  FaSearch,
  FaSpinner,
  FaSun,
  FaTimes,
  FaTrash,
  FaUpload,
} from "react-icons/fa";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

function App() {
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [resumeText, setResumeText] = useState("");
  const [analysis, setAnalysis] = useState(null);

  const [jobDescription, setJobDescription] = useState("");
  const [jobAnalysis, setJobAnalysis] = useState(null);

  const [busyAction, setBusyAction] = useState("");
  const [notice, setNotice] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("resume-theme") === "dark"
  );

  const isBusy = Boolean(busyAction);

  const showNotice = (type, message) => {
    setNotice({ type, message });
  };

  // Common API response handler
  const readResponse = async (response) => {
    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error("The server returned an invalid response.");
    }

    if (!response.ok) {
      throw new Error(data.message || `Server error: ${response.status}`);
    }

    return data;
  };

  // Smooth navigation
  const scrollToSection = (id) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  // Upload and analyze PDF
  const analyzeFile = async (file) => {
    if (!file || isBusy) return;

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      showNotice("error", "Please select a valid PDF resume.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showNotice("error", "PDF size must be less than 10 MB.");
      return;
    }

    setSelectedFile(file);
    setResumeText("");
    setAnalysis(null);
    setJobAnalysis(null);
    setNotice(null);

    const formData = new FormData();
    formData.append("resume", file);

    try {
      setBusyAction("upload");

      const response = await fetch(`${API_URL}/upload`, {
        method: "POST",
        body: formData,
      });

      const data = await readResponse(response);

      if (!data.text || !data.analysis) {
        throw new Error("Resume analysis response is incomplete.");
      }

      setResumeText(data.text);
      setAnalysis(data.analysis);

      showNotice(
        "success",
        "Your resume has been analyzed successfully!"
      );

      setTimeout(() => {
        document.getElementById("ai-analysis")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 300);
    } catch (error) {
      showNotice("error", friendlyError(error.message));
    } finally {
      setBusyAction("");
    }
  };

  // Compare resume with job description
  const handleJobMatch = async () => {
    if (!resumeText) {
      showNotice("error", "Please upload and analyze your resume first.");
      return;
    }

    if (!jobDescription.trim()) {
      showNotice("error", "Please enter a job description.");
      return;
    }

    if (isBusy) return;

    setNotice(null);
    setJobAnalysis(null);

    try {
      setBusyAction("match");

      const response = await fetch(`${API_URL}/match-job`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          resumeText,
          jobDescription,
        }),
      });

      const data = await readResponse(response);

      if (!data.analysis) {
        throw new Error("Job matching response is incomplete.");
      }

      setJobAnalysis(data.analysis);

      showNotice(
        "success",
        "Your resume-to-job match is ready!"
      );

      setTimeout(() => {
        document.getElementById("job-results")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 300);
    } catch (error) {
      showNotice("error", friendlyError(error.message));
    } finally {
      setBusyAction("");
    }
  };

  // Feature card actions
  const handleFeatureClick = (feature) => {
    switch (feature) {
      case "upload":
        fileInputRef.current?.click();
        break;

      case "analysis":
        if (analysis) {
          scrollToSection("ai-analysis");
        } else {
          showNotice(
            "success",
            "Upload your resume first. AI analysis will start automatically."
          );
          scrollToSection("analyze");
        }
        break;

      case "keywords":
        scrollToSection("job-match");

        if (!resumeText) {
          showNotice(
            "success",
            "Upload your resume first, then enter a job description to generate ATS keywords."
          );
        } else {
          showNotice(
            "success",
            "Enter a job description and click Analyze match to generate ATS keywords."
          );
        }
        break;

      case "learning":
        if (analysis) {
          scrollToSection("learning-roadmap");
        } else {
          showNotice(
            "success",
            "Upload your resume first to generate your personalized learning plan."
          );
          scrollToSection("analyze");
        }
        break;

      default:
        break;
    }
  };

  // Clear all analysis
  const clearAnalysis = () => {
    if (isBusy) return;

    setSelectedFile(null);
    setResumeText("");
    setAnalysis(null);
    setJobDescription("");
    setJobAnalysis(null);
    setNotice(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    scrollToSection("analyze");
  };

  // Dark mode
  const toggleTheme = () => {
    setDarkMode((current) => {
      const next = !current;

      localStorage.setItem(
        "resume-theme",
        next ? "dark" : "light"
      );

      return next;
    });
  };

  // Copy suggestions
  const copySuggestions = async () => {
    const content = [
      "RESUME IMPROVEMENT SUGGESTIONS",
      ...(analysis?.suggestions || []),
      "",
      "LEARNING ROADMAP",
      ...(analysis?.learningRoadmap || []),
      "",
      "JOB MATCH RECOMMENDATIONS",
      ...(jobAnalysis?.suggestions || []),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(content);

      setCopied(true);
      showNotice("success", "Suggestions copied successfully!");

      setTimeout(() => setCopied(false), 1800);
    } catch {
      showNotice("error", "Could not copy suggestions.");
    }
  };

  return (
    <div
      className={`min-h-screen bg-slate-50 text-slate-800 ${
        darkMode ? "theme-dark" : ""
      }`}
    >
      {/* NAVIGATION */}
      <nav className="border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <a
            href="#home"
            className="flex items-center gap-2 text-lg font-bold text-blue-700 sm:text-2xl"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white">
              <FaRobot />
            </span>
            AI Resume Analyzer
          </a>

          <div className="flex items-center gap-3 text-sm font-medium text-slate-600 sm:gap-6">
            <div className="hidden items-center gap-6 sm:flex">
              <a href="#analyze" className="hover:text-blue-700">
                Analyze
              </a>

              <a href="#job-match" className="hover:text-blue-700">
                Job match
              </a>

              <a href="#features" className="hover:text-blue-700">
                Features
              </a>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className="theme-toggle inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 transition hover:border-blue-300 hover:text-blue-700"
            >
              {darkMode ? <FaSun /> : <FaMoon />}
              <span className="hidden sm:inline">
                {darkMode ? "Light" : "Dark"}
              </span>
            </button>
          </div>
        </div>
      </nav>

      <main
        id="home"
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8"
      >
        {/* NOTIFICATION */}
        {notice && (
          <StatusNotice
            notice={notice}
            onClose={() => setNotice(null)}
          />
        )}

        {/* HERO AND UPLOAD */}
        <section
          id="analyze"
          className="mx-auto max-w-3xl scroll-mt-8 text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
            <FaChartLine />
            Smart ATS insights
          </span>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
            Make your resume stand out
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            Upload your resume for an ATS review, discover skill
            gaps, and get a practical improvement plan.
          </p>

          <div
            className={`upload-zone mt-8 rounded-2xl border-2 border-dashed p-5 transition ${
              isDragging
                ? "border-blue-500 bg-blue-50"
                : "border-slate-200 bg-white/70"
            }`}
            onDragEnter={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                setIsDragging(false);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              analyzeFile(e.dataTransfer.files?.[0]);
            }}
          >
            <FaCloudUploadAlt className="mx-auto text-3xl text-blue-600" />

            <p className="mt-2 text-sm font-medium text-slate-600">
              Drag and drop your PDF here, or choose a file
            </p>

            <div className="mt-4 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isBusy}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 font-semibold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busyAction === "upload" ? (
                  <FaSpinner className="animate-spin" />
                ) : (
                  <FaUpload />
                )}

                {busyAction === "upload"
                  ? "Analyzing resume..."
                  : "Upload resume"}
              </button>

              <a
                href="#job-match"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3.5 font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
              >
                Compare to a job
              </a>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => {
                  analyzeFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
                className="hidden"
              />
            </div>
          </div>

          {selectedFile && (
            <div className="mx-auto mt-5 inline-flex max-w-full items-center gap-2 rounded-lg bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700">
              <FaFileAlt className="shrink-0" />
              <span className="truncate">{selectedFile.name}</span>
            </div>
          )}
        </section>

        {/* LOADING */}
        {isBusy && <LoadingPanel action={busyAction} />}

        {/* EXTRACTED TEXT */}
        {resumeText && (
          <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <SectionHeading
              icon={<FaFileAlt />}
              title="Extracted resume text"
            />

            <pre className="mt-4 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-left text-sm leading-6 text-slate-700">
              {resumeText}
            </pre>
          </section>
        )}

        {/* AI ANALYSIS */}
        {analysis && (
          <ResumeAnalysis
            analysis={analysis}
            onCopy={copySuggestions}
            copied={copied}
          />
        )}

        {/* JOB MATCH */}
        <section
          id="job-match"
          className="mt-10 scroll-mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
        >
          <SectionHeading
            icon={<FaClipboardCheck />}
            title="Match with a job description"
          />

          <p className="mt-2 text-sm text-slate-600">
            Paste the role you want, and we’ll identify matching
            skills and ATS keywords.
          </p>

          <textarea
            rows={9}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the job description here..."
            className="mt-5 w-full resize-y rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm leading-6 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
          />

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              {resumeText
                ? "Your uploaded resume is ready to compare."
                : "Upload and analyze a resume first."}
            </p>

            <button
              type="button"
              onClick={handleJobMatch}
              disabled={
                isBusy || !resumeText || !jobDescription.trim()
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busyAction === "match" ? (
                <FaSpinner className="animate-spin" />
              ) : (
                <FaClipboardCheck />
              )}

              {busyAction === "match"
                ? "Matching..."
                : "Analyze match"}
            </button>
          </div>

          {(resumeText || jobDescription) && (
            <button
              type="button"
              onClick={clearAnalysis}
              disabled={isBusy}
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-rose-600 disabled:opacity-50"
            >
              <FaTrash />
              Clear analysis
            </button>
          )}
        </section>

        {/* JOB MATCH RESULTS */}
        {jobAnalysis && (
          <div id="job-results" className="scroll-mt-8">
            <JobMatchResults analysis={jobAnalysis} />
          </div>
        )}

        {/* FEATURES */}
        <section
          id="features"
          className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <FeatureCard
            icon={<FaCloudUploadAlt />}
            title="Drag & drop"
            text="Upload a PDF without browsing folders."
            onClick={() => handleFeatureClick("upload")}
            disabled={isBusy}
          />

          <FeatureCard
            icon={<FaRobot />}
            title="AI analysis"
            text="Get focused feedback in seconds."
            onClick={() => handleFeatureClick("analysis")}
          />

          <FeatureCard
            icon={<FaSearch />}
            title="ATS keywords"
            text="Focus on the terms recruiters look for."
            onClick={() => handleFeatureClick("keywords")}
          />

          <FeatureCard
            icon={<FaGraduationCap />}
            title="Learning plan"
            text="Turn skill gaps into clear next steps."
            onClick={() => handleFeatureClick("learning")}
          />
        </section>
      </main>
    </div>
  );
}

// RESUME ANALYSIS RESULTS
function ResumeAnalysis({ analysis, onCopy, copied }) {
  return (
    <section
      id="ai-analysis"
      className="mt-10 scroll-mt-8 space-y-5"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <SectionHeading icon={<FaChartLine />} title="ATS score" />

        <div className="mt-5 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
          <ScoreBadge score={analysis.atsScore} />
          <ProgressBar
            value={analysis.atsScore}
            label="ATS compatibility"
          />
        </div>
      </div>

      <InfoCard icon={<FaRobot />} title="Resume summary">
        <p>{analysis.summary || "No summary available."}</p>
      </InfoCard>

      <div className="grid gap-5 md:grid-cols-2">
        <ResultList
          icon={<FaCheckCircle />}
          title="Strengths"
          items={analysis.strengths}
          tone="emerald"
        />

        <ResultList
          icon={<FaExclamationTriangle />}
          title="Opportunities"
          items={analysis.weaknesses}
          tone="rose"
        />
      </div>

      <ResultList
        icon={<FaLightbulb />}
        title="Skill gap analysis"
        items={analysis.missingSkills}
        tone="amber"
        pills
      />

      <div className="grid gap-5 md:grid-cols-2">
        <ResultList
          icon={<FaLightbulb />}
          title="Resume improvement suggestions"
          items={analysis.suggestions}
          tone="blue"
          action={
            <CopyButton onClick={onCopy} copied={copied} />
          }
        />

        <ResultList
          id="learning-roadmap"
          icon={<FaGraduationCap />}
          title="Learning roadmap"
          items={analysis.learningRoadmap}
          tone="emerald"
        />
      </div>

      <ResultList
        icon={<FaBriefcase />}
        title="Recommended roles"
        items={analysis.recommendedRoles}
        tone="blue"
        pills
      />

      {analysis.interviewQuestions?.length > 0 && (
        <ResultList
          icon={<FaClipboardCheck />}
          title="Suggested interview questions"
          items={analysis.interviewQuestions}
          tone="blue"
        />
      )}
    </section>
  );
}

// JOB MATCH RESULTS
function JobMatchResults({ analysis }) {
  return (
    <section className="mt-10 space-y-5 rounded-2xl border border-blue-100 bg-blue-50/40 p-5 sm:p-7">
      <SectionHeading
        icon={<FaClipboardCheck />}
        title="Job match results"
      />

      <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
        <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
          <ScoreBadge
            score={analysis.matchScore}
            label="Match"
          />

          <ProgressBar
            value={analysis.matchScore}
            label="Resume-to-job match"
          />
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <ResultList
          icon={<FaCheckCircle />}
          title="Matching skills"
          items={analysis.matchingSkills}
          tone="emerald"
          pills
        />

        <ResultList
          icon={<FaExclamationTriangle />}
          title="Skills to build"
          items={analysis.missingSkills}
          tone="amber"
          pills
        />
      </div>

      <ResultList
        icon={<FaSearch />}
        title="ATS keyword optimization"
        items={analysis.atsKeywords}
        tone="blue"
        pills
      />

      <ResultList
        icon={<FaLightbulb />}
        title="Recommendations"
        items={analysis.suggestions}
        tone="blue"
      />
    </section>
  );
}

// FEATURE CARD
function FeatureCard({
  icon,
  title,
  text,
  onClick,
  disabled = false,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-full cursor-pointer rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <div className="grid h-11 w-11 place-items-center rounded-xl bg-blue-100 text-xl text-blue-700">
        {icon}
      </div>

      <h3 className="mt-4 font-bold text-slate-900">
        {title}
      </h3>

      <p className="mt-1 text-sm leading-6 text-slate-600">
        {text}
      </p>
    </button>
  );
}

// STATUS NOTICE
function StatusNotice({ notice, onClose }) {
  const success = notice.type === "success";

  return (
    <div
      role="status"
      className={`mb-8 flex items-start gap-3 rounded-xl border p-4 text-sm shadow-sm ${
        success
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-rose-200 bg-rose-50 text-rose-800"
      }`}
    >
      {success ? (
        <FaCheckCircle className="mt-0.5 shrink-0" />
      ) : (
        <FaExclamationTriangle className="mt-0.5 shrink-0" />
      )}

      <p className="flex-1 font-medium">{notice.message}</p>

      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss message"
        className="rounded p-1 hover:bg-black/5"
      >
        <FaTimes />
      </button>
    </div>
  );
}

// LOADING PANEL
function LoadingPanel({ action }) {
  return (
    <div
      role="status"
      className="mx-auto mt-10 max-w-xl rounded-2xl border border-blue-100 bg-white p-6 text-center shadow-sm"
    >
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-blue-100 text-2xl text-blue-600">
        <FaSpinner className="animate-spin" />
      </div>

      <h2 className="mt-4 font-bold text-slate-900">
        AI is working
      </h2>

      <p className="mt-1 text-sm text-slate-600">
        {action === "upload"
          ? "Reading your resume and preparing your ATS analysis..."
          : "Comparing your resume with the job description..."}
      </p>
    </div>
  );
}

// SCORE BADGE
function ScoreBadge({ score, label = "ATS" }) {
  const value = normalizeScore(score);

  return (
    <div className="grid h-28 w-28 place-items-center rounded-full border-8 border-blue-100 bg-blue-50 text-center">
      <div>
        <p className="text-3xl font-extrabold text-blue-700">
          {value}
        </p>

        <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
          {label}
        </p>
      </div>
    </div>
  );
}

// PROGRESS BAR
function ProgressBar({ value, label }) {
  const score = normalizeScore(value);

  const color =
    score >= 75
      ? "from-emerald-500 to-green-400"
      : score >= 50
        ? "from-amber-500 to-yellow-400"
        : "from-rose-500 to-orange-400";

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3 text-sm font-semibold">
        <span>{label}</span>
        <span className="text-slate-500">{score}/100</span>
      </div>

      <div
        className="h-3 overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-label={`${label}: ${score} out of 100`}
        aria-valuenow={score}
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div
          className={`h-full rounded-full bg-gradient-to-r ${color} transition-all duration-700`}
          style={{ width: `${score}%` }}
        />
      </div>

      <p className="mt-2 text-sm text-slate-500">
        {score >= 75
          ? "Strong alignment"
          : score >= 50
            ? "A promising starting point"
            : "There is room to strengthen this area"}
      </p>
    </div>
  );
}

// SECTION HEADING
function SectionHeading({ icon, title }) {
  return (
    <h2 className="flex items-center gap-3 text-xl font-bold text-slate-900 sm:text-2xl">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-blue-100 text-blue-700">
        {icon}
      </span>

      {title}
    </h2>
  );
}

// INFORMATION CARD
function InfoCard({ icon, title, children }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <SectionHeading icon={icon} title={title} />

      <div className="mt-4 leading-7 text-slate-600">
        {children}
      </div>
    </div>
  );
}

// COPY BUTTON
function CopyButton({ onClick, copied }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-700"
    >
      <FaCopy />
      {copied ? "Copied" : "Copy all"}
    </button>
  );
}

// RESULT LIST
function ResultList({
  id,
  icon,
  title,
  items = [],
  tone,
  pills = false,
  action,
}) {
  const colors = {
    emerald: "bg-emerald-100 text-emerald-700",
    rose: "bg-rose-100 text-rose-700",
    amber: "bg-amber-100 text-amber-700",
    blue: "bg-blue-100 text-blue-700",
  };

  const safeItems = Array.isArray(items) ? items : [];

  return (
    <div
      id={id}
      className="scroll-mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-3 text-lg font-bold text-slate-900">
          <span
            className={`grid h-9 w-9 place-items-center rounded-lg ${colors[tone] || colors.blue}`}
          >
            {icon}
          </span>

          {title}
        </h3>

        {action}
      </div>

      {safeItems.length > 0 ? (
        pills ? (
          <div className="mt-5 flex flex-wrap gap-2">
            {safeItems.map((item, index) => (
              <span
                key={index}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ${colors[tone] || colors.blue}`}
              >
                {item}
              </span>
            ))}
          </div>
        ) : (
          <ul className="mt-4 space-y-2 text-sm leading-6 text-slate-600">
            {safeItems.map((item, index) => (
              <li key={index} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )
      ) : (
        <p className="mt-4 text-sm text-slate-500">
          None identified.
        </p>
      )}
    </div>
  );
}

// SCORE VALIDATION
function normalizeScore(score) {
  return Math.min(
    Math.max(Number(score) || 0, 0),
    100
  );
}

// ERROR HANDLING
function friendlyError(message = "") {
  const error = message.toLowerCase();

  if (
    error.includes("quota") ||
    error.includes("429") ||
    error.includes("resource_exhausted")
  ) {
    return "Gemini request quota reached. Please check your API quota and try again later.";
  }

  if (
    error.includes("503") ||
    error.includes("service unavailable") ||
    error.includes("overloaded")
  ) {
    return "Gemini AI is temporarily experiencing high demand. Please try again shortly.";
  }

  if (
    error.includes("failed to fetch") ||
    error.includes("networkerror")
  ) {
    return "Cannot connect to the backend. Please make sure your backend server is running on port 5000.";
  }

  return message || "Something went wrong. Please try again.";
}

export default App;
