# TaskFlow REST API

A modern, enterprise-grade Node.js REST API base designed for scalability, security, and developer efficiency. Built with a clean architecture, consistent naming conventions, and advanced features for robust application development.

## 🚀 Project Overview

**TaskFlow** provides a comprehensive foundation for managing tasks. It features a modular structure, advanced validation, centralized logging, and flexible storage integrations.

## 📁 Project Structure

```text
.
├── server.js               # Application entry point & cluster management
├── src/
│   ├── app.js              # Express application configuration
│   ├── config/             # Environment & application constants
│   ├── controllers/        # Request handlers (logic layer)
│   ├── helpers/            # Reusable business logic helpers
│   ├── logger/             # Multi-level logging system
│   ├── middleware/         # Express middleware (auth, validation, etc.)
│   ├── model/              # Data models & soft-delete system
│   ├── repository/         # Data access abstraction layer
│   ├── routes/             # API route definitions (v1, etc.)
│   ├── services/           # Business logic service layer
│   ├── types/              # Type definitions & validation engine
│   ├── utils/              # Infrastructure utilities (DB, HTTP, etc.)
│   └── validations/        # Joi validation schemas
├── public/                 # Static assets
├── uploads/                # Local file storage
└── package.json            # Dependencies & scripts
```

## ✨ Key Features

- **Scalable Architecture**: MVC pattern with Service and Repository layers for clean separation of concerns.
- **Cluster Mode**: Built-in support for Node.js clustering to utilize multi-core processors.
- **Advanced Validation**: Universal validation engine combining Joi schemas with runtime type checking.
- **Multi-Provider Storage**: Native support for Local, AWS S3, and DigitalOcean Spaces.
- **Robust Database Utilities**: Fluent query builder and direct DB functions with connection pooling.
- **Soft Delete System**: Integrated "trash" functionality for safe data management.
- **Enterprise-Grade Logging**: Multi-level logging (ERROR to TRACE) with module-specific contexts and sanitization.
- **Security First**: JWT authentication, PBKDF2 password hashing, rate limiting, and security headers (Helmet).
- **Automation Ready**: Database migration system and automated backup utility.

## 🛠️ Technology Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MySQL 2
- **Rate Limiting**
- **Security**: JWT, Passport, Helmet
- **Validation**: Joi
- **Communication**: Nodemailer

## ⚙️ Configuration

The application uses environment variables for configuration. See `.env.sample` for all available options.

### Environment Variables

```bash
# General Application Settings
NODE_ENV=development
PORT=3000

# Database Configuration
MYSQL_HOST=localhost
MYSQL_USER=root
MYSQL_PASSWORD=your-password
MYSQL_DATABASE=your-database

# JWT Configuration
JWT_SECRET_KEY=your-secret-key

# Logging Configuration
LOG_ENABLED=true       # Set false to disable all logging
DEBUG_ENABLED=true     # Set false to disable debug utilities
DEBUG_SECRET_KEY=your-debug-secret   # Optional: fallback access key for debug-protected routes
LOG_LEVEL=DEBUG        # ERROR/WARN/INFO/DEBUG/TRACE/OFF (OFF silences logs)
LOG_TO_CONSOLE=true
LOG_TO_FILE=false

# SQL Printing Configuration
SQL_PRINT_ENABLED=false # Enable SQL query printing for debugging in production only

# Mail Configuration
SENDERHOSTNAME=smtp.gmail.com
SENDERPORT=587
SENDERSECURE=false
SENDEREMAIL=your-email@example.com
SENDEREMAILPWD=your-email-password

# API URLs
BASE_URL=http://localhost:3000
PORTAL_BASE_URL=http://localhost:5001

# Runtime Variables (set by application)
USER_ID=null
ip=null
```

#### Environment Variable Descriptions

**General Settings**

- `NODE_ENV` - Application environment (development/production) - Default: `development`
- `PORT` - Server port number - Default: `3000`

**Database**

- `MYSQL_HOST` - MySQL database host - Default: `localhost`
- `MYSQL_USER` - MySQL username - Default: `root`
- `MYSQL_PASSWORD` - MySQL password - Required: Yes
- `MYSQL_DATABASE` - MySQL database name - Required: Yes

**Security**

- `JWT_SECRET_KEY` - JWT secret key for token signing - Required: Yes
- `DEBUG_SECRET_KEY` - Optional debug access key used by middleware to allow access to certain routes without a JWT when supplied via `x-secret-key` header or `secretKey` query parameter. Intended for temporary diagnostics in non-production environments.

**Logging**

- `LOG_ENABLED` - Master switch for logging - Optional: true/false
- `DEBUG_ENABLED` - Master switch for debug utilities - Optional: true/false
- `DEBUG_SECRET_KEY` - See Security section for behavior and usage
- `LOG_LEVEL` - Logging level (ERROR/WARN/INFO/DEBUG/TRACE/OFF) - Default: empty
- `LOG_TO_CONSOLE` - Enable console logging - Default: `true`
- `LOG_TO_FILE` - Enable file logging - Default: `false`

**SQL Printing**

- `SQL_PRINT_ENABLED` - Enable SQL query printing for debugging - Default: `false`

**Email**

- `SENDERHOSTNAME` - SMTP server hostname - Default: `smtp.gmail.com`
- `SENDERPORT` - SMTP server port - Default: `587`
- `SENDERSECURE` - Use secure SMTP connection - Default: `false`
- `SENDEREMAIL` - Email address for sending emails - Required: Yes
- `SENDEREMAILPWD` - Email password or app password - Required: Yes

**URLs**

- `BASE_URL` - Base URL for the application - Default: `http://localhost:3000`
- `PORTAL_BASE_URL` - Portal base URL - Default: `http://localhost:5001`

**Runtime Variables**

- `USER_ID` - Current user ID (set by application) - Default: `null`
- `ip` - Client IP address (set by application) - Default: `null`

## 🚀 Getting Started

### 1. Installation

```bash
npm install
```

### 2. Environment Setup

```bash
cp .env.sample .env
# Configure your variables in .env
```

### 3. Database Migration

```bash
# Run pending migrations
use DB and postman file from root directory.
tm_psiborg_db.sql
tm.postman_collection.json
```

### 4. Run the Application

```bash
# Production mode
npm start

# Development mode (with nodemon)
npm run dev
```

## 📚 API Endpoints (v1)

The API is versioned under `/v1/`. Core modules include:

- **Admin**: `/v1/admin` - Administrative operations
- **Auth**: `/v1/auth` - Authentication & Registration
- **Tasks**: `/v1/task` - Task management
- **Teams**: `/v1/team` - Team management
- **Users**: `/v1/user` - User profile & management

## 📝 License

This project is licensed under the **ISC License**.

---

_Built with ❤️ for scalability and performance._
