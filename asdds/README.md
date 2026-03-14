# Asset Drift Detection System (ASDDS)

A comprehensive security and asset management platform for detecting configuration drifts, vulnerabilities, and security threats in real-time.

## ✨ Features

### 🔐 Authentication & Authorization
- User registration with role-based access control (Admin/Viewer)
- Two-Factor Authentication (2FA) using TOTP
- JWT-based session management with 1-hour expiration
- Comprehensive audit logging

### 🎯 Asset Management
- Asset baseline creation and management
- DNS lookups, port scanning, banner grabbing
- Encrypted credential storage
- Asset enrichment and IP intelligence

### 🔍 Scanning & Detection
- **Local System Scanning**: Windows/Linux security assessment
- **Network Scanning**: Port discovery and service enumeration
- **Web Application Scanning**: Spider, crawl, vulnerability testing
- **OWASP ZAP Integration**: Professional-grade web scanning
- **Lightweight Scanner**: Fast vulnerability detection

### 📊 Drift Detection
- Automatic change detection from baseline
- Real-time severity assessment
- Historical tracking and reporting

### ⚠️ Alert Management
- Smart alert creation and aggregation
- Multiple notification channels:
  - Webhook integration
  - SendGrid email
  - Twilio SMS
- Alert lifecycle management
- Bulk operations

### 🔧 Remediation
- Intelligent fix suggestions
- Automated remediation guidance
- Drift approval workflow

### 🗺️ Attack Surface Mapping
- Complete asset inventory visibility
- Port and service exposure analysis
- Server detection and fingerprinting

## 🚀 Quick Start

### Installation

```bash
cd d:\Project\asdds\asdds
npm install
cp .env.example .env
# Edit .env with your configuration
npm start
```

Server runs on `http://localhost:3000`

### Configuration

```env
MONGO_URI=mongodb://127.0.0.1:27017/asdds
JWT_SECRET=your-secure-random-secret-key
ZAP_HOST=127.0.0.1
ZAP_PORT=8080
ZAP_ENABLED=true

# Optional: Notifications
ALERT_WEBHOOK=https://webhook.site/...
SENDGRID_API_KEY=SG.xxxxxxxx
ALERT_EMAIL_FROM=alerts@example.com
ALERT_EMAIL_TO=team@example.com
```

## 📡 API Endpoints

### Authentication
```
POST   /api/auth/register       Register new user
POST   /api/auth/login          Login (returns OTP)
POST   /api/auth/verify         Verify OTP → JWT token
POST   /api/auth/refresh        Refresh JWT token
```

### Assets & Baseline
```
POST   /api/baseline/create     Create asset baseline
PUT    /api/baseline/update     Update baseline
GET    /api/attack-surface      List assets with enrichment
```

### Scanning
```
POST   /api/scan/start          Start local system scan
POST   /api/scan/progress       Stream scan progress (SSE)
POST   /api/scan/web/start      Start web application scan
GET    /api/scan/web/report     Get web scan results
```

### Drift & Fix Management
```
GET    /api/drift/list          List detected drifts
GET    /api/fix/:id/suggest     Get remediation suggestions
POST   /api/fix/:id/apply       Apply automated fix
PUT    /api/fix/:id/approve     Approve and resolve drift
```

### Alerts
```
GET    /api/alerts              List alerts (filters: status, archived)
POST   /api/alerts/create       Create manual alert
POST   /api/alerts/:id/ack      Acknowledge alert
POST   /api/alerts/:id/dismiss  Dismiss alert
POST   /api/alerts/bulk         Bulk alert operations
```

### OWASP ZAP Integration
```
POST   /api/zap/start           Start ZAP spider+active scan
GET    /api/zap/scans           List all ZAP scans
GET    /api/zap/scans/:id       Get scan status and progress
GET    /api/zap/scans/:id/report Download HTML report
```

## 🔧 ZAP Integration

Run OWASP ZAP in Docker:
```powershell
docker run -u zap -p 127.0.0.1:8080:8080 -i owasp/zap2docker-stable `
  zap.sh -daemon -host 0.0.0.0 -port 8080 -config api.disablekey=true
```

Then use `/api/zap/start` endpoint with target URL.

## 🛡️ Security Features

✅ Helmet.js security headers  
✅ Rate limiting (100 req/15min)  
✅ Password hashing (Bcrypt 10 rounds)  
✅ 2FA authentication (TOTP)  
✅ JWT token validation  
✅ Comprehensive audit logging  
✅ Role-based access control  
✅ SQL/NoSQL injection prevention  
✅ XSS protection  

## ⏰ Scheduled Tasks

| Task | Schedule | Purpose |
|------|----------|---------|
| System Scan | Every hour (0 * * * *) | Detect configuration drifts |
| Attack Detection | Every 5 min (*/5 * * * *) | Analyze logs for threats |

## 📊 Database Schema

### User
- `username`: String (unique)
- `password`: String (hashed with bcrypt)
- `role`: 'admin' \| 'viewer'
- `otpSecret`: String (base32 encoded for 2FA)

### Asset
- `type`: String (domain, ip, port, cloud, etc.)
- `value`: String (actual asset value/address)
- `baseline`: Boolean (true for baseline assets)
- `encryptedData`: String (optional encrypted details)

### Drift
- `changeType`: String (open_port, vulnerability, system_vulnerability, etc.)
- `assetType`: String
- `assetValue`: String
- `severity`: 'low' \| 'medium' \| 'high' \| 'critical'
- `description`: String
- `timestamp`: Date
- `resolved`: Boolean
- `metadata`: Mixed (additional scan data)
- `evidence`: Mixed (scan evidence)

### Alert
- `type`: String (vulnerability, authentication_bruteforce, etc.)
- `message`: String (alert description)
- `severity`: 'low' \| 'medium' \| 'high'
- `data`: Object (additional context)
- `status`: 'open' \| 'acknowledged' \| 'dismissed'
- `archived`: Boolean
- `acknowledgedBy`: String (user who acknowledged)
- `acknowledgedAt`: Date
- `dismissedAt`: Date
- `archivedAt`: Date

## 📁 Project Structure

```
asdds/
├── config/
│   └── constants.js            # Centralized configuration
├── controllers/                # Business logic
│   ├── authControllers.js      # Authentication
│   ├── scanController.js       # System scanning
│   ├── driftController.js      # Drift management
│   ├── alertController.js      # Alert handling
│   ├── fixController.js        # Remediation
│   ├── zapController.js        # ZAP integration
│   ├── webScanner.js           # Web scanning
│   ├── lightweightScannerController.js
│   ├── attackSurfaceController.js
│   └── ...
├── models/                     # MongoDB schemas
│   ├── User.js
│   ├── Asset.js
│   ├── Drift.js
│   └── Alert.js
├── routes/                     # API routes
│   ├── auth.js
│   ├── baseline.js
│   ├── scan.js
│   ├── drift.js
│   ├── alerts.js
│   └── ...
├── middleware/                 # Auth, validation, logging
│   └── auth.js                # JWT authentication
├── utils/
│   └── helpers.js             # Utility functions
├── public/                    # Frontend HTML/CSS/JS
├── views/                     # View templates
├── logs/                      # Audit logs and reports
├── .env.example               # Environment template
└── server.js                  # Express application entry
```

## 🚨 Troubleshooting

### MongoDB Connection Failed
```bash
# Ensure MongoDB is running
mongod

# Verify connection string
echo $env:MONGO_URI
# Should be: mongodb://127.0.0.1:27017/asdds
```

### Port Already in Use
```bash
set PORT=3001
npm start
```

### Authentication Not Working
- Verify JWT_SECRET is set in .env
- Check token hasn't expired (1 hour)
- Ensure Bearer token format in Authorization header

### ZAP Integration Issues
- Verify ZAP is running: `curl http://127.0.0.1:8080`
- Check ZAP_HOST and ZAP_PORT in .env
- For key-required ZAP, set ZAP_API_KEY
- Disable key requirement with: `-config api.disablekey=true`

### Scan Performance Issues
- Use `enrich=0` for faster asset listing
- Limit web scan scope to critical endpoints
- Adjust timeout values in config/constants.js
- Monitor system resources during scans

## 📝 Configuration Details

### Environment Variables

See `.env.example` for all available options:

```env
# Server
NODE_ENV=development              # development|production
PORT=3000                         # Server port
LOG_LEVEL=info                    # Logging level

# Database
MONGO_URI=mongodb://...           # MongoDB connection

# JWT
JWT_SECRET=your-secret-key        # Change in production!

# ZAP (Optional)
ZAP_HOST=127.0.0.1
ZAP_PORT=8080
ZAP_ENABLED=true
ZAP_API_KEY=                      # Optional

# Notifications (Optional)
ALERT_WEBHOOK=https://...
SENDGRID_API_KEY=SG....
ALERT_EMAIL_FROM=alerts@...
ALERT_EMAIL_TO=team@...
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_FROM=+1...
ALERT_SMS_TO=+1...

# Enrichment (Optional)
IPINFO_TOKEN=...
```

## 🔄 API Examples

### Register and Login
```bash
# Register
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "SecurePass123!",
    "role": "admin"
  }'

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "SecurePass123!"
  }'

# Verify OTP (use token from login response)
curl -X POST http://localhost:3000/api/auth/verify \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "<userId>",
    "otp": "123456"
  }'
```

### Get Alerts
```bash
curl http://localhost:3000/api/alerts \
  -H "Authorization: Bearer <token>"
```

### Start Local Scan
```bash
curl -X POST http://localhost:3000/api/scan/start \
  -H "Authorization: Bearer <token>"
```

## 📚 Development

### Running in Development Mode
```bash
set NODE_ENV=development
npm start
```

### Viewing Audit Logs
```bash
# Real-time audit trail
type logs\audit.log

# View all log files
dir logs\
```

### Enabling Debug Logging
```bash
set LOG_LEVEL=debug
npm start
```

## 🤝 Contributing

1. Follow existing code patterns and style
2. Add JSDoc comments for new functions
3. Update README for new features
4. Test thoroughly before submitting
5. Maintain backward API compatibility

## 📄 License

ISC

## 🆘 Support

For issues or questions:

1. **Check Documentation**: Review this README first
2. **View Logs**: Examine `logs/audit.log` for errors
3. **Enable Debug**: Set `LOG_LEVEL=debug` for detailed output
4. **Verify Config**: Ensure all required environment variables are set
5. **Test Connectivity**: Verify MongoDB, ZAP, and notification services

## 📊 Performance Tips

- Use `enrich=0` for faster asset listing
- Limit web scan page crawl to 50 pages max
- Configure appropriate timeouts for your network
- Use batch operations for alerts (bulk endpoint)
- Monitor MongoDB connection pool size
- Archive old alerts regularly
- Clear resolved drifts periodically

## 🔐 Security Best Practices

- **Use strong JWT_SECRET** (minimum 32 characters, random)
- **Enable HTTPS** in production
- **Restrict API access** with firewall rules
- **Rotate secrets** regularly
- **Store credentials** in secure secret management (not .env)
- **Monitor audit logs** for suspicious activity
- **Keep dependencies updated**: `npm audit fix`
- **Run scans with permission** only on authorized targets
- **Use IPINFO_TOKEN** sparingly (IP enrichment is slow)

## 📈 Roadmap

- [ ] WebSocket support for real-time updates
- [ ] Advanced reporting and analytics
- [ ] Integration with Splunk/ELK
- [ ] Machine learning for anomaly detection
- [ ] Mobile app for alert notifications
- [ ] Cloud provider integrations (AWS, Azure, GCP)
- [ ] Automated remediation workflows

---

**Version**: 1.0.0  
**Status**: Production Ready  
**Last Updated**: February 1, 2024  
**Maintained By**: Security Team  
**License**: ISC
