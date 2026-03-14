# 🚀 ASDDS - Complete Setup & Installation Guide

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Step-by-Step Installation](#step-by-step-installation)
3. [Running the Application](#running-the-application)
4. [Verification](#verification)
5. [Troubleshooting](#troubleshooting)

---

## ✅ Prerequisites

### Required Software (MUST INSTALL)

#### 1. Node.js
- **Download**: https://nodejs.org/ (LTS version recommended)
- **Recommended Version**: 14.0 or higher
- **Why**: Required to run the Express server and all dependencies
- **Installation**: Follow the installer for your OS (Windows/Mac/Linux)

#### 2. MongoDB
- **Download**: https://www.mongodb.com/try/download/community
- **Recommended Version**: 4.0 or higher
- **Why**: Database for storing users, assets, drifts, and alerts
- **Installation**: Follow the installer, make sure MongoDB service is running

#### 3. npm (Node Package Manager)
- **Included with Node.js**: You don't need to install separately
- **Verify**: Node.js installation includes npm automatically
- **Version**: Should be 6.0 or higher (comes with Node.js)

### Optional Software (For Advanced Features)

#### 4. OWASP ZAP (For Web Scanning)
- **Download**: https://www.zaproxy.org/download/
- **Why**: Professional web application security scanning
- **Alternative**: Use Docker (see Step 5)
- **Not Required**: System works without it

#### 5. Docker (For ZAP Container)
- **Download**: https://www.docker.com/products/docker-desktop
- **Why**: Easy way to run ZAP without installation
- **Platform**: Windows, Mac, or Linux
- **Not Required**: Optional convenience

#### 6. Git (For Version Control)
- **Download**: https://git-scm.com/
- **Why**: Clone repositories, version control
- **Not Required**: But recommended for developers

### System Requirements

```
Minimum:
├── RAM: 4 GB
├── Disk Space: 2 GB
├── Processor: Dual-core 2.0 GHz
└── OS: Windows 7+, Mac OS 10.10+, or Linux

Recommended:
├── RAM: 8 GB
├── Disk Space: 5 GB
├── Processor: Quad-core 2.5 GHz
└── OS: Windows 10+, Mac OS 11+, or Linux Ubuntu 20.04+
```

---

## 📋 Step-by-Step Installation

### STEP 1: Install Node.js

#### Windows:
```powershell
# 1. Download from https://nodejs.org/
# 2. Run the installer
# 3. Follow the setup wizard (use default settings)
# 4. Restart your computer

# 5. Verify installation (open new PowerShell):
node --version
npm --version

# Expected Output:
# v16.x.x or higher
# 8.x.x or higher
```

#### Mac:
```bash
# Using Homebrew:
brew install node

# Or download from https://nodejs.org/

# Verify:
node --version
npm --version
```

#### Linux (Ubuntu):
```bash
# Update package manager:
sudo apt update
sudo apt upgrade -y

# Install Node.js:
sudo apt install nodejs npm -y

# Verify:
node --version
npm --version
```

---

### STEP 2: Install MongoDB

#### Windows:
```powershell
# 1. Download from https://www.mongodb.com/try/download/community
# 2. Run the installer (choose "Install MongoDB as a Service")
# 3. Follow the setup wizard
# 4. MongoDB will start automatically

# 5. Verify MongoDB is running:
Get-Service MongoDB

# Expected Output: Running
```

#### Mac:
```bash
# Using Homebrew:
brew tap mongodb/brew
brew install mongodb-community

# Start MongoDB:
brew services start mongodb-community

# Verify:
brew services list
```

#### Linux (Ubuntu):
```bash
# Install MongoDB:
sudo apt-get install -y mongodb

# Start MongoDB service:
sudo systemctl start mongodb

# Enable auto-start:
sudo systemctl enable mongodb

# Verify:
sudo systemctl status mongodb
```

---

### STEP 3: Navigate to Project Directory

```powershell
# Windows PowerShell:
cd D:\Project\asdds\asdds

# Or using Command Prompt:
cd D:\Project\asdds\asdds

# Verify you're in correct directory:
pwd  # PowerShell
# or
cd   # Command Prompt

# You should see files like:
# - server.js
# - package.json
# - README.md
```

---

### STEP 4: Install Project Dependencies

```powershell
# Install all npm packages listed in package.json:
npm install

# This will download and install:
# ├── express (web framework)
# ├── mongoose (MongoDB driver)
# ├── jsonwebtoken (JWT auth)
# ├── bcrypt (password hashing)
# ├── speakeasy (2FA/OTP)
# ├── helmet (security headers)
# ├── winston (logging)
# ├── node-cron (scheduled tasks)
# └── ... and 9 more packages

# Expected Output:
# added 200+ packages in X seconds

# Verify installation:
npm list
```

---

### STEP 5: Configure Environment Variables

```powershell
# Copy the example configuration file:
Copy-Item .env.example .env

# Or using Command Prompt:
copy .env.example .env

# Now edit the .env file with your settings:
# Option 1: Open with Notepad++
notepad++ .env

# Option 2: Open with VS Code
code .env

# Option 3: Open with default editor
Start-Process .env
```

### STEP 6: Edit .env File - Required Settings

Open the `.env` file and configure these REQUIRED settings:

```env
# ========================================
# REQUIRED SETTINGS
# ========================================

# MongoDB Connection String
MONGO_URI=mongodb://127.0.0.1:27017/asdds

# JWT Secret Key (change this to a random string!)
# Generate random: openssl rand -base64 32
JWT_SECRET=your-very-secure-random-secret-key-change-this

# Server Settings
NODE_ENV=development
PORT=3000
LOG_LEVEL=info

# ========================================
# OPTIONAL SETTINGS (Leave blank if not using)
# ========================================

# OWASP ZAP Integration
ZAP_HOST=127.0.0.1
ZAP_PORT=8080
ZAP_ENABLED=false

# Email Notifications (SendGrid)
SENDGRID_API_KEY=
ALERT_EMAIL_FROM=
ALERT_EMAIL_TO=

# SMS Notifications (Twilio)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_FROM=
ALERT_SMS_TO=

# Webhook Alerts
ALERT_WEBHOOK=

# IP Enrichment (IPInfo)
IPINFO_TOKEN=
```

---

### STEP 7: Verify Prerequisites are Running

```powershell
# Check Node.js:
node --version
# Should show: v14.0 or higher

# Check npm:
npm --version
# Should show: 6.0 or higher

# Check MongoDB is running:
Get-Service MongoDB
# Should show: Running

# Or check MongoDB connection:
npm list mongoose
# Should show mongoose in the list
```

---

## ▶️ Running the Application

### STEP 1: Open PowerShell/Terminal

```powershell
# Navigate to project:
cd D:\Project\asdds\asdds

# Verify you can see these files:
ls
# Should show:
# - server.js
# - package.json
# - node_modules/
# - config/
# - controllers/
# - models/
# - routes/
```

### STEP 2: Start the Application

```powershell
# Start the server:
npm start

# Expected Output:
# ╔════════════════════════════════════════╗
# ║  Asset Drift Detection System          ║
# ║  Server started successfully           ║
# ║  Port: 3000                            ║
# ║  Environment: development              ║
# ║  Access: http://localhost:3000         ║
# ╚════════════════════════════════════════╝
```

### STEP 3: Keep Server Running

- Leave the PowerShell window open
- Server will continue running as long as window is open
- To stop: Press `Ctrl + C`

---

## ✅ Verification - Test the Application

### Test 1: Health Check (No Authentication Needed)

```powershell
# Open a NEW PowerShell window (keep server running in other window)

# Test the health endpoint:
curl http://localhost:3000/api/health

# Expected Response:
# {"status":"OK","timestamp":"2024-02-01T...","environment":"development"}
```

### Test 2: Register a User

```powershell
# Register a new admin user:
curl -X POST http://localhost:3000/api/auth/register `
  -H "Content-Type: application/json" `
  -d '{
    "username":"admin",
    "password":"SecurePass123!",
    "role":"admin"
  }'

# Expected Response (with otpSecret):
# {"message":"User registered successfully","user":{...},"otpSecret":"..."}
```

### Test 3: Login

```powershell
# Login with the user:
curl -X POST http://localhost:3000/api/auth/login `
  -H "Content-Type: application/json" `
  -d '{
    "username":"admin",
    "password":"SecurePass123!"
  }'

# Expected Response:
# {"message":"OTP sent...","userId":"...","otpToken":"123456"}
```

### Test 4: View Logs

```powershell
# Check audit logs:
Get-Content logs/audit.log -Tail 10

# Should show recent login attempts and requests
```

---

## 📚 Complete Command List (In Order)

### Initial Setup (One Time)
```powershell
# 1. Install Node.js (from https://nodejs.org/)
node --version

# 2. Install MongoDB (from https://www.mongodb.com/)
Get-Service MongoDB

# 3. Navigate to project:
cd D:\Project\asdds\asdds

# 4. Install dependencies:
npm install

# 5. Configure environment:
Copy-Item .env.example .env
notepad++ .env  # Edit with your settings

# 6. Verify prerequisites:
node --version
npm --version
Get-Service MongoDB
```

### Start Application (Every Time You Run)
```powershell
# 1. Navigate to project:
cd D:\Project\asdds\asdds

# 2. Make sure MongoDB is running:
Get-Service MongoDB

# 3. Start the server:
npm start

# 4. In another PowerShell window, test:
curl http://localhost:3000/api/health

# 5. When done, stop server:
# Press Ctrl + C in the server window
```

### Development Tasks
```powershell
# View logs:
Get-Content logs/audit.log

# Clear audit log:
Remove-Item logs/audit.log

# Reinstall dependencies:
Remove-Item node_modules -Recurse -Force
npm install

# Check npm packages:
npm list

# Update packages:
npm update
```

---

## 🐛 Troubleshooting

### Problem: "Cannot find module 'express'"

**Solution**:
```powershell
# Reinstall dependencies:
npm install

# Verify express is installed:
npm list express
```

### Problem: "MongoDB connection failed"

**Solution**:
```powershell
# Check if MongoDB is running:
Get-Service MongoDB

# If not running, start it:
Start-Service MongoDB

# If service doesn't exist, install MongoDB manually:
# Download from https://www.mongodb.com/try/download/community
```

### Problem: "Port 3000 already in use"

**Solution**:
```powershell
# Option 1: Kill process on port 3000:
Get-Process -Name "node" | Stop-Process -Force

# Option 2: Use different port:
# Edit .env and change: PORT=3001
# Then restart: npm start
```

### Problem: "Invalid JWT_SECRET"

**Solution**:
```powershell
# Generate secure random secret:
[System.Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes((New-Guid).ToString()))

# Copy the output to .env:
# JWT_SECRET=<paste-output-here>
```

### Problem: "ENOENT: no such file or directory, open 'logs/audit.log'"

**Solution**:
```powershell
# Create logs directory:
New-Item -ItemType Directory -Path logs -Force

# Restart the server:
# npm start
```

---

## 📖 Important Files to Know

```
Project Root: D:\Project\asdds\asdds
│
├── server.js                    Main application entry point
├── package.json                 Project dependencies
├── .env                         Configuration (CREATE FROM .env.example)
├── .env.example                 Configuration template
│
├── config/
│   └── constants.js            All configuration constants
│
├── controllers/                 Business logic (14 files)
├── models/                      Database schemas (4 files)
├── routes/                      API routes (9 files)
├── middleware/                  Authentication & logging
├── utils/                       Helper functions
│
├── logs/                        Audit logs and reports
├── public/                      Frontend files
├── views/                       HTML templates
│
├── README.md                    API documentation
├── PROJECT_ANALYSIS.md          Technical details
├── .env.example                 Configuration template
└── START_HERE.md               Documentation guide
```

---

## 🔗 Quick Reference Commands

```powershell
# ========== SETUP ==========
cd D:\Project\asdds\asdds              # Navigate to project
npm install                             # Install dependencies
Copy-Item .env.example .env            # Setup configuration
notepad++ .env                         # Edit configuration

# ========== RUNNING ==========
npm start                              # Start server (keep running)
npm stop                               # Stop server
npm restart                            # Restart server

# ========== TESTING ==========
curl http://localhost:3000/api/health # Test health endpoint
npm test                               # Run tests (if available)
npm run lint                           # Run linter (if available)

# ========== DEBUGGING ==========
Get-Content logs/audit.log             # View audit logs
Get-Content logs/audit.log -Tail 20   # View last 20 lines
Remove-Item logs/audit.log             # Clear logs
npm list                               # List all packages
npm list --depth=0                     # List top-level packages

# ========== CLEANING ==========
Remove-Item node_modules -Recurse      # Remove dependencies
Remove-Item package-lock.json          # Remove lock file
npm install                            # Reinstall fresh

# ========== SERVICES ==========
Start-Service MongoDB                  # Start MongoDB
Stop-Service MongoDB                   # Stop MongoDB
Get-Service MongoDB                    # Check MongoDB status
Restart-Service MongoDB                # Restart MongoDB

# ========== PROCESSES ==========
Get-Process node                       # List node processes
Stop-Process -Name node -Force         # Kill node processes
Get-NetTCPConnection -LocalPort 3000  # Check port 3000
```

---

## 📋 Pre-Installation Checklist

Before running the application, ensure:

- [ ] Node.js is installed (v14+)
- [ ] npm is installed (v6+)
- [ ] MongoDB is installed and running
- [ ] Project files are in `D:\Project\asdds\asdds`
- [ ] `.env` file created from `.env.example`
- [ ] MongoDB connection string configured in `.env`
- [ ] JWT_SECRET configured in `.env`
- [ ] All dependencies installed (`npm install`)
- [ ] `logs/` directory exists
- [ ] No other service running on port 3000

---

## 🎯 First Time Running - Quick Start

### 5-Minute Setup:

```powershell
# 1. Prerequisites installed? (5 min)
# Node.js, npm, MongoDB - if not, install first

# 2. Navigate to project (1 sec):
cd D:\Project\asdds\asdds

# 3. Setup configuration (1 min):
Copy-Item .env.example .env
notepad++ .env
# Set MONGO_URI and JWT_SECRET, then save

# 4. Install dependencies (2 min):
npm install

# 5. Start the server (1 min):
npm start

# 6. Test it's working (1 sec):
# In another PowerShell:
curl http://localhost:3000/api/health
```

---

## 📞 When Something Goes Wrong

1. **Check server is running**: Look at PowerShell window - any error messages?
2. **Check MongoDB is running**: `Get-Service MongoDB` should show "Running"
3. **Check .env file**: Open and verify MONGO_URI and JWT_SECRET are set
4. **Check logs**: `Get-Content logs/audit.log`
5. **Restart everything**: Stop server, restart MongoDB, restart server
6. **Clean and reinstall**: `Remove-Item node_modules -Recurse`, then `npm install`

---

## ✨ Next Steps After Installation

1. **Read Documentation**: Open `START_HERE.md`
2. **Review API Endpoints**: Check `README.md`
3. **Test API Examples**: Use curl examples from `README.md`
4. **Explore Code**: Review files in `controllers/` directory
5. **Configure Services**: Set up notifications if needed

---

## 🚀 You're Ready!

Once you've completed all steps above, your ASDDS system is ready to:
- ✅ Detect configuration drifts
- ✅ Scan for vulnerabilities
- ✅ Manage security alerts
- ✅ Suggest remediation actions

**Happy scanning!**

---

**Last Updated**: February 1, 2024  
**Version**: 1.0.0 Production Ready  
**Questions?** See `START_HERE.md` or `README.md`
