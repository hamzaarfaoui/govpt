# GoVPT — Auction & CRM Platform

GoVPT is a complete platform for managing public auctions (tax sales), properties, organizations, contacts, and CRM activities.

---

## Architecture & Tech Stack

### Backend (`backend/`)
- **Language / Framework**: Python, FastAPI
- **ORM / Database**: SQLAlchemy + PostgreSQL (or MySQL depending on local configuration)
- **Validation**: Pydantic
- **Architecture**: Layered `models` / `schemas` / `repositories` / `controllers` / `routes`
- **API**: REST (`/api/v1/...`)

### Frontend Manager (`manager/`)
- **Framework**: React + TypeScript (Vite)
- **Internationalization (i18n)**: French / English (`useI18n`)
- **Notable Components**:
  - Authentication and role-based access control
  - Multi-page navigation (`Dashboard`, `Auctions`, `Properties`, `Contacts`, `Organizations`, `Locations`, `Roles`, `Users`, `CRM`)
  - Centralized HTTP client (`apiRequest` in `src/api/client.ts`)

### Local Infrastructure
- **Containerization**: Docker & Docker Compose
- **Reverse Proxy**: Traefik with local HTTPS `.localhost` domains
  - Manager UI: `https://manager.govpt.localhost`
  - Backend API: `https://api.govpt.localhost/api/v1`
  - Database Admin (Adminer): `https://adminer.govpt.localhost`

---

## Local Setup & Execution

### 1. Clone the repository

git clone <REPO_URL>
cd govpt

###2. Run with Docker Compose (recommended)
Bash
#### Copy environment files if available
cp backend/.env.example backend/.env
cp manager/.env.example manager/.env

#### Build and start all containers
docker compose up -d --build



#Run manually (without Docker)
##Backend (backend/)
Bash
cd backend
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000


##Manager (manager/)
cd manager
npm install
npm run dev

Build for production:
npm run build