/*import express from "express";
import pool from "./db.js"; // MySQL pool
import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();
const router = express.Router();

// Nodemailer transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Feedback submission route
router.post("/", async (req, res) => {
  const { name, email, message, place, category, stars } = req.body;

  try {
    // Insert into DB
    const [result] = await pool.query(
      "INSERT INTO feedbacks (name, email, message, place, category, stars) VALUES (?, ?, ?, ?, ?, ?)",
      [name, email, message, place, category, stars]
    );

    // Send email to user
    const mailOptions = {
      from: `"TripVista Feedback" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Thank you for your feedback!",
      html: `
        <h2>Hi ${name},</h2>
        <p>Thank you for your feedback on ${place}!</p>
        <p>Your message: ${message}</p>
        <p>Rating: ${stars} ⭐</p>
        <p>We will get back to you soon.</p>
        <br>
        <p>— TripVista Team</p>
      `,
    };

    await transporter.sendMail(mailOptions);

    res.status(200).json({ success: true, message: "Feedback submitted & email sent!" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

export default router;*/
