require("dotenv").config();

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const cors = require("cors");
const express = require("express");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();
const port = process.env.PORT || 5000;
const jwtSecret = process.env.JWT_SECRET || "change-this-local-development-secret";
const dataFile = path.join(__dirname, "data", "collab-data.json");
fs.mkdirSync(path.dirname(dataFile), { recursive: true });
if (!fs.existsSync(dataFile)) fs.writeFileSync(dataFile, JSON.stringify({ users: [], projects: [], invitations: [] }, null, 2));

const readData = () => JSON.parse(fs.readFileSync(dataFile, "utf8"));
const writeData = (data) => fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email });
const projectFor = (project) => ({ ...project, taskCount: project.tasks.length, messageCount: project.messages.length });

app.use(cors());
app.use(express.json({ limit: "1mb" }));
function authenticate(req, res, next) { const token = req.headers.authorization?.replace("Bearer ", ""); try { req.user = jwt.verify(token, jwtSecret); next(); } catch { res.status(401).json({ message: "Please sign in to continue." }); } }
function getProject(data, id, userId) { const project = data.projects.find((item) => item.id === id); return project?.memberIds.includes(userId) ? project : null; }

app.get("/health", (req, res) => res.json({ success: true, message: "CollabSpace API is running" }));
app.post("/auth/register", async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name?.trim() || !email?.trim() || !password || password.length < 6) return res.status(400).json({ message: "Enter your name, email, and a password with at least 6 characters." });
  const data = readData();
  if (data.users.some((user) => user.email.toLowerCase() === email.trim().toLowerCase())) return res.status(409).json({ message: "An account with that email already exists." });
  const user = { id: crypto.randomUUID(), name: name.trim(), email: email.trim().toLowerCase(), passwordHash: await bcrypt.hash(password, 10) };
  data.users.push(user);
  data.invitations.filter((invite) => invite.email === user.email && invite.status === "pending").forEach((invite) => { const project = data.projects.find((item) => item.id === invite.projectId); if (project && !project.memberIds.includes(user.id)) project.memberIds.push(user.id); invite.status = "accepted"; });
  writeData(data);
  res.status(201).json({ user: publicUser(user), token: jwt.sign(publicUser(user), jwtSecret, { expiresIn: "7d" }) });
});
app.post("/auth/login", async (req, res) => {
  const { email, password } = req.body || {}; const user = readData().users.find((item) => item.email === email?.trim().toLowerCase());
  if (!user || !(await bcrypt.compare(password || "", user.passwordHash))) return res.status(401).json({ message: "Email or password is incorrect." });
  res.json({ user: publicUser(user), token: jwt.sign(publicUser(user), jwtSecret, { expiresIn: "7d" }) });
});
app.get("/projects", authenticate, (req, res) => { const data = readData(); res.json(data.projects.filter((project) => project.memberIds.includes(req.user.id)).map(projectFor)); });
app.post("/projects", authenticate, (req, res) => {
  const name = req.body?.name?.trim(); if (!name) return res.status(400).json({ message: "Project name is required." });
  const data = readData(); const project = { id: crypto.randomUUID(), name, description: req.body?.description?.trim() || "", ownerId: req.user.id, memberIds: [req.user.id], tasks: [], messages: [], createdAt: new Date().toISOString() };
  data.projects.push(project); writeData(data); res.status(201).json(projectFor(project));
});
app.get("/projects/:id", authenticate, (req, res) => { const data = readData(); const project = getProject(data, req.params.id, req.user.id); if (!project) return res.status(404).json({ message: "Project not found." }); res.json({ ...project, members: data.users.filter((user) => project.memberIds.includes(user.id)).map(publicUser) }); });
app.post("/projects/:id/invitations", authenticate, (req, res) => {
  const data = readData(); const project = getProject(data, req.params.id, req.user.id); const email = req.body?.email?.trim().toLowerCase();
  if (!project) return res.status(404).json({ message: "Project not found." }); if (!email) return res.status(400).json({ message: "Enter a teammate email." });
  const invitedUser = data.users.find((user) => user.email === email); if (invitedUser && !project.memberIds.includes(invitedUser.id)) project.memberIds.push(invitedUser.id);
  data.invitations.push({ id: crypto.randomUUID(), projectId: project.id, email, invitedBy: req.user.id, status: invitedUser ? "accepted" : "pending", createdAt: new Date().toISOString() }); writeData(data);
  io.to(`project:${project.id}`).emit("project:members", { projectId: project.id }); res.status(201).json({ message: invitedUser ? "Teammate added to the project." : "Invitation saved. It will be available when this email registers." });
});
app.post("/projects/:id/tasks", authenticate, (req, res) => {
  const data = readData(); const project = getProject(data, req.params.id, req.user.id); const title = req.body?.title?.trim(); if (!project) return res.status(404).json({ message: "Project not found." }); if (!title) return res.status(400).json({ message: "Task title is required." });
  const task = { id: crypto.randomUUID(), title, status: "todo", createdAt: new Date().toISOString() }; project.tasks.push(task); writeData(data); io.to(`project:${project.id}`).emit("task:created", task); res.status(201).json(task);
});
app.patch("/projects/:id/tasks/:taskId", authenticate, (req, res) => {
  const data = readData(); const project = getProject(data, req.params.id, req.user.id); if (!project) return res.status(404).json({ message: "Project not found." }); const task = project.tasks.find((item) => item.id === req.params.taskId); if (!task) return res.status(404).json({ message: "Task not found." });
  if (["todo", "progress", "done"].includes(req.body?.status)) task.status = req.body.status; writeData(data); io.to(`project:${project.id}`).emit("task:updated", task); res.json(task);
});
app.post("/projects/:id/messages", authenticate, (req, res) => {
  const data = readData(); const project = getProject(data, req.params.id, req.user.id); const text = req.body?.text?.trim(); if (!project) return res.status(404).json({ message: "Project not found." }); if (!text) return res.status(400).json({ message: "Message cannot be empty." });
  const author = data.users.find((user) => user.id === req.user.id); const message = { id: crypto.randomUUID(), text, author: publicUser(author), createdAt: new Date().toISOString() }; project.messages.push(message); writeData(data); io.to(`project:${project.id}`).emit("message:created", message); res.status(201).json(message);
});
app.post("/ai/:action", authenticate, async (req, res) => {
  const { action } = req.params; const { discussion = "", code = "" } = req.body || {}; if (!["summarize", "tasks", "review"].includes(action)) return res.status(404).json({ message: "Unknown AI action." });
  const prompts = { summarize: `Summarize this developer discussion in short bullets. Include decisions, blockers, and next steps.\n\n${discussion}`, tasks: `Turn this developer discussion into a concise actionable task list. Start each line with a dash.\n\n${discussion}`, review: `Review this code constructively. List likely bugs, security concerns, and practical improvements.\n\n${code}` };
  if (!process.env.GEMINI_API_KEY) return res.json({ result: "AI is not configured yet. Add GEMINI_API_KEY to backend/.env, then restart the backend." });
  try { const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY); const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || "gemini-2.0-flash" }); const result = await model.generateContent(prompts[action]); res.json({ result: result.response.text() }); } catch (error) { res.status(502).json({ message: `AI request failed: ${error.message}` }); }
});
const httpServer = app.listen(port, () => console.log(`CollabSpace server running on port ${port}`));
const io = new Server(httpServer, { cors: { origin: "*" } });
io.use((socket, next) => { try { socket.user = jwt.verify(socket.handshake.auth.token, jwtSecret); next(); } catch { next(new Error("Unauthorized")); } });
io.on("connection", (socket) => { socket.on("project:join", (projectId) => socket.join(`project:${projectId}`)); socket.on("project:leave", (projectId) => socket.leave(`project:${projectId}`)); });