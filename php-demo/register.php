<?php
require "db.php";
$message = "";
if ($_SERVER["REQUEST_METHOD"] === "POST") {
  $name = trim($_POST["name"] ?? ""); $email = strtolower(trim($_POST["email"] ?? ""));
  $password = $_POST["password"] ?? "";
  if ($name === "" || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
    $message = "Please enter valid details and a password of at least 8 characters.";
  } else {
    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $conn->prepare("INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'student')");
    $stmt->bind_param("sss", $name, $email, $hash);
    $message = $stmt->execute() ? "Registration saved successfully." : "Could not save registration. The email may already exist.";
    $stmt->close();
  }
}
?>
<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PHP Student Registration</title>
<style>body{font:16px Arial;background:#f2f4ef;padding:40px}main{max-width:420px;margin:auto;background:white;padding:28px;border-radius:10px}input,button{box-sizing:border-box;width:100%;padding:12px;margin:8px 0}button{background:#17221e;color:white;border:0}</style>
<main><h1>Student registration</h1><p>PHP + MySQL practical demonstration</p><form method="post"><input name="name" placeholder="Full name" required><input name="email" type="email" placeholder="Email" required><input name="password" type="password" minlength="8" placeholder="Password (8+ characters)" required><button>Register</button></form><p><?= htmlspecialchars($message, ENT_QUOTES, "UTF-8") ?></p></main></html>
