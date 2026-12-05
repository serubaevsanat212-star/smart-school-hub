const express = require("express");
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET = process.env.SESSION_SECRET;
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is missing. Add your Neon PostgreSQL connection string.");
  process.exit(1);
}
if (!SECRET) {
  console.error("SESSION_SECRET is missing. Add a long random secret.");
  process.exit(1);
}
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS records (
      id BIGSERIAL PRIMARY KEY,
      section TEXT NOT NULL,
      title TEXT NOT NULL,
      details TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
  const existing = await pool.query("SELECT id FROM users WHERE username=$1", ["admin"]);
  if (existing.rowCount === 0) {
    await pool.query(
      "INSERT INTO users(username,password,name,role) VALUES($1,$2,$3,$4)",
      ["admin", bcrypt.hashSync("Admin2026!", 10), "Мектеп директоры", "director"]
    );
  }
}

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  return body + "." + sig;
}
function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  if (!token) return res.status(401).json({error:"Кіру қажет"});
  const [body, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", SECRET).update(body || "").digest("base64url");
  if (!sig || sig !== expected) return res.status(401).json({error:"Сессия жарамсыз"});
  try {
    req.user = JSON.parse(Buffer.from(body, "base64url").toString());
    next();
  } catch {
    res.status(401).json({error:"Сессия жарамсыз"});
  }
}
function director(req,res,next) {
  if (req.user.role !== "director") return res.status(403).json({error:"Рұқсат жоқ"});
  next();
}

app.post("/api/login", async (req,res) => {
  try {
    const {username,password} = req.body || {};
    const result = await pool.query("SELECT * FROM users WHERE username=$1", [username]);
    const user = result.rows[0];
    if (!user || !bcrypt.compareSync(password || "", user.password))
      return res.status(401).json({error:"Логин немесе құпиясөз қате"});
    res.json({
      token:sign({id:user.id,username:user.username,name:user.name,role:user.role}),
      user:{username:user.username,name:user.name,role:user.role}
    });
  } catch (e) { console.error(e); res.status(500).json({error:"Сервер қатесі"}); }
});

app.get("/api/me", auth, (req,res)=>res.json(req.user));

app.get("/api/users", auth, director, async (req,res)=>{
  try {
    const result = await pool.query("SELECT id,username,name,role FROM users ORDER BY id DESC");
    res.json(result.rows);
  } catch (e) { console.error(e); res.status(500).json({error:"Пайдаланушыларды алу қатесі"}); }
});

app.post("/api/users", auth, director, async (req,res)=>{
  try {
    const {username,password,name,role} = req.body || {};
    if (!username || !password || !name || !role) return res.status(400).json({error:"Барлық өрісті толтырыңыз"});
    if (password.length < 8) return res.status(400).json({error:"Құпиясөз кемінде 8 таңба болсын"});
    const result = await pool.query(
      "INSERT INTO users(username,password,name,role) VALUES($1,$2,$3,$4) RETURNING id,username,name,role",
      [username,bcrypt.hashSync(password,10),name,role]
    );
    res.json(result.rows[0]);
  } catch (e) {
    if (e.code === "23505") return res.status(400).json({error:"Бұл логин бұрын тіркелген"});
    console.error(e); res.status(500).json({error:"Пайдаланушыны қосу қатесі"});
  }
});

app.get("/api/records", auth, async (req,res)=>{
  try {
    const section=req.query.section;
    const result = section
      ? await pool.query("SELECT * FROM records WHERE section=$1 ORDER BY id DESC",[section])
      : await pool.query("SELECT * FROM records ORDER BY id DESC");
    res.json(result.rows);
  } catch (e) { console.error(e); res.status(500).json({error:"Жазбаларды алу қатесі"}); }
});

app.post("/api/records", auth, async (req,res)=>{
  try {
    const {section,title,details} = req.body || {};
    if (!section || !title) return res.status(400).json({error:"Атауы міндетті"});
    const result = await pool.query(
      "INSERT INTO records(section,title,details) VALUES($1,$2,$3) RETURNING *",
      [section,title,details||""]
    );
    res.json(result.rows[0]);
  } catch (e) { console.error(e); res.status(500).json({error:"Жазбаны сақтау қатесі"}); }
});

app.delete("/api/records/:id", auth, director, async (req,res)=>{
  try {
    await pool.query("DELETE FROM records WHERE id=$1",[req.params.id]);
    res.json({ok:true});
  } catch (e) { console.error(e); res.status(500).json({error:"Өшіру қатесі"}); }
});

app.post("/api/password", auth, async (req,res)=>{
  try {
    const {oldPassword,newPassword}=req.body||{};
    const result=await pool.query("SELECT * FROM users WHERE id=$1",[req.user.id]);
    const user=result.rows[0];
    if (!user || !bcrypt.compareSync(oldPassword||"",user.password))
      return res.status(400).json({error:"Ескі құпиясөз қате"});
    if (!newPassword || newPassword.length<8)
      return res.status(400).json({error:"Жаңа құпиясөз кемінде 8 таңба болсын"});
    await pool.query("UPDATE users SET password=$1 WHERE id=$2",[bcrypt.hashSync(newPassword,10),user.id]);
    res.json({ok:true});
  } catch (e) { console.error(e); res.status(500).json({error:"Құпиясөзді өзгерту қатесі"}); }
});

initDb().then(() => {
  app.listen(PORT,()=>console.log("Smart School Hub running on port "+PORT));
}).catch(err => {
  console.error("Database initialization failed:", err);
  process.exit(1);
});
