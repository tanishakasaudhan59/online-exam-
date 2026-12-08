CREATE DATABASE IF NOT EXISTS online_exam;
USE online_exam;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student','admin') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS exams (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  description TEXT,
  duration_minutes INT NOT NULL DEFAULT 30,
  total_marks INT NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  exam_id INT NOT NULL,
  question_text TEXT NOT NULL,
  option_a VARCHAR(500) NOT NULL,
  option_b VARCHAR(500) NOT NULL,
  option_c VARCHAR(500) NOT NULL,
  option_d VARCHAR(500) NOT NULL,
  correct_option ENUM('A','B','C','D') NOT NULL,
  marks INT NOT NULL DEFAULT 1,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS results (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  exam_id INT NOT NULL,
  score INT NOT NULL,
  total_marks INT NOT NULL,
  percentage DECIMAL(5,2) GENERATED ALWAYS AS (score * 100.0 / NULLIF(total_marks,0)) STORED,
  answers_json JSON,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (exam_id) REFERENCES exams(id)
);

INSERT INTO exams (title,description,duration_minutes,total_marks,is_published)
SELECT 'Web Technology Fundamentals','Sample examination covering HTML, JavaScript, servers and security.',10,5,TRUE
WHERE NOT EXISTS (SELECT 1 FROM exams WHERE title='Web Technology Fundamentals');

INSERT INTO questions (exam_id,question_text,option_a,option_b,option_c,option_d,correct_option,marks)
SELECT e.id,'Which language structures a web page?','HTML','CSS','SQL','PHP','A',1 FROM exams e
WHERE e.title='Web Technology Fundamentals' AND NOT EXISTS (SELECT 1 FROM questions q WHERE q.exam_id=e.id);
INSERT INTO questions (exam_id,question_text,option_a,option_b,option_c,option_d,correct_option,marks)
SELECT e.id,'Which language adds browser interactivity?','XML','JavaScript','SQL','PHP','B',1 FROM exams e
WHERE e.title='Web Technology Fundamentals' AND (SELECT COUNT(*) FROM questions q WHERE q.exam_id=e.id)<2;
INSERT INTO questions (exam_id,question_text,option_a,option_b,option_c,option_d,correct_option,marks)
SELECT e.id,'Which runtime can create an HTTP server?','Photoshop','Node.js','Excel','Figma','B',1 FROM exams e
WHERE e.title='Web Technology Fundamentals' AND (SELECT COUNT(*) FROM questions q WHERE q.exam_id=e.id)<3;
INSERT INTO questions (exam_id,question_text,option_a,option_b,option_c,option_d,correct_option,marks)
SELECT e.id,'Which SQL statement reads data?','SELECT','DROP','UPDATE','DELETE','A',1 FROM exams e
WHERE e.title='Web Technology Fundamentals' AND (SELECT COUNT(*) FROM questions q WHERE q.exam_id=e.id)<4;
INSERT INTO questions (exam_id,question_text,option_a,option_b,option_c,option_d,correct_option,marks)
SELECT e.id,'How should passwords be stored?','Plain text','In a public file','As secure hashes','In page HTML','C',1 FROM exams e
WHERE e.title='Web Technology Fundamentals' AND (SELECT COUNT(*) FROM questions q WHERE q.exam_id=e.id)<5;
