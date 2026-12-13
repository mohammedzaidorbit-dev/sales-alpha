# AlphaStock Python Backend (FastAPI)

Local FastAPI backend providing strict Supabase authentication, JWT verification, RBAC guards, auth rate limiting & escalating lockouts, user management, and security audit logging.

## Setup (Local)

1. Activate the virtual environment and install pinned dependencies:
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

2. Create `backend/.env` from `backend/.env.example` (keep all secrets out of version control):
   ```powershell
   Copy-Item .env.example .env
   ```

3. Run the FastAPI server on port `8000`:
   ```powershell
   .\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
   ```

4. Run backend tests & audit:
   ```powershell
   .\.venv\Scripts\pytest.exe -q
   .\.venv\Scripts\pip-audit.exe -r requirements.txt
   ```

## Staff Provisioning & Unlock CLI

- Provision Owner (`Mohammed Zaid`), Manager (`Rehan`), and Cashier (`Malik`) safely via hidden prompts (`getpass`):
  ```powershell
  .\.venv\Scripts\python.exe scripts\create_users.py
  ```
- Clear an IP or account lock:
  ```powershell
  .\.venv\Scripts\python.exe scripts\unlock_user.py --email <staff-email>
  ```
