# **book bazaar //**

An independent, anti-shadow typographical ledger, a quiet reading sanctuary and e-commerce space for curated literature, poetry, and archival philosophy. Designed with an intentional print-bound aesthetic, book bazaar prioritizes careful whitespace, high-contrast typography, and zero algorithmic noise.

## **// table of contents**

1. [what & why](#--what--why)
2. [tech stack](#--tech-stack)
3. [system architecture & flow](#--system-architecture--flow)
4. [database schema](#--database-schema)
5. [project directory structure](#--project-directory-structure)
6. [core features](#--core-features)
7. [setup & installation](#--setup--installation)
8. [environment variables](#--environment-variables)
9. [admin configuration](#--admin-configuration)

## **📖 // what & why**

### **what is book bazaar?**

book bazaar is a full-stack, headless-GraphQL-powered e-commerce ecosystem built around a highly curated catalog of literature. Users can create secure ledger accounts, manage saved shipping profiles, build shopping collections in their cart, and checkout securely via Razorpay. It features an austere editorial layout, mimicking the layout of traditional printed catalogs.

### **why was it built?**

- **The Editorial Aesthetic**: Built to prove that web-commerce doesn't need aggressive pop-ups, rounded card shadows, or algorithmic "recommended items". It uses monospace metadata (IBM Plex Mono) and elegant serif body copy (Lora) to make searching books look and feel like browsing physical archives.
- **Decoupled Architecture**: Designed around the **Dependency Inversion Principle (DIP)**. The application separates network routing from business operations using structured services decoupled by domain interfaces, running an Apollo Server GraphQL Engine inside Next.js API Routes.

## **🛠️ // tech stack**

- **Frontend**: React 19, Next.js (App Router), TypeScript, Tailwind CSS v4 (configured with native `@theme inline` variables).
- **API Engine**: GraphQL via Apollo Server (`@apollo/server` & `@as-integrations/next`).
- **Database & ORM**: PostgreSQL database mapped via Prisma ORM with custom client output configurations.
- **Payments**: Razorpay Node SDK integration with end-to-end transaction telemetry verification.
- **Authentication**: JWT (JSON Web Tokens) with standard payload validation, secure bcrypt hashing, and Role-Based Access Control (RBAC).
- **External Integrations**: Real-time Postal Pincode Directory API (`api.postalpincode.in`) for dynamic checkout and profile address validation.

## **🏗️ // system architecture & flow**

book bazaar follows clean architectural patterns, cleanly separating representation layers, query orchestration, database entities, and external systems. These diagrams render dynamically on GitHub using native Mermaid.js parsing.

### **1. Data flow & system topology**

Below is the request pipeline tracking client transactions down into DB writes and payment executions.

```mermaid
flowchart TD
    Client["Client Browser"] -->|Attaches Bearer JWT| GraphClient["graphqlClient.ts"]
    GraphClient -->|Sends GraphQL Query / Mutation| RouteHandler["Next.js API Route: /api/graphql"]
    RouteHandler --> Context["context.ts"]
    RouteHandler --> Apollo["Apollo Server"]

    subgraph "Resolvers & Services Layer"
        Resolvers["Resolvers"]
        AuthService["AuthService"]
        BookService["BookService"]
        CartService["CartService"]
        AddressService["AddressService"]
        OrderPaymentService["OrderPaymentService"]
    end

    Context --> Resolvers
    Resolvers --> AuthService
    Resolvers --> BookService
    Resolvers --> CartService
    Resolvers --> AddressService
    Resolvers --> OrderPaymentService

    AuthService --> Prisma["Prisma Client"]
    BookService --> Prisma
    CartService --> Prisma
    AddressService --> Prisma
    OrderPaymentService --> Prisma

    Prisma --> DB[("PostgreSQL Database")]
    OrderPaymentService --> Razorpay["Razorpay Gateway API"]
    AddressService --> PostalAPI["Postal PIN Directory API"]
```

## **🗄️ // database schema**

The database architecture is designed with strict relational constraint logic:

```mermaid
erDiagram
    User {
        uuid id PK
        string name
        string email UK
        string password
        string role "USER/ADM"
        string phone
    }
    Cart {
        uuid id PK
        uuid userId FK "Unique"
    }
    CartItem {
        uuid id PK
        uuid cartId FK
        uuid bookId FK
        int quantity
    }
    Book {
        uuid id PK
        string title "Unique with author"
        string author "Unique with title"
        float price
        int stock
        uuid categoryId FK
    }
    Category {
        uuid id PK
        string name "Unique"
    }
    Order {
        uuid id PK
        uuid userId FK
        float totalAmount
        string status
    }
    OrderItem {
        uuid id PK
        uuid orderId FK
        uuid bookId FK
        int quantity
        float price
    }
    Address {
        uuid id PK
        uuid userId FK
        string label
        string addressLine1
        string city
        string postalCode
        string country
        boolean isDefault
    }

    User ||--|| Cart : "owns"
    User ||--o{ Order : "places"
    User ||--o{ Address : "saves"
    Cart ||--o{ CartItem : "contains"
    Book ||--o{ CartItem : "added to"
    Book ||--o{ OrderItem : "purchased in"
    Category ||--o{ Book : "classifies"
    Order ||--o{ OrderItem : "comprises"
```

## **📂 // project directory structure**

```
bookbazaar/
├── prisma/                          # Database migrations and seed files
│   ├── schema.prisma                # PostgreSQL relational tables config
│   └── seed.ts                      # Database hydration script for default categories/books/admin
├── public/                          # Static asset files
├── src/
│   ├── app/                         # Next.js App Router folders
│   │   ├── admin/                   # Back-office admin ledger dashboard UI
│   │   ├── api/
│   │   │   └── graphql/             # Apollo Server Next.js API endpoint route handler
│   │   ├── checkout/                # Purchase flow UI pages
│   │   ├── layout.tsx               # Global page template shell
│   │   └── page.tsx                 # Front-door reader landing index catalog
│   ├── components/                  # Reusable UI component blocks
│   ├── graphql/                     # GraphQL core configuration
│   │   ├── client/
│   │   │   └── graphqlClient.ts     # Next.js client-side wrapper attaching HTTP Bearer JWTs
│   │   ├── resolvers/               # Executable query & mutation handlers
│   │   ├── typeDefs/                # Strongly-typed GraphQL schemas
│   │   ├── apolloServer.ts          # Apollo Server setup instance
│   │   └── context.ts               # Injects auth payloads and decoupled services into resolvers
│   └── services/                    # Encapsulated application business logic (DIP compliant)
│       ├── AddressService.ts        # Custom delivery logistics & pin-directory actions
│       ├── AuthService.ts           # User operations, validation, & JWT dispatch
│       ├── BookService.ts           # Curated catalog retrieval and constraints logic
│       ├── CartService.ts           # Cart items and local active collection rules
│       └── OrderPaymentService.ts   # Razorpay checkout orchestration & state verification
├── .env.example                     # Application local configuration variables standard
├── package.json                     # Main package list
└── tsconfig.json                    # TypeScript engine configurations
```

## **🌟 // core features**

### **👤 User Portal**

- **Minimalist Stacks Catalog**: Search and browse timeless literature sorted by recency or pricing tiers.
- **Authentication Handshake**: Session continuity via client-stored JWT headers. Includes account creation, login, and automatic logout routing logic.
- **Postal Profile Verification**: Add and edit multi-destination address directories. Selecting a 6-digit Indian PIN automatically invokes postal telemetry to look up state, city, and routing coordinates.
- **Bazaar Collection Basket**: Add/remove quantities in real-time. Quantities automatically bound against real-time physical inventory stock levels.
- **Secured Gateway Transactions**: Order status mapped directly to live currency capture pipelines.

### **🛡️ Admin Ledger (Console)**

- **Consolidated Metrics Console**: Displays total registered readers, placed acquisitions, global inventory counts, and global revenue sums.
- **Book Inventory Control (CRUD)**: Create, modify, and delete books dynamically. Enforces compound constraints (e.g. preventing title-author duplicates).
- **Taxonomy Management (Categories)**: Edit organizational tags. Prevents structural deletion if categories still house active books.
- **Acquisition Progression**: Overlook community orders and progress statuses (![][image2]).

- **User Directory & Demotions**: Oversee account details and manage roles. Built-in protection prevents demoting or deleting the last active system administrator.

## **⚙️ // setup & installation**

Follow these steps to run book bazaar locally.

### **1. Prerequisites**

Ensure you have the following installed on your local machine:

- **Node.js** (v18.0.0 or higher)
- **PostgreSQL** (running locally on port 5432 or via a cloud instance)
- **npm** or **yarn**

### **2. Clone and install dependencies**

```bash
# Clone the repository
git clone https://github.com/krnike96/bookbazaar.git
cd bookbazaar

# Install dependencies
npm install
```

### **3. Set up the local database**

Ensure your PostgreSQL server is active, then initialize migrations and run seed files using Prisma:

```bash
# Generate the Prisma Client locally inside the dedicated output path
npx prisma generate

# Execute migrations to establish database structures
npx prisma migrate dev --name init

# Hydrate the database with default categories, books, and an admin user
npx prisma db seed
```

### **4. Boot the development environment**

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application in your browser.

## **🔑 // environment variables**

Create a `.env` file in the root directory. You can use the values below as a reference:

```env
# Database Connection String (PostgreSQL)
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/bookbazaar_db"

# JWT Signatures Secret
JWT_SECRET="YOUR_JWT_SECRET_KEY_HERE"

# Razorpay Developer Credentials (Required for Checkout Processing)
RAZORPAY_KEY_ID="YOUR_RAZORPAY_KEY_ID_HERE"
RAZORPAY_KEY_SECRET="YOUR_RAZORPAY_KEY_SECRET_HERE"
NEXT_PUBLIC_RAZORPAY_KEY_ID="YOUR_RAZORPAY_KEY_ID_HERE"

# Seed Admin User Configuration (Generated automatically on `db seed`)
ADMIN_EMAIL="walter@admin.com"
ADMIN_PASSWORD="walter@admin"
ADMIN_NAME="walter"
```

## **🛡️ // admin configuration**

The default admin ledger dashboard is locked under Role-Based Access Control filters. To access this admin dashboard:

1. Initialize database hydration via `npm run seed` or `npx prisma db seed`.
2. Login with the default credentials set in your `.env` file (default: `walter@admin.com` / `walter@admin`).
3. Navigate to the `/admin` page or click the dashboard navigation link on the menu header.