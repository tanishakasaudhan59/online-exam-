# AI-Based Online Examination System

A Web Technology academic project aligned with the practical file:
- HTML and CSS responsive interface
- JavaScript form validation, DOM updates, quiz flow and timer
- Node.js HTTP server with Express routes
- MySQL relational database
- PHP + MySQL companion registration practical
- Basic security: bcrypt password hashing, parameterized SQL, JWT authentication, Helmet headers, rate limiting and safe text rendering
- Optional AI-assisted MCQ generation endpoint

## Requirements
- Node.js 18+
- MySQL 8+ (or compatible MariaDB)
- VS Code
- Optional: XAMPP for the PHP demonstration
- Optional: OpenAI API key for live AI generation

## Run the main application (Windows / PowerShell)
1. Extract the ZIP and open the `AI-Based-Online-Examination-System` folder in VS Code.
2. Create a MySQL database: open MySQL Workbench or phpMyAdmin and run all SQL in `database/schema.sql`.
3. Copy `.env.example` to `.env`. Set your MySQL username/password and replace `JWT_SECRET` with a long random value.
4. Open the VS Code terminal in this folder and run:
   ```powershell
   npm install
   npm start
   ```
5. Open http://localhost:3000
6. Register a student account and sign in. The sample exam is seeded by the SQL file.

## Admin account
For a classroom demo, first register through the website. Then, in MySQL Workbench, promote that account:
```sql
USE online_exam;
UPDATE users SET role='admin' WHERE email='your-email@example.com';
```
Sign out and sign in again to refresh the role in the login token. The admin-only API endpoints are then available. To generate AI questions, call `POST /api/ai/generate` with a valid admin token and JSON body:
```json
{"topic":"HTML and JavaScript","count":5,"difficulty":"easy"}
```
Without an API key, the endpoint returns sample questions. With `OPENAI_API_KEY` configured in `.env`, it attempts live generation.

## API overview
- `GET /api/health` — server status
- `POST /api/register` — create student account
- `POST /api/login` — login and receive JWT
- `GET /api/exams` — published exams (authenticated)
- `GET /api/exams/:id` — exam questions (authenticated)
- `POST /api/exams/:id/submit` — submit answers and calculate marks
- `GET /api/results/me` — student's previous results
- `GET /api/admin/overview` — admin-only counts
- `POST /api/ai/generate` — admin-only AI question generation

## PHP practical
The `php-demo` folder is a separate small PHP + MySQL registration demonstration, included because PHP/MySQL is explicitly present in the syllabus. Follow `php-demo/README.md`.

## Important notes
- This is an academic starter project, not a production examination platform. A production system needs stronger exam integrity controls, audit logging, backups, CSRF strategy where cookie auth is used, and server-side exam timing/attempt limits.
- Never upload `.env` or expose API keys.
- The AI API key is optional and may incur provider charges. Sample questions work without it.
