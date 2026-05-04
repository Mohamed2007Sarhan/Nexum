-- Nexum Database Schema
-- Run this to initialize the database

CREATE DATABASE IF NOT EXISTS nexum_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE nexum_db;

-- Users
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('queen','king','servant','maid','free') DEFAULT 'free',
    anonymous_mode TINYINT(1) DEFAULT 0,
    bio TEXT,
    avatar_url VARCHAR(500),
    reputation INT DEFAULT 0,
    location_privacy ENUM('private','approximate','public') DEFAULT 'private',
    lat DECIMAL(10,7),
    lng DECIMAL(10,7),
    location_label VARCHAR(100),
    public_key TEXT,  -- ECDH public key for E2E encryption
    is_active TINYINT(1) DEFAULT 1,
    accepted_rules TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Posts (feed)
CREATE TABLE IF NOT EXISTS posts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    content TEXT NOT NULL,
    content_encrypted TINYINT(1) DEFAULT 0,
    visibility ENUM('public','followers','private') DEFAULT 'public',
    post_type ENUM('regular','ritual','announcement','event') DEFAULT 'regular',
    image_url VARCHAR(500),
    likes INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Post Reactions
CREATE TABLE IF NOT EXISTS post_reactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    user_id INT NOT NULL,
    reaction ENUM('bow','loyalty','crown','heart','worship') DEFAULT 'heart',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_reaction (post_id, user_id),
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Messages (E2E Encrypted)
CREATE TABLE IF NOT EXISTS messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sender_id INT NOT NULL,
    receiver_id INT,
    room_id INT,
    encrypted_content TEXT NOT NULL,  -- AES-GCM encrypted blob
    iv VARCHAR(100) NOT NULL,          -- Initialization vector (base64)
    ephemeral_public_key TEXT,         -- Sender ephemeral ECDH key (for ECDHE)
    is_read TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Chat Rooms / Chambers
CREATE TABLE IF NOT EXISTS rooms (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100),
    description TEXT,
    room_type ENUM('public_hall','private_chamber','ritual') DEFAULT 'public_hall',
    created_by INT,
    is_encrypted TINYINT(1) DEFAULT 1,
    max_members INT DEFAULT 100,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Room Members
CREATE TABLE IF NOT EXISTS room_members (
    room_id INT NOT NULL,
    user_id INT NOT NULL,
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (room_id, user_id),
    FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Connections (follow/loyalty)
CREATE TABLE IF NOT EXISTS connections (
    id INT AUTO_INCREMENT PRIMARY KEY,
    follower_id INT NOT NULL,
    following_id INT NOT NULL,
    status ENUM('following','loyal','devoted') DEFAULT 'following',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_connection (follower_id, following_id),
    FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Events / Rituals
CREATE TABLE IF NOT EXISTS events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    title_ar VARCHAR(200),
    description TEXT,
    description_ar TEXT,
    event_type ENUM('ritual','gathering','announcement','ceremony') DEFAULT 'gathering',
    created_by INT,
    scheduled_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Insert default public rooms
INSERT INTO rooms (name, description, room_type, created_by) VALUES
('The Grand Hall', 'Main public gathering space', 'public_hall', NULL),
('Queens Court', 'The sacred space of Queens', 'public_hall', NULL),
('The Ritual Chamber', 'Sacred ceremonies and rituals', 'ritual', NULL);
