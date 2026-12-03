# TaskFlow – Task & Team Management System

A full-stack web application built to manage tasks, track progress, and coordinate team activities with role-based access control.

## Overview

TaskFlow helps teams organize their work efficiently. Team leaders can create, assign, update, and manage tasks, while members can view and update tasks assigned to them.

## Features

- **User Authentication** – Secure registration and login using JWT.
- **Role-Based Access** – Separate permissions for Team Leaders and Members.
- **Task Management** – Create, view, edit, and delete tasks.
- **Task Assignment** – Assign tasks to team members.
- **Task Tracking** – Track To Do, In Progress, and Done tasks.
- **Priority Management** – Low, Medium, and High priorities.
- **Search and Filters** – Find tasks easily.
- **Dashboard** – View task summaries and progress.
- **Kanban Board** – Visualize tasks by status.
- **Team Members** – View team information.
- **Activity History** – Track task-related activities.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, CSS |
| Backend | Java, Spring Boot |
| Database | MySQL |
| Authentication | Spring Security, JWT |
| Build Tool | Maven |
| API | REST API |

## User Roles

**Team Leader**
- Create and assign tasks.
- View and manage all tasks.
- Edit and delete tasks.
- Monitor team progress.

**Team Member**
- View assigned tasks.
- Update task details and status.
- Track personal task progress.

## Project Structure

```text
TaskFlow/
├── backend/
│   └── src/
│       ├── main/
│       └── test/
├── public/
├── src/
│   ├── assets/
│   ├── App.jsx
│   ├── App.css
│   └── main.jsx
├── package.json
├── vite.config.js
└── README.md
```

## Running the Project Locally

### Prerequisites
- Java JDK
- Node.js and npm
- MySQL Server

### 1. Clone the repository

```bash
git clone https://github.com/pavithra2305-ops/TaskFlow.git
cd TaskFlow
```

### 2. Configure the database

Create a MySQL database named:

```sql
CREATE DATABASE taskflow_db;
```

Configure your local database username and password in the backend configuration. Do not commit database credentials to GitHub.

### 3. Start the backend

```bash
cd backend
mvnw.cmd spring-boot:run
```

Backend runs at:

`http://localhost:8080`

### 4. Start the frontend

Open another terminal:

```bash
cd TaskFlow
npm install
npm run dev
```

Frontend runs at:

`http://localhost:5173`

## Future Enhancements

- Email notifications for task assignments.
- Advanced task analytics.
- Team collaboration features.
- Improved reporting and export options.

## Author

**Pavithra U**

GitHub: https://github.com/pavithra2305-ops

---

*TaskFlow – Organize tasks. Manage teams. Track progress.*