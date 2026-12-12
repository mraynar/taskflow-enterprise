# TaskFlow Enterprise: Team Project & Task Management System

A production-grade, fullstack **Team Project & Task Management System** built with **Next.js App Router**, **TypeScript (`strict: true`)**, **PostgreSQL**, **Prisma ORM**, **Auth.js v5**, and **Tailwind CSS**.

---

## Key Features

- **Dual Authentication & Session Security:**
  - **Credentials Login & Registration:** Email + Password authentication with `bcryptjs` hashing (10 salt rounds) and Zod validation.
  - **OAuth 2.0:** Google and GitHub login via Auth.js v5 (`@auth/prisma-adapter`) with automatic account linking.
  - **Route Protection:** Edge-compatible `src/middleware.ts` + server-side `auth()` checks enforcing redirects for unauthenticated users and role-gated `/admin/*` routes.
- **Strict Server-Side RBAC (`ADMIN` & `MEMBER`):**
  - `MEMBER`: Can create projects (automatically becoming `owner` and a `project_member`), view/manage tasks only in owned or joined projects, and download attachments from authorized projects.
  - `ADMIN`: Full visibility across all projects, tasks, and attachments; can manage any project/member and administer users at `/admin/users` (with self-demotion and self-deletion protection).
  - HTTP `401 Unauthorized` and `403 Forbidden` enforced on every API route handler.
- **Interactive Kanban Board & Table View:**
  - 3-column Kanban board (`To Do`, `In Progress`, `Done`) with a toggleable **Table View**.
  - **Sequential Workflow Enforcement:** Tasks strictly follow `TODO <-> IN_PROGRESS <-> DONE` (skipping `TODO -> DONE` or `DONE -> TODO` is blocked on both UI and server with `400 Bad Request`).
  - **Real-time Search & Filters:** Filter by task title/description, `Status`, and `Assignee`.
- **Private File Uploads & Authenticated Downloads:**
  - Supports `PDF`, `PNG`, `JPG/JPEG`, and `DOCX` up to **2 MB** (`2,097,152` bytes).
  - Files are validated by extension, MIME type, byte length, and **binary magic-byte signatures** (`%PDF-`, PNG, JPEG, ZIP/DOCX) on the server, renamed with UUIDs, and stored outside `public/` in `storage/uploads/`.
  - Downloads are served exclusively through `GET /api/attachments/[attachmentId]` after verifying session, live DB account existence, and project membership (or `ADMIN` role).
- **Immutable Project & Task Activity Audit Log:**
  - Records every `PROJECT_CREATED`, `MEMBER_ADDED`, `MEMBER_REMOVED`, `TASK_CREATED`, `TASK_UPDATED`, `STATUS_CHANGED`, `ATTACHMENT_UPLOADED`, and `TASK_DELETED` event in `activity_logs` with a collapsible timeline in `/projects/[projectId]`.
- **Interactive OpenAPI Explorer (`/api-docs` & `/api/openapi`):**
  - Built-in zero-CDN OpenAPI 3.0.3 viewer with a live **"Try It Out"** request tester using your active browser session cookie.
- **Kanban Drag-and-Drop & Project Analytics:**
  - Native HTML5 Drag-and-Drop across Kanban columns with sequential transition enforcement, completion progress bars, and `Overdue` / `Due Soon` indicators.
- **Automated Business-Logic Test Suite (`Vitest`):**
  - Run `npm test` to verify sequential transitions, due-date guards, magic-byte attachment validation, and RBAC helpers.

---

## Tech Stack & Architecture

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router, Server Components & Route Handlers) |
| **Language** | TypeScript (`strict: true`) |
| **Database** | PostgreSQL |
| **ORM** | Prisma ORM v6 (`prisma/schema.prisma`, migrations, idempotent `seed.ts`) |
| **Auth** | Auth.js v5 (`next-auth@beta`) + `@auth/prisma-adapter` (JWT strategy, `httpOnly` cookies) |
| **Validation** | Zod (shared client/server schemas in `src/lib/validations.ts`) |
| **Styling & Icons** | Tailwind CSS v4 + Lucide React |

### Security & Storage Flow

1. **Middleware (`src/middleware.ts`)** uses the edge-safe `src/auth.config.ts` to inspect JWT session cookies before rendering `/dashboard`, `/projects/*`, `/admin/*`, `/login`, and `/register`.
2. **API Route Handlers (`src/app/api/**`)** call `getAuthContext()`, `verifyProjectAccess()`, `verifyProjectOwnerOrAdmin()`, or `requireAdminRole()` from `src/lib/auth-helpers.ts` to enforce `401` / `403` at the server layer.
3. **Private Uploads (`src/lib/storage.ts`)** resolve `storage/uploads/` outside `public/` and guard against path traversal using `path.basename()` and `UPLOAD_ROOT` prefix verification.

---

## Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o{ accounts : "links OAuth"
    users ||--o{ projects : "owns"
    users ||--o{ project_members : "joins"
    users ||--o{ tasks : "assigned to"
    users ||--o{ attachments : "uploads"
    projects ||--o{ project_members : "has members"
    projects ||--o{ tasks : "contains"
    projects ||--o{ activity_logs : "audits"
    tasks ||--o{ attachments : "has files"
    tasks ||--o{ activity_logs : "tracks"
    users ||--o{ activity_logs : "performs"

    users {
        string id PK
        string name
        string email UK
        datetime emailVerified
        string password
        string image
        enum role "ADMIN | MEMBER"
        datetime createdAt
        datetime updatedAt
    }

    accounts {
        string id PK
        string userId FK
        string type
        string provider
        string providerAccountId
        datetime expires_at
    }

    projects {
        string id PK
        string name
        string description
        string ownerId FK
        datetime createdAt
        datetime updatedAt
    }

    project_members {
        string id PK
        string projectId FK
        string userId FK
        datetime joinedAt
    }

    tasks {
        string id PK
        string title
        string description
        enum status "TODO | IN_PROGRESS | DONE"
        enum priority "LOW | MEDIUM | HIGH"
        datetime dueDate
        string projectId FK
        string assigneeId FK
        datetime createdAt
        datetime updatedAt
    }

    attachments {
        string id PK
        string fileName
        string storedPath
        string mimeType
        int sizeBytes
        string taskId FK
        string uploadedById FK
        datetime createdAt
    }

    activity_logs {
        string id PK
        string action
        string details
        string projectId FK
        string taskId FK
        string actorId FK
        datetime createdAt
    }
```

---

## Installation & Local Setup

### 1. Prerequisites
- Node.js `>= 20`
- PostgreSQL `>= 14` running locally

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and update the values:
```bash
cp .env.example .env
```

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/seal_project_management?schema=public"

AUTH_SECRET="replace-with-random-secret"
AUTH_URL="http://localhost:3000"

# Optional OAuth Providers
AUTH_GOOGLE_ID=""
AUTH_GOOGLE_SECRET=""
AUTH_GITHUB_ID=""
AUTH_GITHUB_SECRET=""
```

### 4. Run Database Migrations & Seeder
Ensure your PostgreSQL database exists (`createdb seal_project_management`), then run:
```bash
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
```

### 5. Start Development Server, Build & Run Tests
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser (or `/api-docs` for the interactive OpenAPI explorer).

To run the automated Vitest business-logic & security test suite and production build:
```bash
npm test
npm run build
```

> **Note on Seeded Attachment:** `npx prisma db seed` automatically generates a valid sample PDF (`storage/uploads/seed-architecture-spec.pdf`) and attaches `TaskFlow-Architecture-Spec.pdf` to `seed-task-1` so authenticated downloads can be tested immediately.

---

## Demo Accounts (Seeded by `prisma/seed.ts`)

All demo accounts share the password `Password123!` and can also be filled with one click on `/login` via **Demo Account Quick Fill**:

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **ADMIN** | System Admin | `admin@taskflow.io` | `Password123!` |
| **MEMBER** | Muhammad Raynar Hammam | `raynar@taskflow.io` | `Password123!` |
| **MEMBER** | Budi Santoso | `budi@taskflow.io` | `Password123!` |

---

## REST API Documentation

All protected endpoints return `401 Unauthorized` when no valid session cookie is present.

### Authentication & Registration

| Method | Endpoint | Auth / Role | Request Payload | Business Rules & Responses |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/register` | Public | `{ name, email, password }` | Validates with Zod; hashes password with `bcryptjs` (10 rounds); creates `MEMBER`. Returns `201 Created`, `400` on validation error, `409` if email exists. |
| `GET/POST` | `/api/auth/[...nextauth]` | Public | Auth.js v5 handlers | Handles Credentials, Google, and GitHub OAuth sign-in, sign-out, and JWT session callbacks. |

### Projects & Membership

| Method | Endpoint | Auth / Role | Request Payload | Business Rules & Responses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/projects` | Authenticated | - | `ADMIN` receives all projects; `MEMBER` receives only owned or joined projects. Returns `200 OK`. |
| `POST` | `/api/projects` | Authenticated | `{ name, description? }` | Creates project with `ownerId = currentUser.id` and inserts owner into `project_members` atomically. Returns `201 Created` or `400`. |
| `GET` | `/api/projects/[projectId]` | Project Member / Owner / Admin | - | Returns project details, members, and tasks. Returns `403` for non-members, `404` if missing. |
| `PATCH` | `/api/projects/[projectId]` | Owner or `ADMIN` | `{ name?, description? }` | Updates project metadata. Returns `403` for non-owner `MEMBER`. |
| `DELETE` | `/api/projects/[projectId]` | Owner or `ADMIN` | - | Deletes project, cascades tasks/members, and removes stored attachment files from `storage/uploads/`. |
| `POST` | `/api/projects/[projectId]/members` | Owner or `ADMIN` | `{ email }` | Looks up registered user by email. Returns `404` if email is unregistered, `409` if already a member, `201` on success. |
| `DELETE` | `/api/projects/[projectId]/members` | Owner or `ADMIN` | `?userId=...` or `{ userId }` | Removes member and reassigns their tasks to project owner. Blocks removing the project owner (`400`). |

### Tasks & Sequential Workflow

| Method | Endpoint | Auth / Role | Request Payload | Business Rules & Responses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/projects/[projectId]/activities` | Project Member / Owner / Admin | - | Returns latest 50 immutable `ActivityLog` entries for the project. |
| `GET` | `/api/openapi` | Public | - | Serves the OpenAPI 3.0.3 JSON specification (rendered interactively at `/api-docs`). |
| `GET` | `/api/projects/[projectId]/tasks` | Project Member / Owner / Admin | Query: `?status=&assigneeId=&q=` | Returns filtered tasks with assignee and attachment metadata. Returns `403` for non-members. |
| `POST` | `/api/projects/[projectId]/tasks` | Project Member / Owner / Admin | `multipart/form-data` or JSON: `title`, `description`, `assigneeId`, `dueDate`, `priority`, `attachment?` | Validates `dueDate >= startOfToday`, `assigneeId` is a project member/owner, and optional file (`PDF/PNG/JPG/DOCX` <= 2 MB). Starts in `TODO`. Returns `201` or `400`. |
| `PATCH` | `/api/tasks/[taskId]` | Project Member / Owner / Admin | `multipart/form-data` or JSON: `title?`, `description?`, `assigneeId?`, `dueDate?`, `priority?`, `status?`, `attachment?` | Validates fields and sequential status transition (`TODO <-> IN_PROGRESS <-> DONE`). Returns `400` on invalid transition or past date, `403` if unauthorized. |
| `PATCH` | `/api/tasks/[taskId]/status` | Project Member / Owner / Admin | `{ status }` | Enforces sequential workflow (`TODO <-> IN_PROGRESS <-> DONE`). Blocks `TODO <-> DONE` skipping with `400 Bad Request`. |
| `DELETE` | `/api/tasks/[taskId]` | Project Member / Owner / Admin | - | Deletes task and cleans up any attached files from `storage/uploads/`. |

### Private Attachments

| Method | Endpoint | Auth / Role | Request Payload | Business Rules & Responses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/attachments/[attachmentId]` | Project Member / Owner / Admin | - | Verifies session and parent project membership (or `ADMIN`), then streams binary file from `storage/uploads/` with `Content-Disposition: attachment`. Returns `401` / `403` / `404`. |
| `DELETE` | `/api/attachments/[attachmentId]` | Uploader / Owner / `ADMIN` | - | Deletes attachment DB record and file from disk. Returns `403` for unauthorized users. |

### Admin User Management

| Method | Endpoint | Auth / Role | Request Payload | Business Rules & Responses |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/users` | `ADMIN` only | - | Lists all users with project/membership/task counts. Returns `403` for `MEMBER`. |
| `PATCH` | `/api/admin/users` | `ADMIN` only | `{ userId, role }` | Updates role (`ADMIN` \| `MEMBER`). Blocks self-demotion (`400`). |
| `DELETE` | `/api/admin/users` | `ADMIN` only | `?userId=...` or `{ userId }` | Deletes user and cleans up owned/assigned resources. Blocks self-deletion (`400`). |
