require("dotenv").config();
const express = require("express");
const path = require("path");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 3000;
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 250 }));

let pool;
async function db() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || "localhost",
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD || "",
      database: process.env.DB_NAME || "online_exam",
      waitForConnections: true,
      connectionLimit: 10
    });
  }
  return pool;
}
function auth(requiredRole) {
  return (req, res, next) => {
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    try {
      if (!token) throw new Error("Missing token");
      req.user = jwt.verify(token, process.env.JWT_SECRET || "development_only_change_me");
      if (requiredRole && req.user.role !== requiredRole) return res.status(403).json({ error: "Access denied" });
      next();
    } catch { res.status(401).json({ error: "Please log in again" }); }
  };
}
const asyncRoute = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);

app.get("/api/health", (req,res) => res.json({ status:"ok", service:"AI Examination System" }));

app.post("/api/register", asyncRoute(async (req,res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 8)
    return res.status(400).json({ error:"Enter name, email and a password of at least 8 characters." });
  const conn = await db();
  const hash = await bcrypt.hash(password, 12);
  try {
    const [result] = await conn.execute(
      "INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'student')",
      [name.trim(), email.trim().toLowerCase(), hash]);
    res.status(201).json({ message:"Account created", id:result.insertId });
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ error:"Email already registered" });
    throw e;
  }
}));

app.post("/api/login", asyncRoute(async (req,res) => {
  const { email,password } = req.body;
  const [rows] = await (await db()).execute("SELECT id,name,email,password_hash,role FROM users WHERE email=?",[(email||"").toLowerCase()]);
  if (!rows.length || !(await bcrypt.compare(password||"", rows[0].password_hash)))
    return res.status(401).json({ error:"Incorrect email or password" });
  const u = rows[0];
  const token = jwt.sign({ id:u.id,name:u.name,role:u.role }, process.env.JWT_SECRET || "development_only_change_me", { expiresIn:"8h" });
  res.json({ token, user:{ id:u.id,name:u.name,email:u.email,role:u.role } });
}));

app.get("/api/exams", auth(), asyncRoute(async (req,res) => {
  const [rows] = await (await db()).execute(
    "SELECT id,title,description,duration_minutes,total_marks FROM exams WHERE is_published=1 ORDER BY created_at DESC");
  res.json(rows);
}));
app.get("/api/exams/:id", auth(), asyncRoute(async (req,res) => {
  const [exams] = await (await db()).execute(
    "SELECT id,title,description,duration_minutes,total_marks FROM exams WHERE id=? AND is_published=1",[req.params.id]);
  if (!exams.length) return res.status(404).json({error:"Exam not found"});
  const [questions] = await (await db()).execute(
    "SELECT id,question_text,option_a,option_b,option_c,option_d,marks FROM questions WHERE exam_id=? ORDER BY id",[req.params.id]);
  res.json({ ...exams[0], questions });
}));
app.post("/api/exams/:id/submit", auth(), asyncRoute(async (req,res) => {
  const answers = req.body.answers || {};
  const conn = await db();
  const [questions] = await conn.execute(
    "SELECT id,correct_option,marks FROM questions WHERE exam_id=?",[req.params.id]);
  if (!questions.length) return res.status(404).json({error:"No questions found"});
  let score=0;
  for (const q of questions) if ((answers[q.id]||"").toUpperCase() === q.correct_option) score += q.marks;
  const total = questions.reduce((s,q)=>s+q.marks,0);
  const [result] = await conn.execute(
    "INSERT INTO results (user_id,exam_id,score,total_marks,answers_json) VALUES (?,?,?,?,?)",
    [req.user.id,req.params.id,score,total,JSON.stringify(answers)]);
  res.json({ resultId:result.insertId,score,total,percentage:Math.round(score/total*100) });
}));
app.get("/api/results/me", auth(), asyncRoute(async (req,res) => {
  const [rows] = await (await db()).execute(
    `SELECT r.id,e.title,r.score,r.total_marks,r.percentage,r.submitted_at
     FROM results r JOIN exams e ON e.id=r.exam_id WHERE r.user_id=? ORDER BY r.submitted_at DESC`,[req.user.id]);
  res.json(rows);
}));
app.get("/api/admin/overview", auth("admin"), asyncRoute(async (req,res) => {
  const conn=await db();
  const [[users]]=await conn.query("SELECT COUNT(*) count FROM users");
  const [[exams]]=await conn.query("SELECT COUNT(*) count FROM exams");
  const [[attempts]]=await conn.query("SELECT COUNT(*) count FROM results");
  res.json({users:users.count,exams:exams.count,attempts:attempts.count});
}));

// Optional live AI endpoint. If no API key is configured, a built-in fallback is returned.
app.post("/api/ai/generate", auth("admin"), asyncRoute(async (req,res) => {
  const { topic="Web Technology", count=5, difficulty="medium" }=req.body;
  const n=Math.max(1,Math.min(10,Number(count)||5));
  if (!process.env.OPENAI_API_KEY) return res.json({source:"sample",questions:sampleQuestions(topic,n)});
  const prompt=`Create ${n} ${difficulty} multiple-choice questions about ${topic}. Return only JSON array. Each item: {"question":"...","options":{"A":"...","B":"...","C":"...","D":"..."},"answer":"A","explanation":"..."}.`;
  const response=await fetch("https://api.openai.com/v1/chat/completions",{
    method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${process.env.OPENAI_API_KEY}`},
    body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-4o-mini",messages:[{role:"user",content:prompt}],temperature:0.5})
  });
  if (!response.ok) return res.status(502).json({error:"AI provider request failed"});
  const data=await response.json();
  let content=data.choices?.[0]?.message?.content||"[]";
  content=content.replace(/^```(?:json)?|```$/g,"").trim();
  try { res.json({source:"ai",questions:JSON.parse(content)}); }
  catch { res.status(502).json({error:"AI returned an unreadable response"}); }
}));
function sampleQuestions(topic,n) {
  const bank=[
    {question:`Which technology is commonly used to structure a ${topic} web page?`,options:{A:"HTML",B:"SQL",C:"FTP",D:"SMTP"},answer:"A",explanation:"HTML defines the structure of web pages."},
    {question:"Which language adds interactivity in the browser?",options:{A:"CSS",B:"JavaScript",C:"XML",D:"SQL"},answer:"B",explanation:"JavaScript handles browser-side behaviour."},
    {question:"What does a server do?",options:{A:"Only styles text",B:"Responds to client requests",C:"Stores images only",D:"Replaces a browser"},answer:"B",explanation:"A server processes requests and sends responses."},
    {question:"Which practice helps protect passwords in a database?",options:{A:"Plain text",B:"Base64 only",C:"Password hashing",D:"Public sharing"},answer:"C",explanation:"Store salted password hashes, not plaintext passwords."},
    {question:"Which SQL command retrieves records?",options:{A:"SELECT",B:"DELETE",C:"DROP",D:"ALTER"},answer:"A",explanation:"SELECT reads rows from a database."}
  ];
  return Array.from({length:n},(_,i)=>bank[i%bank.length]);
}

app.use((err,req,res,next)=>{ console.error(err); res.status(500).json({error:"Server error. Check database configuration and server logs."}); });
app.listen(PORT,()=>console.log(`Examination System running at http://localhost:${PORT}`));
