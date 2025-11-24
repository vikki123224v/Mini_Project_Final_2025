# 📚 Timetable Management System

A modern full-stack web application for managing school/college timetables, teachers, subjects, and classrooms with role-based access control.

## 🎯 Features

- **Dual Role System**: Admin and Teacher dashboards with different permissions
- **User Management**: Create and manage teachers, subjects, and classrooms
- **Timetable Generation**: Automatic timetable generation with conflict detection
- **Secure Authentication**: JWT-based authentication with bcrypt password hashing
- **Modern UI**: Beautiful, responsive design with Tailwind CSS
- **Real-time Updates**: Dynamic data fetching and updates

## 🆕 What's New (Recent Changes)

- Teachers and Students now support assigning a `branch` at creation so people are not stuck in a default branch.
- Admin-created students and teachers automatically get a user account so they can log in immediately (username/password fields in the Admin UI).
- Teachers can now have a `primary subject` (optional) and 0..N `extra subjects` — the timetable generator and manual timetable assignments respect these constraints and branch ownership.
- Teacher search/filter added to the Teacher Dashboard: select a teacher to view only that teacher's timetable.
- Breaks: "Apply to all days" option added to the Add Break modal. Backend endpoints (`POST /breaks` and `POST /breaks/bulk`) accept `applyToAllDays` / `days` arrays to create per-day break entries (defaults to Monday–Friday).

These enhancements improve role/branch correctness, make onboarding faster, and tighten timetable assignment rules.

## 🛠 Tech Stack

### Frontend
- **React 18** - UI library
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **Axios** - HTTP client
- **React Router** - Client-side routing

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MySQL** - Relational database
- **JWT** - Authentication tokens
- **bcrypt** - Password hashing

## 📋 Prerequisites

- Node.js (v16 or higher)
- MySQL Server (v8.0 or higher)
- npm or yarn

## 🚀 Installation & Setup

### 1. Clone the Repository

```bash
git clone <repository-url>
cd time
```

### 2. Backend Setup

```bash
cd backend
npm install
```

### 3. Database Setup

Create a MySQL database:

```sql
CREATE DATABASE timetable_db;
```

### 4. Environment Configuration

Create a `.env` file in the `backend` directory:

```env
PORT=5000

# Database Configuration
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=timetable_db

# JWT Secret
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
```

### 5. Start Backend Server

```bash
npm start
# or for development with auto-reload
npm run dev
```

The server will start on `http://localhost:5000`
The database tables will be automatically created on first run.
A default admin user will be created: **username: admin, password: admin123**

### 6. Frontend Setup

Open a new terminal:

```bash
cd frontend
npm install
```

### 7. Start Frontend Development Server

```bash
npm run dev
```

The frontend will start on `http://localhost:3000`

## 👥 User Roles

### Admin 👨‍💼
- Manage teachers (add, edit, delete)
- Manage subjects (add, edit, delete)
- Manage classrooms (add, edit, delete)
- Generate timetables
- View all reports and statistics
- Register new users

### Teacher 👩‍🏫
- View personal timetable
- Update teaching hours
- Request classroom changes
- View assigned subjects and classrooms

## 🔐 Default Credentials

**Admin Account:**
- Username: `admin`
- Password: `admin123`
- Role: Admin

**Note:** Change the default password after first login!

## 📁 Project Structure

```
.
├── backend/
│   ├── config/
│   │   └── db.js                 # Database connection & initialization
│   ├── middleware/
│   │   ├── authMiddleware.js     # JWT authentication
│   │   └── roleMiddleware.js     # Role-based access control
│   ├── routes/
│   │   ├── authRoutes.js         # Authentication endpoints
│   │   ├── teacherRoutes.js      # Teacher CRUD operations
│   │   ├── subjectRoutes.js      # Subject CRUD operations
│   │   ├── classroomRoutes.js    # Classroom CRUD operations
│   │   └── timetableRoutes.js    # Timetable management
│   ├── server.js                 # Express server setup
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx        # Navigation bar
│   │   │   ├── Card.jsx          # Reusable card component
│   │   │   └── ProtectedRoute.jsx # Route protection
│   │   ├── pages/
│   │   │   ├── Login.jsx         # Login page
│   │   │   ├── AdminDashboard.jsx # Admin interface
│   │   │   ├── TeacherDashboard.jsx # Teacher interface
│   │   │   └── TimetableView.jsx   # Timetable display
│   │   ├── api.js                # API service layer
│   │   ├── App.jsx               # Main app component
│   │   └── main.jsx              # App entry point
│   ├── index.html
│   └── package.json
└── README.md

```

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user (Admin only)
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user info

### Teachers
- `GET /api/teachers` - Get all teachers
- `GET /api/teachers/:id` - Get teacher by ID
- `POST /api/teachers` - Create teacher (Admin only)
- `PUT /api/teachers/:id` - Update teacher (Admin only)
- `DELETE /api/teachers/:id` - Delete teacher (Admin only)

### Subjects
- `GET /api/subjects` - Get all subjects
- `GET /api/subjects/:id` - Get subject by ID
- `POST /api/subjects` - Create subject (Admin only)
- `PUT /api/subjects/:id` - Update subject (Admin only)
- `DELETE /api/subjects/:id` - Delete subject (Admin only)

### Classrooms
- `GET /api/classrooms` - Get all classrooms
- `GET /api/classrooms/:id` - Get classroom by ID
- `POST /api/classrooms` - Create classroom (Admin only)
- `PUT /api/classrooms/:id` - Update classroom (Admin only)
- `DELETE /api/classrooms/:id` - Delete classroom (Admin only)

### Timetable
- `GET /api/timetable` - Get all timetable entries
- `GET /api/timetable/teacher/:teacherId` - Get teacher's timetable
- `POST /api/timetable` - Create timetable entry (Admin only)
- `POST /api/timetable/generate` - Generate timetable (Admin only)
- `PUT /api/timetable/:id` - Update timetable entry (Admin only)
- `DELETE /api/timetable/:id` - Delete timetable entry (Admin only)

## 🗄️ Database Schema

### Users Table
- `_id` - Primary key
- `username` - Unique username
- `password` - Hashed password (bcrypt)
- `role` - 'admin' or 'teacher'
- `teacherId` - Foreign key to teachers table

### Teachers Table
- `_id` - Primary key
- `name` - Teacher name
- `department` - Department name
- `email` - Unique email

### Subjects Table
- `_id` - Primary key
- `name` - Subject name (unique)
- `credits` - Number of credits
- `hoursPerWeek` - Teaching hours per week

### Classrooms Table
- `_id` - Primary key
- `name` - Classroom name (unique)
- `capacity` - Student capacity

### Timetable Table
- `_id` - Primary key
- `classId` - Foreign key to classrooms
- `subjectId` - Foreign key to subjects
- `teacherId` - Foreign key to teachers
- `day` - Day of week
- `timeSlot` - Time slot

## 🎨 Features

### Admin Dashboard
- 📊 Real-time statistics
- 👨‍🏫 Manage teachers
- 📚 Manage subjects
- 🏫 Manage classrooms
- ⏰ Generate timetables
- 📈 View activity reports

### Teacher Dashboard
- 📅 View personal schedule
- 📊 Weekly overview
- 🎯 Class details
- 📍 Classroom information

## 🔒 Security Features

- JWT token-based authentication
- bcrypt password hashing
- Role-based access control
- Protected API routes
- Secure session management

## 🚢 Deployment

### Build for Production

**Frontend:**
```bash
cd frontend
npm run build
```
The build output will be in the `dist` directory.

**Backend:**
Ensure your production environment variables are set, then:
```bash
cd backend
npm start
```

### Environment Variables for Production

Make sure to:
1. Change `JWT_SECRET` to a strong random string
2. Update database credentials
3. Use strong passwords for all users
4. Enable HTTPS for production
5. Configure CORS properly

## 🐛 Troubleshooting

### Database Connection Issues
- Verify MySQL is running
- Check database credentials in `.env`
- Ensure database exists
- Check user permissions

### Authentication Issues
- Clear localStorage: `localStorage.clear()`
- Verify JWT_SECRET is set
- Check token expiration
- Ensure backend is running

### Port Conflicts
- Change port in `backend/.env` (PORT)
- Update frontend proxy in `frontend/vite.config.js`
- Or change frontend port in `package.json`

## 📝 License

This project is open source and available for educational purposes.

## 👨‍💻 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📞 Support

For issues and questions, please open an issue on the repository.

---

**Built with ❤️ using React, Node.js, Express, and MySQL**




"# MiniProject-updated" 
