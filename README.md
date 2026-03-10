# EMS — Employee Management System
### Prodigy Infotech Internship Task-02

Full-stack web application for managing employee records with JWT authentication.

---

## 🚀 Features
- ✅ JWT Authentication (Register + Login + Protected routes)
- ✅ Create employees with validation
- ✅ Read — searchable, filterable, paginated employee list
- ✅ Update employee records
- ✅ Delete with confirmation dialog
- ✅ View detailed employee profile
- ✅ Dashboard with stats & department breakdown
- ✅ Auto-generated Employee IDs (EMP0001, EMP0002...)
- ✅ Password hashing with bcrypt

---

## ⚙️ Setup (MongoDB must already be running)

```bash
# 1. Go to backend folder
cd ems/backend

# 2. Install dependencies
npm install

# 3. Start the server
npm run dev
```

Open browser at: **http://localhost:5001**

---

## 🔐 First Time Use
1. Open http://localhost:5001
2. Click **"Register"** tab
3. Create your admin account
4. Start adding employees!

---

## 📁 Project Structure
```
ems/
├── backend/
│   ├── models/        (Admin.js, Employee.js)
│   ├── routes/        (auth.js, employees.js)
│   ├── middleware/    (auth.js - JWT verify)
│   └── server.js
└── frontend/
    ├── css/style.css
    ├── js/app.js
    └── index.html
```

---

## 🔌 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create admin account |
| POST | `/api/auth/login` | Login, get JWT token |
| GET | `/api/auth/me` | Get current admin |

### Employees (All require JWT)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/employees` | List with search/filter/pagination |
| GET | `/api/employees/stats` | Dashboard statistics |
| GET | `/api/employees/:id` | Get single employee |
| POST | `/api/employees` | Create employee |
| PUT | `/api/employees/:id` | Update employee |
| DELETE | `/api/employees/:id` | Delete employee |

---
*Built for Prodigy Infotech Internship — Task 02*
