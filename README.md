# Legal Doc Hunter

> AI-Powered Legal Document Analysis Platform for Indian Law

---

## Quick Start (Easiest Way)

### Windows One-Click Start

1. Double-click **`start_all.bat`** in the project root
2. Wait ~10 seconds for all services to launch
3. Browser opens automatically at **http://localhost:5173**

### Stop All Services

Double-click **`stop_all.bat`** to stop everything at once.

---

## Manual Start (3 Terminals)

If you prefer manual control, open **3 separate terminals**:

### Terminal 1 - Backend
```powershell
cd server
npm install        # First time only
npm run dev
```
Runs on: **http://localhost:5000**

### Terminal 2 - Frontend
```powershell
cd client
npm install        # First time only
npm run dev
```
Runs on: **http://localhost:5173**

### Terminal 3 - AI Service
```powershell
cd ai-service
pip install -r requirements.txt   # First time only
python main.py
```
Runs on: **http://localhost:8000**

---

## How It Works

```
User Browser (5173)
       |
       v
Express Backend (5000) ──→ Supabase Database
       |
       v
FastAPI AI Service (8000) ──→ Gemini AI / OCR / NLP
```

1. **Frontend** sends requests to the **Backend**
2. **Backend** handles auth, database, and forwards AI tasks to the **AI Service**
3. **AI Service** analyzes documents using Gemini AI, OCR, and NLP
4. Results flow back to the user in real-time via streaming

---

## API Routes

### Authentication
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login user |
| GET | `/api/auth/me` | Get current user |
| PUT | `/api/auth/updatedetails` | Update user details |
| PUT | `/api/auth/updatepassword` | Update password |

### Lawyers
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/lawyers` | List all lawyers |
| GET | `/api/lawyers/:id` | Get lawyer details |
| GET | `/api/lawyers/specializations` | Get specialization list |
| GET | `/api/lawyers/profile/me` | Get my profile (lawyer) |
| PUT | `/api/lawyers/profile` | Update profile (lawyer) |
| PUT | `/api/lawyers/availability` | Update availability (lawyer) |

### Documents
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/documents/upload` | Upload document |
| GET | `/api/documents` | List user documents |
| GET | `/api/documents/:id` | Get document details |
| DELETE | `/api/documents/:id` | Delete document |
| POST | `/api/documents/:documentId/chat` | Chat about document |
| GET | `/api/documents/:documentId/chat-history` | Get chat history |

### Appointments
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/appointments` | Book appointment |
| GET | `/api/appointments` | List appointments |
| GET | `/api/appointments/:id` | Get appointment details |
| PUT | `/api/appointments/:id/status` | Update status (lawyer) |
| PUT | `/api/appointments/:id/cancel` | Cancel appointment |

### Admin
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/admin/stats` | Dashboard stats |
| GET | `/api/admin/users` | List all users |
| PUT | `/api/admin/users/:id` | Update user |
| GET | `/api/admin/lawyers/pending` | Pending lawyer verifications |
| PUT | `/api/admin/lawyers/:id/verify` | Verify lawyer |

### AI Service
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/analyze` | Analyze document (base64) |
| POST | `/analyze-stream` | Analyze with real-time streaming |
| POST | `/analyze-file` | Analyze uploaded file |
| POST | `/chat` | Chat about document |
| POST | `/summarize` | Quick document summary |
| GET | `/health` | AI service health check |

---

## Features

- **Document Analysis**: Upload PDFs/images for AI-powered analysis
- **Real-time Streaming**: Watch analysis happen clause-by-clause
- **Lawyer Directory**: Find and book verified lawyers across India
- **Appointment Booking**: Schedule consultations with real-time updates
- **AI Chat**: Ask questions about your documents in natural language
- **Multi-role System**: User, Lawyer, and Admin dashboards
- **Socket.io**: Live notifications and real-time communication

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19, Vite, React Router, Socket.io, Clerk Auth |
| Backend | Node.js, Express 5, Supabase, JWT, Socket.io |
| AI Service | FastAPI, Gemini AI, Tesseract OCR, spaCy NLP |
| Database | Supabase (PostgreSQL) |

---

## Project Structure

```
LegalAI/
├── client/               # React frontend
│   ├── src/
│   │   ├── components/   # Reusable UI components
│   │   ├── pages/        # Page components
│   │   ├── services/     # API & service calls
│   │   ├── context/      # React context (Auth, Socket, Theme)
│   │   └── utils/        # Utility functions
│   └── .env              # Environment variables
├── server/               # Express backend
│   ├── src/
│   │   ├── routes/       # API route handlers
│   │   ├── controllers/  # Business logic
│   │   ├── middleware/   # Auth, logging, error handling
│   │   ├── config/       # Database config
│   │   ├── services/     # Socket service
│   │   └── server.js     # Entry point
│   └── .env              # Environment variables
├── ai-service/           # FastAPI AI service
│   ├── main.py           # Entry point
│   ├── gemini_pdf_analyzer.py  # Gemini PDF processing
│   ├── nlp_analyzer.py   # NLP analysis
│   ├── ocr_processor.py  # OCR processing
│   └── .env              # Environment variables
├── start_all.bat         # One-click start script
├── stop_all.bat          # One-click stop script
└── README.md
```

---

## Environment Variables

All `.env` files are pre-configured. Only change if you have your own keys.

### Server (`server/.env`)
| Variable | Description |
|----------|-------------|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_KEY` | Supabase service role key |
| `CLERK_SECRET_KEY` | Clerk backend secret |
| `JWT_SECRET` | JWT signing secret |
| `AI_SERVICE_URL` | AI service URL |

### Client (`client/.env`)
| Variable | Description |
|----------|-------------|
| `VITE_API_URL` | Backend API URL |
| `VITE_SOCKET_URL` | WebSocket URL |
| `VITE_SUPABASE_URL` | Supabase URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key |
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk publishable key |

### AI Service (`ai-service/.env`)
| Variable | Description |
|----------|-------------|
| `GEMINI_API_KEY` | Google Gemini API key |
| `LLAMACLOUD_API_KEY` | LlamaCloud API key (optional) |

---

## Troubleshooting

**Port already in use?**
```powershell
netstat -ano | findstr "5000"
taskkill /PID <PID> /F
```

**Dependencies missing?**
```powershell
cd server && npm install
cd ../client && npm install
cd ../ai-service && pip install -r requirements.txt
```

**AI Service not responding?**
- Check http://localhost:8000/health
- Verify `GEMINI_API_KEY` in `ai-service/.env`

---

## License

ISC
