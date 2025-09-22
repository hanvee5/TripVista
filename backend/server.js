const express = require('express');
const Razorpay = require('razorpay');
const mysql = require("mysql2");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const nodemailer = require('nodemailer');
const path = require("path");
const multer = require('multer');

const fs = require("fs");
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(bodyParser.json());

// ================= JWT SECRET KEY =================
const JWT_SECRET = process.env.JWT_SECRET || "your_very_secret_key_change_this";
const pool = mysql.createPool({
    host: "localhost",
    user: "hari",
    password: "hari5",
    database: "tripvista",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
});

// nodemailer configuration 
// ✅ Nodemailer transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ====================== ROUTES =======================

// 1️⃣ User Registration/Login (users table)
app.post("/api/register", async (req, res) => {
  const { name, email, password } = req.body;

  try {
    // Check if already exists
    const [rows] = await pool.query("SELECT * FROM users WHERE email=?", [email]);
    if (rows.length > 0) {
      return res.status(400).json({ message: "User already exists" });
    }

    // Insert new user
    await pool.query("INSERT INTO users (name, email, password) VALUES (?,?,?)", [
      name,
      email,
      password,
    ]);

    // Send Welcome Email
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: "Welcome to TripVista 🎉",
      text: `Hi ${name}, Welcome to TripVista! We're happy to have you onboard.`,
    });

    res.json({ message: "User registered and email sent" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});


//Feedback section
/// GET all feedbacks
app.get("/api/feedbacks", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM feedbacks ORDER BY id DESC");
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});

// POST new feedback
app.post("/api/feedbacks", async (req, res) => {
  const { name, place, category, review, stars, photos } = req.body;

  try {
    await pool.query(
      "INSERT INTO feedbacks (name, place, category, review, stars, photos) VALUES (?, ?, ?, ?, ?, ?)",
      [name, place, category, review, stars, JSON.stringify(photos)]
    );
    res.json({ message: "Feedback submitted!" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});


// 2️⃣ Booking (bookings table)
app.post("/api/book", async (req, res) => {
  const { userId, place, date } = req.body;

  try {
    // Insert booking
    await pool.query("INSERT INTO bookings (user_id, place, date) VALUES (?,?,?)", [
      userId,
      place,
      date,
    ]);

    // Get user email
    const [rows] = await pool.query("SELECT email, name FROM users WHERE id=?", [userId]);
    if (rows.length === 0) return res.status(404).json({ message: "User not found" });

    const user = rows[0];

    // Send Booking Confirmation
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: "Booking Confirmation ✅",
      text: `Hi ${user.name}, Your booking for ${place} on ${date} is confirmed. Enjoy your trip!`,
    });

    res.json({ message: "Booking created and email sent" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
});



// Razorpay configuration
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID, // Use environment variables for keys
  key_secret: process.env.RAZORPAY_KEY_SECRET, // Use environment variables for keys
});

const authenticateUser = (req, res, next) => {
    const authHeader = req.headers["authorization"];
    if (!authHeader) return res.status(401).json({ error: "No token provided" });

    const token = authHeader.split(" ")[1];
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded; // ✅ { id, username, email }
        next();
    } catch (err) {
        return res.status(401).json({ error: "Invalid token" });
    }
};
const startServer = async () => {
    try {
        await pool.promise().query("SELECT 1");
        console.log("✅ MySQL Connected...");

        // ================= CREATE TABLES IF THEY DON'T EXIST =================
        await pool.promise().execute(`
            CREATE TABLE IF NOT EXISTS admins (
                id INT AUTO_INCREMENT PRIMARY KEY,
                email VARCHAR(150) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL
            )
        `);
        console.log("✅ Admins table ready.");

        await pool.promise().execute(`
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(100),
                email VARCHAR(150) UNIQUE,
                password VARCHAR(255),
                verified BOOLEAN DEFAULT false,
                login_count INT DEFAULT 0,
                last_login DATETIME,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        await pool.promise().query(`
            CREATE TABLE IF NOT EXISTS agents (
                id INT AUTO_INCREMENT PRIMARY KEY,
                agent_name VARCHAR(255) NOT NULL,
                agent_email VARCHAR(255) NOT NULL UNIQUE,
                agent_phone VARCHAR(20),
                place VARCHAR(255),
                state VARCHAR(255),
                is_present BOOLEAN DEFAULT TRUE,
                pricePerHour DECIMAL(10, 2),
                pricePerDay DECIMAL(10, 2),
                specialties TEXT
            );
        `);
        await pool.promise().execute(`
            CREATE TABLE IF NOT EXISTS rooms (
                id INT AUTO_INCREMENT PRIMARY KEY,
                type VARCHAR(100) NOT NULL,
                price DECIMAL(10,2) NOT NULL,
                max_guests INT NOT NULL,
                amenities TEXT
            )
        `);
        await pool.promise().execute(`
            CREATE TABLE IF NOT EXISTS hotel_bookings (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_name VARCHAR(255) NOT NULL,
                email VARCHAR(255),
                phone VARCHAR(50),
                user_state VARCHAR(255),
                user_address VARCHAR(255),
                hotel_name VARCHAR(255),
                checkin DATE,
                checkout DATE,
                guests INT,
                room_type VARCHAR(255),
                price_per_person DECIMAL(10,2),
                num_members INT,
                total_price DECIMAL(10,2),
                booking_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                booked_by VARCHAR(150) NOT NULL
            )
        `);

        await pool.promise().execute(`
            CREATE TABLE IF NOT EXISTS bookings (
                id INT AUTO_INCREMENT PRIMARY KEY,
                agent_name VARCHAR(100),
                agent_email VARCHAR(150),
                agent_phone VARCHAR(50),
                place VARCHAR(150),
                beach_name VARCHAR(150),
                duration VARCHAR(50),
                price DECIMAL(10,2),
                booked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await pool.promise().execute(`
            CREATE TABLE IF NOT EXISTS agent_bookings (
                id INT AUTO_INCREMENT PRIMARY KEY,
                agent_name VARCHAR(100) NOT NULL,
                agent_email VARCHAR(150),
                agent_phone VARCHAR(50),
                place VARCHAR(150),
                hours INT,
                days INT,
                booked_by VARCHAR(100) NOT NULL,
                price DECIMAL(10,2),
                booked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                is_present BOOLEAN DEFAULT false
            )
        `);
       await pool.promise().execute(`
    CREATE TABLE IF NOT EXISTS feedbacks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) NOT NULL,
        message TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        place VARCHAR(150),
        category VARCHAR(50),
        stars INT DEFAULT 0,
        photos JSON
    )
`);

        await pool.promise().execute(`
            CREATE TABLE IF NOT EXISTS payments (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                payment_id VARCHAR(255) NOT NULL,
                amount DECIMAL(10, 2) NOT NULL,
                payment_method VARCHAR(50) NOT NULL,
                transaction_id VARCHAR(255),
                status VARCHAR(50) NOT NULL,
                payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            )
        `);
        console.log("✅ All tables checked/created successfully.");

        // ================= CREATE DEFAULT ADMIN =================
        const defaultEmail = "tripvista@gmail.com";
        const defaultPassword = "tripvista1";
        const hashedPassword = await bcrypt.hash(defaultPassword, 10);
        await pool.promise().execute(
            "INSERT INTO admins (email, password) VALUES (?, ?) ON DUPLICATE KEY UPDATE password = ?",
            [defaultEmail, hashedPassword, hashedPassword]
        );
        console.log(`✅ Default admin ready: ${defaultEmail} / ${defaultPassword}`);

        // ================= NEW: GET TODAY'S HOTEL BOOKINGS FOR LOGGED-IN USER =================
        app.get("/api/today-hotel-bookings/me", authenticateUser, async (req, res) => {
            const sql = `
                SELECT hotel_name AS place, user_name AS bookedBy
                FROM hotel_bookings
                WHERE DATE(booking_date) = CURDATE() AND booked_by = ?
                ORDER BY booking_date ASC
            `;
            try {
                const [results] = await pool.promise().execute(sql, [req.user.email]);
                res.json(results);
            } catch (err) {
                console.error("❌ Error fetching today's hotel bookings:", err);
                res.status(500).json({ success: false, message: err.message });
            }
        });
        

        // ================= NEW: GET TODAY'S AGENT BOOKINGS FOR LOGGED-IN USER =================
        app.get("/api/today-agent-bookings/me", authenticateUser, async (req, res) => {
            const sql = `
                SELECT agent_name, booked_by
                FROM agent_bookings
                WHERE DATE(booked_at) = CURDATE() AND booked_by = ?
                ORDER BY booked_at ASC
            `;
            try {
                const [results] = await pool.promise().execute(sql, [req.user.username]);
                res.json(results);
            } catch (err) {
                console.error("❌ Error fetching today's agent bookings:", err);
                res.status(500).json({ success: false, message: err.message });
            }
        });

        // ================= DASHBOARD OVERVIEW =================
        app.get("/api/overview", async (req, res) => {
            try {
                const [[userCount]] = await pool.promise().query("SELECT COUNT(*) AS totalUsers FROM users");
                const [[agentCount]] = await pool.promise().query("SELECT COUNT(*) AS totalAgents FROM agent_bookings");
                const [[revenueSum]] = await pool.promise().query("SELECT COALESCE(SUM(price),0) AS totalRevenue FROM bookings");
                const [[flightCount]] = await pool.promise().query("SELECT COUNT(*) AS flightBookings FROM bookings WHERE place = 'Flight'");
                res.json({
                    totalUsers: userCount.totalUsers,
                    totalAgents: agentCount.totalAgents,
                    totalRevenue: revenueSum.totalRevenue,
                    flightBookings: flightCount.flightBookings,
                });
            } catch (err) {
                console.error("Overview fetch error:", err);
                res.status(500).json({ message: "Server error", error: err.message });
            }
        });

        // Ensure uploads folder exists
        const uploadDir = path.join(__dirname, "uploads");
        if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
        const storage = multer.diskStorage({
            destination: (req, file, cb) => {
                cb(null, "uploads/");
            },
            filename: (req, file, cb) => {
                cb(null, Date.now() + "-" + file.originalname);
            },
        });
        const upload = multer({ storage });
        app.use("/uploads", express.static(path.join(__dirname, "uploads")));

        // ================= ROOMS API =================
        app.post("/api/available-rooms", async (req, res) => {
            const { guests } = req.body;
            if (!guests) return res.status(400).json({ error: "Guests required" });
            try {
                const [results] = await pool.promise().query(
                    "SELECT * FROM rooms WHERE max_guests >= ?",
                    [guests]
                );
                res.json(results);
            } catch (err) {
                res.status(500).json({ error: err.message });
            }
        });

        // Book a room
        app.post("/api/book-room", async (req, res) => {
            const { userName, email, phone, checkin, checkout, guests, roomType, totalPrice } = req.body;
            if (!userName || !email || !phone || !checkin || !checkout || !guests || !roomType || !totalPrice) {
                return res.status(400).json({ error: "Missing fields" });
            }
            try {
                await pool.promise().execute(
                    `INSERT INTO hotel_bookings (user_name, email, phone, checkin, checkout, guests, room_type, total_price)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [userName, email, phone, checkin, checkout, guests, roomType, totalPrice]
                );
                res.json({ success: true, message: "Booking confirmed!" });
            } catch (err) {
                res.status(500).json({ error: err.message });
            }
        });

        // ================= ADMIN LOGIN =================
        app.post("/admin/login", async (req, res) => {
            const { email, password } = req.body;
            if (!email || !password) {
                return res.status(400).json({ message: "Email and password required" });
            }
            try {
                const sql = "SELECT * FROM admins WHERE email = ?";
                const [results] = await pool.promise().execute(sql, [email]);
                if (results.length === 0) {
                    return res.status(401).json({ message: "Invalid email or password" });
                }
                const admin = results[0];
                const match = await bcrypt.compare(password, admin.password);
                if (!match) {
                    return res.status(401).json({ message: "Invalid email or password" });
                }

                // Generate a JWT for the admin
                const token = jwt.sign(
                    { id: admin.id, email: admin.email, role: 'admin' },
                    JWT_SECRET,
                    { expiresIn: "1h" }
                );

                res.status(200).json({
                    success: true,
                    message: "Login successful",
                    admin: {
                        id: admin.id,
                        email: admin.email
                    },
                    token: token, // Send the token to the frontend
                });
            } catch (err) {
                console.error("Admin login DB error:", err);
                res.status(500).json({ message: "Server error", error: err.message });
            }
        });

        // ================= USER SIGNUP =================
        // 2️⃣ Signup route
 app.post("/user/signup", async (req, res) => {
            const { username, email, password } = req.body;
            if (!username || !email || !password) {
                return res.status(400).json({ message: "All fields are required" });
            }
            try {
                const hashedPassword = await bcrypt.hash(password, 10);
                const sql = "INSERT INTO users (username, email, password) VALUES (?, ?, ?)";
                await pool.promise().execute(sql, [username, email, hashedPassword]);
                res.status(201).json({ message: "Signup successful." });
            } catch (error) {
                if (error.code === "ER_DUP_ENTRY") {
                    return res.status(409).json({ message: "Email already exists" });
                }
                console.error("User signup server error:", error);
                res.status(500).json({ message: "Server error", error: error.message });
            }
        });

        // ================= USER LOGIN =================
        app.post("/user/login", async (req, res) => {
            const { email, password } = req.body;
            if (!email || !password) {
                return res.status(400).json({ message: "Email and password required" });
            }
            const sql = "SELECT * FROM users WHERE email = ?";
            try {
                const [results] = await pool.promise().execute(sql, [email]);
                if (results.length === 0) {
                    return res.status(401).json({ message: "Invalid email or password" });
                }
                const user = results[0];
                const match = await bcrypt.compare(password, user.password);
                if (!match) {
                    return res.status(401).json({ message: "Invalid email or password" });
                }
                const updateSql = "UPDATE users SET login_count = IFNULL(login_count, 0) + 1, last_login = NOW() WHERE id = ?";
                await pool.promise().execute(updateSql, [user.id]);
                const token = jwt.sign(
                    { id: user.id, email: user.email, username: user.username },
                    JWT_SECRET,
                    { expiresIn: "1h" }
                );
                res.status(200).json({
                    message: "Login successful",
                    redirect: "/home",
                    user: {
                        id: user.id,
                        username: user.username,
                        email: user.email,
                        created_at: user.created_at,
                        login_count: (user.login_count || 0) + 1,
                        last_login: new Date().toISOString(),
                        verified: user.verified,
                    },
                    token: token,
                });
            } catch (err) {
                console.error("User login DB error:", err);
                return res.status(500).json({ message: "Server error", error: err.message });
            }
        });

        // ================= USER PASSWORD RESET =================
        app.post("/user/reset-password", async (req, res) => {
            const { email, newPassword } = req.body;
            if (!email || !newPassword) {
                return res.status(400).json({ message: "Email and new password are required." });
            }
            try {
                const [userResults] = await pool.promise().execute("SELECT * FROM users WHERE email = ?", [email]);
                if (userResults.length === 0) {
                    return res.status(404).json({ message: "User not found." });
                }
                const hashedPassword = await bcrypt.hash(newPassword, 10);
                const sql = "UPDATE users SET password = ? WHERE email = ?";
                const [updateResult] = await pool.promise().execute(sql, [hashedPassword, email]);
                if (updateResult.affectedRows > 0) {
                    return res.status(200).json({ message: "Password updated successfully. You can now log in with your new password." });
                } else {
                    return res.status(500).json({ message: "Failed to update password." });
                }
            } catch (err) {
                console.error("Password reset error:", err);
                return res.status(500).json({ message: "Server error", error: err.message });
            }
        });

        // ================= ADMIN ROUTES =================
        app.get("/api/users", async (req, res) => {
            const sql = "SELECT id, username, email, created_at, last_login, login_count, verified FROM users ORDER BY created_at DESC";
            try {
                const [results] = await pool.promise().execute(sql);
                res.json(results);
            } catch (err) {
                console.error("Error fetching users:", err);
                return res.status(500).json({ message: "Database error", error: err.message });
            }
        });

        app.delete("/api/users/:id", async (req, res) => {
            const userId = req.params.id;
            const sql = "DELETE FROM users WHERE id = ?";
            try {
                const [result] = await pool.promise().execute(sql, [userId]);
                if (result.affectedRows === 0) {
                    return res.status(404).json({ message: "User not found" });
                }
                res.json({ message: "User deleted successfully" });
            } catch (err) {
                console.error("Error deleting user:", err);
                return res.status(500).json({ message: "Database error", error: err.message });
            }
        });

        app.put("/api/users/verify/:id", async (req, res) => {
            const userId = req.params.id;
            const sql = "UPDATE users SET verified = true WHERE id = ?";
            try {
                const [result] = await pool.promise().execute(sql, [userId]);
                if (result.affectedRows === 0) {
                    return res.status(404).json({ message: "User not found" });
                }
                res.json({ message: "User verified successfully" });
            } catch (err) {
                console.error("Error verifying user:", err);
                return res.status(500).json({ message: "Database error", error: err.message });
            }
        });
        app.put("/api/agent-status/:agentId", authenticateUser, async (req, res) => {
    const { agentId } = req.params;
    const { is_present } = req.body;
    try {
        const [result] = await pool.promise().query(
            "UPDATE agents SET is_present = ? WHERE id = ?",
            [is_present, agentId]
        );
        if (result.affectedRows > 0) {
            res.status(200).json({ message: "Agent status updated successfully." });
        } else {
            res.status(404).json({ message: "Agent not found." });
        }
    } catch (err) {
        console.error("❌ Error updating agent status:", err);
        res.status(500).json({ error: "Failed to update agent status." });
    }
});

        // ================= BEACH BOOKINGS API =================
        app.post("/api/bookings", async (req, res) => {
            const { agent, beach, duration, price } = req.body;
            if (!agent || !beach || !agent.name || !beach.name || !price) {
                return res.status(400).json({ success: false, message: "Missing required booking details." });
            }
            const sql = "INSERT INTO bookings (agent_name, agent_email, agent_phone, place, beach_name, duration, price) VALUES (?, ?, ?, ?, ?, ?, ?)";
            try {
                const [result] = await pool.promise().execute(sql, [
                    agent.name,
                    agent.email,
                    agent.phone,
                    agent.place,
                    beach.name,
                    duration,
                    price,
                ]);
                res.status(201).json({
                    success: true,
                    id: result.insertId,
                    message: "Booking created successfully",
                });
            } catch (err) {
                console.error("Beach booking insert error:", err);
                return res.status(500).json({ success: false, message: "Database error during booking.", error: err.message });
            }
        });

        app.get("/api/bookings", async (req, res) => {
            const sql = "SELECT * FROM bookings ORDER BY booked_at DESC";
            try {
                const [results] = await pool.promise().execute(sql);
                res.json(results);
            } catch (err) {
                console.error("Error fetching bookings:", err);
                return res.status(500).json({ success: false, message: "DB error", error: err.message });
            }
        });

        // ================= AGENT BOOKINGS API (BookAgent.jsx) =================
        app.post("/api/agent-bookings", async (req, res) => {
            const {
                agentName,
                agentEmail,
                agentPhone,
                place,
                hours,
                days,
                bookedBy,
                price,
            } = req.body;
            if (!agentName || !bookedBy || price === undefined) {
                return res.status(400).json({
                    success: false,
                    message: "Missing required agent booking details. Please provide agentName, bookedBy, and price.",
                });
            }
            const sql = `
                INSERT INTO agent_bookings
                (agent_name, agent_email, agent_phone, place, hours, days, booked_by, price, booked_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
            `;
            try {
                const [result] = await pool.promise().execute(sql, [
                    agentName,
                    agentEmail || "",
                    agentPhone || "",
                    place || "",
                    hours || 0,
                    days || 0,
                    bookedBy,
                    price,
                ]);
                res.status(201).json({
                    success: true,
                    message: "✅ Agent booked successfully!",
                    bookingId: result.insertId,
                });
            } catch (err) {
                console.error("❌ Agent booking insert error:", err);
                return res.status(500).json({
                    success: false,
                    message: "Database error during booking. Please check your data and try again.",
                    error: err.message,
                });
            }
        });

        // ====================== GET ALL AGENT BOOKINGS (FOR ADMIN DASHBOARD) ======================
        // Added `is_present` to the select query to align with the frontend's needs.
        app.get("/api/agent-bookings", async (req, res) => {
            const sql = `
                SELECT
                    id,
                    agent_name AS agent_name,
                    agent_email AS agent_email,
                    agent_phone AS agent_phone,
                    place,
                    hours,
                    days,
                    booked_by AS booked_by,
                    COALESCE(price, 0) AS price,
                    booked_at,
                    is_present
                FROM agent_bookings
                ORDER BY booked_at DESC
            `;
            try {
                const [results] = await pool.promise().execute(sql);
                return res.json(results);
            } catch (err) {
                console.error("❌ Error fetching agent bookings:", err);
                return res.status(500).json({
                    success: false,
                    message: "Database error fetching agent bookings.",
                    error: err.message,
                });
            }
        });

        // ====================== NEW: TOGGLE AGENT STATUS ======================
        // This endpoint is what your `AgentModule` component is looking for.
        app.put("/api/agent-status/:id", authenticateUser, async (req, res) => {
            const agentId = req.params.id;
            const { is_present } = req.body;
            if (typeof is_present !== 'boolean') {
                return res.status(400).json({ success: false, message: "Invalid status value provided." });
            }
            try {
                const sql = "UPDATE agent_bookings SET is_present = ? WHERE id = ?";
                const [result] = await pool.promise().execute(sql, [is_present, agentId]);
                if (result.affectedRows === 0) {
                    return res.status(404).json({ success: false, message: "Agent not found." });
                }
                res.json({ success: true, message: "Agent status updated successfully." });
            } catch (err) {
                console.error("❌ Error updating agent status:", err);
                res.status(500).json({ success: false, message: "Database error while updating status." });
            }
        });



        // ================= HOTEL BOOKING API =================
        app.post("/api/hotel-bookings", authenticateUser, async (req, res) => {
            const { userState, userAddress, hotelName, roomType, price, numMembers } = req.body;
            if (!userState || !userAddress || !hotelName || !roomType || !price || !numMembers) {
                return res.status(400).json({ success: false, message: "Missing required booking details." });
            }
            const sql = `
                INSERT INTO hotel_bookings
                (user_name, email, phone, user_state, user_address, hotel_name, room_type, price_per_person, num_members, booked_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;
            try {
                const [result] = await pool.promise().execute(sql, [
                    req.user.username,
                    req.user.email,
                    req.user.phone || "",
                    userState,
                    userAddress,
                    hotelName,
                    roomType,
                    price,
                    numMembers,
                    req.user.email,
                ]);
                res.status(201).json({
                    success: true,
                    message: "Hotel booked successfully!",
                    bookingId: result.insertId,
                });
            } catch (err) {
                console.error("Hotel booking insert error:", err);
                return res.status(500).json({
                    success: false,
                    message: "Database error during booking.",
                    error: err.message,
                });
            }
        });

        // Get bookings for logged-in user
       // server.js

// ... (existing code above this part)
app.get("/api/agents", async (req, res) => {
            const sql = `
                SELECT
                    id,
                    name,
                    email,
                    phone,
                    place,
                    state,
                    pricePerHour,
                    pricePerDay,
                    specialties
                FROM agents
                ORDER BY name ASC
            `;
            try {
                const [results] = await pool.promise().execute(sql);
                return res.json(results);
            } catch (err) {
                console.error("❌ Error fetching agents:", err);
                return res.status(500).json({
                    success: false,
                    message: "Database error fetching agent data.",
                    error: err.message,
                });
            }
        });


        // Get bookings for logged-in user
        app.get("/api/hotel-bookings", authenticateUser, async (req, res) => {
            const sql = `
                SELECT
                    id,
                    user_name,
                    user_state,
                    hotel_name,
                    checkin,       -- ✅ Corrected: Added checkin
                    checkout,      -- ✅ Corrected: Added checkout
                    price_per_person,
                    num_members
                FROM hotel_bookings
                WHERE booked_by = ?
                ORDER BY booking_date DESC
            `;
            try {
                const [results] = await pool.promise().execute(sql, [req.user.email]);
                const formattedResults = results.map((booking) => ({
                    id: booking.id,
                    userName: booking.user_name,
                    city: booking.user_state,
                    place: booking.hotel_name,
                    checkInDate: booking.checkin,    // ✅ Now uses the correct column
                    checkOutDate: booking.checkout,  // ✅ Now uses the correct column
                    price: parseFloat(booking.price_per_person),
                    numMembers: booking.num_members,
                    status: "Paid",
                }));
                res.json(formattedResults);
            } catch (err) {
                console.error("Error fetching hotel bookings:", err);
                return res.status(500).json({ success: false, message: "Database error", error: err.message });
            }
        });


        // Cancel booking (extra safety: only your booking can be deleted)
        app.delete("/api/hotel-bookings/:id", authenticateUser, async (req, res) => {
            const bookingId = req.params.id;
            try {
                const [result] = await pool.promise().execute("DELETE FROM hotel_bookings WHERE id = ? AND booked_by = ?", [
                    bookingId,
                    req.user.email,
                ]);
                if (result.affectedRows === 0) {
                    return res.status(403).json({ success: false, message: "Not authorized to delete this booking" });
                }
                res.json({ success: true, message: "Booking cancelled successfully" });
            } catch (err) {
                console.error("Cancel booking error:", err);
                return res.status(500).json({ success: false, message: "Database error", error: err.message });
            }
        });

        app.delete("/api/agent-bookings/:id", authenticateUser, async (req, res) => {
            const bookingId = req.params.id;
            const userEmail = req.user.email;
            try {
                const [result] = await pool.promise().execute(
                    "DELETE FROM agent_bookings WHERE id = ? AND booked_by = ?",
                    [bookingId, userEmail]
                );
                if (result.affectedRows === 0) {
                    return res.status(404).json({ message: "Booking not found or you don't have permission to cancel." });
                }
                res.status(200).json({ message: "Agent booking canceled successfully." });
            } catch (err) {
                console.error("Error canceling agent booking:", err);
                res.status(500).json({ message: "Failed to cancel booking." });
            }
        });

        // ====================== NEW: CREATE RAZORPAY ORDER ======================
        app.post("/api/razorpay/order", authenticateUser, async (req, res) => {
            try {
                const { amount, currency = "INR" } = req.body;
                if (!amount) {
                    return res.status(400).json({ message: "Amount is required" });
                }
                const options = {
                    amount: amount * 100, // amount in the smallest currency unit (e.g., paise)
                    currency,
                    receipt: `receipt_${Date.now()}`,
                    notes: {
                        user_id: req.user.id,
                        user_email: req.user.email,
                    },
                };
                const order = await razorpayInstance.orders.create(options);
                res.json(order);
            } catch (error) {
                console.error("Razorpay order creation error:", error);
                res.status(500).json({ message: "Failed to create Razorpay order." });
            }
        });

        // ====================== NEW: VERIFY AND STORE PAYMENT ======================
        app.post("/api/payments/verify", authenticateUser, async (req, res) => {
            const { razorpay_order_id, razorpay_payment_id, razorpay_signature, amount, paymentMethod, transactionId } = req.body;
            const userId = req.user.id;

            const crypto = require('crypto');
            const hmac = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET);
            hmac.update(razorpay_order_id + "|" + razorpay_payment_id);
            const generated_signature = hmac.digest('hex');

            if (generated_signature !== razorpay_signature) {
                return res.status(400).json({ message: "Payment verification failed." });
            }

            try {
                const sql = `
                    INSERT INTO payments (user_id, payment_id, amount, payment_method, transaction_id, status)
                    VALUES (?, ?, ?, ?, ?, 'Completed')
                `;
                const [result] = await pool.promise().execute(sql, [
                    userId,
                    razorpay_payment_id,
                    amount,
                    paymentMethod,
                    transactionId,
                ]);

                res.status(201).json({
                    success: true,
                    message: "Payment verified and recorded successfully!",
                    paymentId: result.insertId,
                });
            } catch (err) {
                console.error("❌ Payment recording error:", err);
                res.status(500).json({
                    success: false,
                    message: "Database error during payment recording.",
                    error: err.message,
                });
            }
        });

        // ====================== ADMIN PAYMENT DASHBOARD ======================
        // This route is protected by the authenticateUser middleware.
        // It's designed to be called by your admin panel after a successful login.
        app.get("/api/admin/payments", authenticateUser, async (req, res) => {
            try {
                // 1. Get Summary Data
                const summarySql = `
                    SELECT 
                        COALESCE(SUM(CASE WHEN DATE(payment_date) = CURDATE() THEN amount ELSE 0 END), 0) AS today_revenue,
                        COALESCE(SUM(amount), 0) AS total_revenue
                    FROM payments;
                `;

                // 2. Get Detailed Payment Records
                // Corrected JOIN condition: p.user_id = u.id
                const detailsSql = `
                    SELECT 
                        p.payment_id,
                        p.amount,
                        p.payment_method,
                        p.transaction_id,
                        p.status,
                        p.payment_date,
                        u.username AS user_name
                    FROM payments p
                    JOIN users u ON p.user_id = u.id
                    ORDER BY p.payment_date DESC;
                `;

                const [summaryResults] = await pool.promise().execute(summarySql);
                const [detailsResults] = await pool.promise().execute(detailsSql);

                const summary = summaryResults[0];
                const payments = detailsResults;

                res.status(200).json({
                    success: true,
                    todayRevenue: summary.today_revenue,
                    totalRevenue: summary.total_revenue,
                    payments: payments
                });

            } catch (err) {
                console.error("❌ Error fetching admin payment data:", err);
                res.status(500).json({
                    success: false,
                    message: "Database error fetching payment data.",
                    error: err.message,
                });
            }
        });

        // ================= START SERVER =================
        const PORT = 8081;
        app.listen(PORT, () => console.log(`🚀 Server is running on port ${PORT}`));
    } catch (err) {
        console.error("❌ Failed to connect to MySQL or start server:", err);
    }
};

startServer();


// Endpoint to create a Razorpay order
app.post('/create-order', async (req, res) => {
  try {
    const options = {
      amount: req.body.amount * 100, // Amount in paise
      currency: 'INR',
      receipt: 'order_rcptid_' + Date.now(),
    };
    const order = await razorpay.orders.create(options);
    res.json(order);
  } catch (error) {
    res.status(500).send(error);
  }
});

// ✅ Multer setup for handling photos (memory storage)
const storage = multer.memoryStorage();
const upload = multer({ storage });




// Endpoint to send a booking confirmation email
app.post('/send-booking-email', (req, res) => {
  const { userEmail, userName, bookingDetails } = req.body;

  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: userEmail,
    subject: 'Your Tourist Booking Confirmation',
    html: `
      <h1>Hello, ${userName}!</h1>
      <p>Thank you for your booking with us.</p>
      <p>Here are your booking details:</p>
      <ul>
        <li><strong>Tour:</strong> ${bookingDetails.tourName}</li>
        <li><strong>Destination:</strong> ${bookingDetails.destination}</li>
        <li><strong>Date:</strong> ${bookingDetails.date}</li>
        <li><strong>Total Cost:</strong> ₹${bookingDetails.cost}</li>
      </ul>
      <p>We look forward to seeing you!</p>
      <p>Best regards,<br>The Tourism Team</p>
    `,
  };
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});