# 🧳 TripVista — Designed by Kamalini and Hariini

A modular ReactJS interface for flight search and user authentication, built with precision and emotional clarity. This project includes dynamic calendar logic, modal selectors, and summary updates — all styled for a compact, dark-themed layout.

---

## 🔧 Features

- 🔐 **Authentication**
  - Login, Signup, Forgot Password
  - Input validation (email, password, empty fields)
  - Error messages and field-level feedback

- ✈️ **Flight Search**
  - From/To airport selectors
  - Calendar pickers for departure and return
  - Passenger and class selectors
  - Summary panel updates dynamically

- 🧱 **UI Components**
  - `Navbar.jsx`
  - `Login.jsx`, `Signup.jsx`, `ForgotPassword.jsx`
  - `FlightSearch.jsx`, `CalendarPopup.jsx`, `PassengerModal.jsx`

---

## 🛠️ Commands

# Clone the repository
git clone https://github.com/your-username/your-repo-name.git
cd your-repo-name

# Install dependencies
npm install

# Start the development server
npm start

🌐 Push Project to GitHub

# Configure Git to Handle Line Endings Automatically
git config core.autocrlf true

# Initialize Git (if not already done)
git init

# Add all files
git add .

# Commit your changes
git commit -m "Update"

# Push to GitHub
git push origin main

## MySQL Table Creation Commands

 # -- Create the database
CREATE DATABASE signup;
USE signup;

# -- Create users table
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  login_count INT DEFAULT 0,
  last_login DATETIME DEFAULT NULL,
  verified TINYINT(1) DEFAULT 0
);
REATE TABLE admin (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL
);
 CREATE TABLE admins (
    ->   id INT AUTO_INCREMENT PRIMARY KEY,
    ->   email VARCHAR(150) NOT NULL UNIQUE,
    ->   password VARCHAR(255) NOT NULL
    -> );
Query OK, 0 rows affected (0.08 sec)
-- Table: hotels
CREATE TABLE hotels (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    place VARCHAR(255) NOT NULL,
    state VARCHAR(255) NOT NULL,
    address VARCHAR(255) NOT NULL,
    per_person_room_rent DECIMAL(10, 2) NOT NULL,
    family_room_rent DECIMAL(10, 2) NOT NULL,
    rating DECIMAL(2, 1) NOT NULL,
    description TEXT,
    image_url VARCHAR(255)
);

-- Table: bookings
CREATE TABLE bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hotel_id INT,
    user_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    check_in_date DATE,
    check_out_date DATE,
    num_guests INT,
    payment_optional BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (hotel_id) REFERENCES hotels(id)
);
mysql> INSERT INTO admins (email, password) VALUES ('kani@gmail.com','kani31'); 


CREATE TABLE favorites (
    ->   id INT AUTO_INCREMENT PRIMARY KEY,
    ->   user_id INT,
    ->   tour_name VARCHAR(255),
    ->   created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    -> );
#  Create flight_search table
CREATE TABLE flight_search (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  from_airport VARCHAR(100),
  to_airport VARCHAR(100),
  departure_date DATE,
  return_date DATE,
  passengers INT DEFAULT 1,
  travel_class VARCHAR(50),
  searched_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

# Show tables
SHOW TABLES;

# Select data
SELECT * FROM users;
SELECT * FROM flight_search;
today
npm install react-datepicker