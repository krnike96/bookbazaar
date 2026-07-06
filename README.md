# **book bazaar //**

An independent, anti-shadow typographical ledger — a quiet reading sanctuary and e-commerce space for curated literature, poetry, and archival philosophy. Designed with an intentional print-bound aesthetic, book bazaar prioritizes careful whitespace, high-contrast typography, and zero algorithmic noise.

## **// table of contents**

1. [what & why](#bookmark=id.khs5hbc99gok)  
2. [tech stack](#bookmark=id.f948bfaom4gy)  
3. [system architecture & flow](#bookmark=id.s2hvyd581pbu)  
4. [database schema](#bookmark=id.27s5obw18l5a)  
5. [project directory structure](#bookmark=id.wzwaovw5b6xe)  
6. [core features](#bookmark=id.3s16ikxcdqa)  
7. [setup & installation](#bookmark=id.2i25f3o34a9n)  
8. [environment variables](#bookmark=id.wt4hybnc53l2)  
9. [admin configuration](#bookmark=id.bc863vly9ar2)

## **📖 // what & why**

### **what is book bazaar?**

book bazaar is a full-stack, headless-GraphQL-powered e-commerce ecosystem built around a highly curated catalog of literature. Users can create secure ledger accounts, manage saved shipping profiles, build shopping collections in their cart, and checkout securely via Razorpay. It features an austere editorial layout, mimicking the layout of traditional printed catalogs.

### **why was it built?**

* **The Editorial Aesthetic**: Built to prove that web-commerce doesn't need aggressive pop-ups, rounded card shadows, or algorithmic "recommended items". It uses monospace metadata (IBM Plex Mono) and elegant serif body copy (Lora) to make searching books look and feel like browsing physical archives.  
* **Decoupled Architecture**: Designed around the **Dependency Inversion Principle (DIP)**. The application separates network routing from business operations using structured services decoupled by domain interfaces, running an Apollo Server GraphQL Engine inside Next.js API Routes.

## **🛠️ // tech stack**

* **Frontend**: React 19, Next.js (App Router), TypeScript, Tailwind CSS v4 (configured with native @theme inline variables).  
* **API Engine**: GraphQL via Apollo Server (@apollo/server & @as-integrations/next).  
* **Database & ORM**: PostgreSQL database mapped via Prisma ORM with custom client output configurations.  
* **Payments**: Razorpay Node SDK Integration with end-to-end transaction telemetry verification.  
* **Authentication**: JWT (JSON Web Tokens) with standard payload validation, secure bcrypt hashing, and Role-Based Access Control (RBAC).  
* **External Integrations**: Real-time Postal Pincode Directory API (api.postalpincode.in) for dynamic checkout and profile address validation.

## **🏗️ // system architecture & flow**

book bazaar follows clean architectural patterns, cleanly separating representation layers, query orchestration, database entities, and external systems. These diagrams render dynamically on GitHub using native Mermaid.js parsing.

### **1\. Data Flow & System Topology**

Below is the request pipeline tracking client transactions down into DB writes and payment executions.  
graph TD  
    Client\[Client Browser\] \--\>|Attaches Bearer JWT| GraphClient\[graphqlClient.ts\]  
    GraphClient \--\>|Sends GQL Query / Mutation| RouteHandler\[NextJS API Route: /api/graphql\]  
    RouteHandler \--\>|Token Payload & Services Injection| Context\[context.ts\]  
    RouteHandler \--\>|Executes Schema Definitions| Apollo\[apolloServer\]  
      
    subgraph Resolvers & Services \[Resolvers & Services Layer\]  
        Context \--\> Resolvers\[Resolvers\]  
        Resolvers \--\> AuthService\[AuthService\]  
        Resolvers \--\> BookService\[BookService\]  
        Resolvers \--\> CartService\[CartService\]  
        Resolvers \--\> AddressService\[AddressService\]  
        Resolvers \--\> OrderPaymentService\[OrderPaymentService\]  
    end

    AuthService \--\> Prisma\[Prisma Client\]  
    BookService \--\> Prisma  
    CartService \--\> Prisma  
    AddressService \--\> Prisma  
    OrderPaymentService \--\> Prisma  
      
    Prisma \--\> DB\[(PostgreSQL Database)\]  
      
    OrderPaymentService \--\> Razorpay\[Razorpay Gateway API\]  
    AddressService \--\> PostalAPI\[Postal PIN Directory API\]

### **2\. Secure Checkout & Payment Pipeline**

The Razorpay transaction pipeline guarantees consistency between cart checkout operations, currency processing, inventory security, and database transactions:  
![][image1]sequenceDiagram  
    autonumber  
    actor User as User / Client  
    participant Server as Bazaar Server  
    participant Razorpay as Razorpay Checkout API

    User-\>\>Server: createOrder(checkoutDetails)  
    critical Create Razorpay Order  
        Server-\>\>Razorpay: Initiate Order (amount in paisa/cents)  
        Razorpay--\>\>Server: Return Order Receipt & ID  
    end  
    Server--\>\>User: Return Order Info  
    User-\>\>User: Render Razorpay Payment Portal  
    User-\>\>Razorpay: Submit Payment Details  
    Razorpay--\>\>User: Return Payment Signature (razorpay\_payment\_id, etc.)  
    User-\>\>Server: verifyPayment(signatureDetails)  
    rect rgb(240, 240, 240\)  
        note right of Server: Verification & DB Actions  
        Server-\>\>Server: verifySignature()  
        Server-\>\>Server: Decrement Book Stock  
        Server-\>\>Server: Flush User's Cart  
    end  
    Server--\>\>User: Transaction Clear / Order Success

## **🗄️ // database schema**

The database architecture is designed with strict relational constraint logic:  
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

## **📂 // project directory structure**

bookbazaar/  
├── prisma/                    \# Database migrations and seed files  
│   ├── schema.prisma          \# PostgreSQL relational tables config  
│   └── seed.ts                \# Database hydration script for default categories/books/admin  
├── public/                    \# Static asset files  
├── src/  
│   ├── app/                   \# Next.js App Router folders  
│   │   ├── admin/             \# Back-office admin ledger dashboard UI  
│   │   ├── api/  
│   │   │   └── graphql/       \# Apollo Server NextJS api endpoint route handler  
│   │   ├── checkout/          \# Purchase flow UI Pages  
│   │   ├── layout.tsx         \# Global page template shell  
│   │   └── page.tsx           \# Front-door reader landing index catalog  
│   ├── components/            \# Reusable UI component blocks  
│   ├── graphql/               \# GraphQL Core Configuration  
│   │   ├── client/  
│   │   │   └── graphqlClient.ts \# NextJS Client-side wrapper attaching HTTP Bearer JWTs  
│   │   ├── resolvers/         \# Executable query & mutation handlers  
│   │   ├── typeDefs/          \# Strongly-typed GraphQL Schemas  
│   │   ├── apolloServer.ts    \# Apollo server setup instance  
│   │   └── context.ts         \# Injects auth payloads and decoupled services into resolvers  
│   └── services/              \# Encapsulated application business logic (DIP compliant)  
│       ├── AddressService.ts  \# Custom delivery logistics & pin-directory actions  
│       ├── AuthService.ts     \# User operations, validation, & JWT dispatch  
│       ├── BookService.ts     \# Curated catalog retrieval and constraints logic  
│       ├── CartService.ts     \# Cart items and local active collection rules  
│       └── OrderPaymentService.ts \# Razorpay checkout orchestration & state verification  
├── .env.example               \# Application local configuration variables standard  
├── package.json               \# Main package list  
└── tsconfig.json              \# TypeScript engine configurations

## **🌟 // core features**

### **👤 User Portal**

* **Minimalist Stacks Catalog**: Search and browse timeless literature sorted by recency or pricing tiers.  
* **Authentication Handshake**: Session continuity via client-stored JWT headers. Includes account creation, login, and automatic logout routing logic.  
* **Postal Profile Verification**: Add and edit multi-destination address directories. Selecting a 6-digit Indian PIN automatically invokes postal telemetry to look up state, city, and routing coordinates.  
* **Bazaar Collection Basket**: Add/remove quantities in real-time. Quantities automatically bound against real-time physical inventory stock levels.  
* **Secured Gateway Transactions**: Order status mapped directly to live currency capture pipelines.

### **🛡️ Admin Ledger (Console)**

* **Consolidated Metrics Console**: Displays total registered readers, placed acquisitions, global inventory counts, and global revenue sums.  
* **Book Inventory Control (CRUD)**: Create, modify, and delete books dynamically. Enforces compound constraints (e.g. preventing title-author duplicates).  
* **Taxonomy Management (Categories)**: Edit organizational tags. Prevents structural deletion if categories still house active books.  
* **Acquisition Progression**: Overlook community orders and progress statuses (![][image2]).  
* **User Directory & Demotions**: Oversee account details and manage roles. Built-in protection prevents demoting or deleting the last active system administrator.

## **⚙️ // setup & installation**

Follow these steps to run book bazaar locally.

### **1\. Prerequisites**

Ensure you have the following installed on your local machine:

* **Node.js** (v18.0.0 or higher)  
* **PostgreSQL** (Running locally on port 5432 or via cloud instance)  
* **npm** or **yarn**

### **2\. Clone and Install Dependencies**

\# Clone the repository  
git clone https://github.com/krnike96/bookbazaar.git  
cd bookbazaar

\# Install dependencies  
npm install

### **3\. Setup the Local Database**

Ensure your PostgreSQL server is active, then initialize migrations and run seed files using Prisma:  
\# Generate Prisma Client locally inside the dedicated output path  
npx prisma generate

\# Execute migrations to establish database structures  
npx prisma migrate dev \--name init

\# Hydrate the database with default Categories, Books, and an Admin User  
npx prisma db seed

### **4\. Boot the Development Environment**

npm run dev

Open [http://localhost:3000](http://localhost:3000) to view the application in your browser.

## **🔑 // environment variables**

Create a .env file in the root directory. You can use the values below as a reference:  
\# Database Connection String (PostgreSQL)  
DATABASE\_URL="postgresql://postgres:YOUR\_PASSWORD@localhost:5432/bookbazaar\_db"

\# JWT Signatures Secret   
JWT\_SECRET="YOUR\_JWT\_SECRET\_KEY\_HERE"

\# Razorpay Developer Credentials (Required for Checkout Processing)  
RAZORPAY\_KEY\_ID="YOUR\_RAZORPAY\_KEY\_ID\_HERE"  
RAZORPAY\_KEY\_SECRET="YOUR\_RAZORPAY\_KEY\_SECRET\_HERE"  
NEXT\_PUBLIC\_RAZORPAY\_KEY\_ID="YOUR\_RAZORPAY\_KEY\_ID\_HERE"

\# Seed Admin User Configuration (Generated automatically on \`db seed\`)  
ADMIN\_EMAIL="walter@admin.com"  
ADMIN\_PASSWORD="walter@admin"  
ADMIN\_NAME="walter"

## **🛡️ // admin configuration**

The default admin ledger dashboard is locked under Role-Based Access Control filters. To access this admin dashboard:

1. Initialize database hydration via npm run seed or npx prisma db seed.  
2. Login with the default credentials set in your .env file (Default: walter@admin.com / walter@admin).  
3. Navigate to the /admin page or click the dashboard navigation link on the menu header.

[image1]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAmwAAABjCAYAAAAmXFzZAAAOfUlEQVR4Xu3dB5AsRRnA8c+MijlSplUxWwImMAIi5oDZMvHMCXNWVAyYyjLnbGHOgllLMCHmgFJaooCKOees/X897fX2zWy4t/fu9ur/q/rq3XTP7tvZmdn5trunN0KSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEmbz1tSfCXFhVO8OsU3UzxtbA1JkiRtqDOmeFGKC3XLd0/x35VqSZIkbQYnVH+/NcXPqmVJkiRtsG0x3qLG33ulOLQqkyRJ0gY6IsVPq+WTUpwmxcWrMkmSJEmSJEmSJEmSJEmSJEmSJEmSJEmSJEn/98fI86otOj4ckiRJWgh+taAkWZ9PcaOeuEmKm6a4eYpbprhtijumOCTFM1N8KcXfYjxh+09IkiRpYf4ZK4nWb5q6eZ0pxS8jP9fZmjpJkiSt0eNivHXsdOPVczt/ik+meEBb0fheinO0hdKCfC7Fg9pCSdpKDkrxphT/TvGPyF1fZ0yxS4qvVOtttB+l+GvkJGM0XjWGD+52jNVQXLF7zM5wrVh5/Rdu6na23WLlPWC/7ztevSb8QPz128LkPDH+U1eHxer9QJcqr4PWvw+muH1ZeUa3idzFe+62YsldNMXTIo89pBuanw07cGyNzW1n7xe67/dpCyVpK9g78gXzLykem+LeKb6d4hspXtHVbRZPj5VkbDReNeY7kde5R4r9U1wvcusOZQ+LnFS8JHJySv3OsnuKL8TmSNhAklQSph83dWtxuxSPaQuTN8d4wnalFHdJcUrk/5uEhOVtKR6Y4g9d+Xm79WfBuLqyz7cKWj7/HjlZu0GKK6c4LvJ2XqRabzPbiP1yYlsgScvuFpE/TPlh7z7lYr6Z8APk0xK2f6W4Q1P2sciPu1xVxnbft1qe1afagjlcOjZPwkYrKi2oZT+vV3cSSQetbK23Rf5/L9FWJE+KXEf37SzOnuKGbeESI8mddJxQ9/O2cAMNnRND+2U9vygdH/nYlqQtgS6x36b4VltRKYPTN5NZEjbqL9aUlYTtsk35E5rlaRhYT7fmWl0yJl+Id7ZLxUrCRpfbHuPVO+yCKY5sCzslYRs15aCbnrpJx+dWVvbJEJK1SfU701rOicPbggUiyW+/sEnS0ipjqc7SVlTuE+MXhcukuE7kblMSJ/59RFUP7hp8SIpHxepxK+eKPG3EQyN3g2HPFI+MPJXEELrJ6K7dNfLFfegiXzDWrfXR6E/Y3tgsMyiecTf3i7y9NbaHcVaTLpS0JrD9dA+2249RbK6EDYxfLAnCpG1bi6Mid4H2mZSwMa0IdT/pltkXt4p8zLGP+JfktzZKcc6mDDyOY4ypSVq0xDB9yf1TXL6pmwddlTzPkKNTHNAWDuB52HamYBlC9yjrDCXDtdNHvjGktqjzdJZzYhQr++W0kYdb9K1Pa1y5AYZ/y9+ltYzXfNbu70n4P/gySgu6JC29WS7OXMDqdcrYIuKeKd7X/c3FA9dOcWrksW8kQoy9eXxXB+b0qhODD0Qek/a1bvkMK6tux8Xg/Sm+Gfk5GQfF87HuaGW1mQwlbDU+4NlGugmZCJYxbnUCUL/2EvUAZ7afx5bXyva3RpEft5kSNlpIyhg/YpGtExwPQ91TkxI2xhpS96JuuT72eK0ce4y75NgjASjzwjEWrkbyQ927IrfWtWOpeH1MbfLVyI8feq3T8P/8qS3s8KWIxIrEaRavjfxa2i9DtTK+jS9ePH9J8koUZfnrVdkiz9N6vRLlnOjbL4d1y3V8pKsr65Yo52pd9qyubBrWpfVYkpZe+QBcCx73ixRnjjzA/5pdeZlFv2BwP8vtt/vyf9ffgF8W+SJcY52jm7LS8jJqyqfholBfBFoHR//7QRnjiQou+n3rge3/QbXM9nNBrbd/FPnx0xK2EyKPxZs1aEXaUWW/ENzZt6M4LobeK7QJG8cDrSwf78rLcVWQuFNOwsCxR8JWr0NdnbCVJK/4UOTWoPN1QaJW341KyxI3YrQtd/Mgaatf03sj32gyj99Fft0kVpOUGxC2VWVl/9VYrhO2RZ+nk84JtPuFOzmnrX9StcwXx3knZuY5aCGUpKXX98E+Kx73ju7v0m2Be6X4YrVMawXrkmTV+v7v50S+o6y4QOR1Dq7KcNWufNSUTzMtYfthrH5NoKy+WEy6OLH9jL0q+rZ/1JVNS9ioZ8qRWWOtLUM1WhXLvhnaxnnQfTbpeUrC1gYT8b64Wq/4cow/X9udT12dGLD862qZbtXSevjEyPW7rFRvR9nDm7J5cJcsCRfomiPJJBGcB4kkr+MqbUXj6MjrMQ1P0bfvWK4TtkWep5h0TqDdL7MkbHU9XbHHVMuz4PGztsZJ0qbWfigWjFUpdXUwfqxgmTFlfUjg6GqhhYaLJeu2XWx9//czIndLFU+JvA5TYdTWK2Hre00oU18U0y5ON4u8/SSAfds/6sqmJWwbpbS2EIwFbMc3zYNxZpPeq5KwsU9n0SZsLepKYsB4J5br1tEaY5yopxuuDsreWa3HnHBraW2kZXWtU6WUFkbGQU5yYuT1rluVlX1XY7lO2LCo8xTTzol6v2BawnZo5PryJYT9Ug9NmAWPZ/skaen1fRiDQb37Rh54X9bhgkBrQUHZo6vlgsHlfHgTjL+hRYM7TWe5EDw98hiZ4nmR12Hi0NrOTtjobqzLJ12c2H7qWIfuLLaf5WVK2FDeC4LxTGu1LYbfK6xnwsaNCSy/fqV6DN2p1HM8tFF3DX4i8rE5LxK2vptfZlF+iYKpTYbQJcyxyfnFthZlv9VYrhO2RZ6nmHROoN4vKAlb3dVaG0X+olS6+d+zUjUznv+5baEkLaNbR/5Q6+t6Kvo+sEFZ3/gQymm5qHFRuWOKC1Vlfc97eIxfVPaPvA6T3tZ2dsLWlpdxVEW5mLymK+/rpmP7ywXr4l3ZtIlPmbyY927WYH8uCvOx8RqHLqizItHve0+L9UzYyvL3q2VwgwXJDmOxFrGNrUV0iYLXxk0FQ8rrJ/mptcdrKavPLZYXdZ5i6Jwo2v1SPnvKzQs/i9V3EtM6S8saSRutpX3Yt0Pdnjz/g9tCSVpWfLDyzXpI3wc2KOMuvhbln62Waa2jjAvBflV53/O2FwIudqxT372GvbtyEp95TEvYPhOrXxMoqy9ubdJQutzoWmofX28/dzaCLl7K2pbDFgldO05tUtR37u0oLpRHt4VrMIrV70mtJGxXaysGcAfupOejrk3Y2vU/neLOKa7Q1e0zXr29q5+uNJKE16V4d8x+dyf+FOM3HTBA/7hqeVa/ivHXznFHFysJJ8oNFXXLN/q2mWWSqnp5Uecphs6Jot0vN+vKdumWGbPX3tFJFyjrcHPTEF7HQW1hh8e2U5BI0lJjugGmr6hb2g6MfLfjp2L8g5gPR+ZuKh/4fLuvW5QYLE4dZSQQJClvj/zD4NykwHio/bp1CP6mjHFTrENixEWjKOPYuKMPPBfdTJRxEbxEVz7k2pHHATHXVBmn85bIXT/lwle7QeSxZ0z9cOPIU4G0UytcPXJrBM/LBaG0SJBAsv0vj7z9d4uVqTLYtpdEvgg9uSs7NBbz+52LxPt8YkxPJufBtretJ9z1x7FzcuT34g0p7hSTf4SeY68kKXeN8ZYl5gYkIaCOJKu0aJ03ciLNhX2PyPuEfVyQiPEY6q8R+TloIcObun+ZB26WhI0khGStD8cDiduk7evDeUErG8dKeQ0kQ8dHvtOT47vFecw2lf+LGwTK+caNFlj0eTp0TgztFxwVeXzgnjHcdcnjTmkLZ0ASe2pbKElbQfmGXKaloNWNBINWhldX63FBKh/iJUZVPRf6V0YeH8TzMBaID3qel0SJi277+L6yGheA30VOpB4QuUWkrMcFZJLSqtYXQy1tz0/x3citGUc0dQV30/05xlstwPbzOtl+3j+2/5jI28/F8Uax+nVsJiQ3vNZFIgE6pCk7LFa/D8Su1TqtvmOvaMtJngoSnS9GTjI+UJUXjNGj/Pcpjm3qGBtGi9Is+AJxi7awQsveAW3hDN4YucWTOc1IcMo2Mu6sqO8mZXtJzEjKTo6ciJbH8DxYj/O075xo16/3C19efhq5dW2oy5O6vvf/YpG/aNIa2ocudhJESZK2nBdGngx5PdBKREKwbGjJwkvHSjcWrUd1Uv3UWGkVXHaMJ6yPk89Vf9ceGXldWgP7sN9maRWVJGmp0O3btpgsEs/NRXaZkDjwuhkf+KqmbqPRLUmXIoPqeY3Tpv9YFiRg9XF4cPV3i2EbRJ/1PJYlSdoQjINi3q9F3LTAmD/GW7UuGJMHj2s+u8VKNyM3SGwVdHOyTYwxpUt3CMcT425pbWyHLTC2kS5RSZK2DMYvMVZvEfiJJ1p+JuGGhrO3hdKcuHmBn/vipqQaXahMSSNJ0pbBVA4MtG/v4FyLF0Se6HRSF5YkSZLmUCZdnRctG7tHnh7j2ZF/SL2+C1CSJEkLUhIsWtiYMqUvqGPeM+5IZPoH7vSsk7O+kCRJ0gLwUz6vSfHayHNVvb6LNwxEqWddHkPweObn4+5Jgjm9mPhWkiRJkiRJkiRJkiRJkiRJkiRpuwvE8A93S5IkaUFIurhzdB4npzgh8lQee45XSZIkadFGKQ5qC2dkwiZJkrTJmbBJkiStsyNTHF8tH5viuAlxtZVVtzNhkyRJWkdXTnGaFN9vK+ZgwiZJkrTODowd+w1QHrtXWyhJkqTF+UeKJ6Q4oq2YEQkbLXWSJElaJyRcu6e4e1sxIx5/jbZQkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiRJkiTF/wCX+k/yQCe1SgAAAABJRU5ErkJggg==>

[image2]: <data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAiIAAAAZCAYAAAAMlkVtAAAQOElEQVR4Xu2dCdhu1RSAl4jMRUmG7o8ic4ZyEf0yZZ7CRbpRQsYo6jE1UFF0I4Tor4ekPCIps1solIwNPHQvbiIk8zzs966z+ta3vr3PN537//9lv8+znvt/a+9zvn32XnvttYfzXZFKpVKpVCqVSqVSqVQqlUqlUqlUKpVKpVKpVCqVSqVSqVQqlUqlUqlUKpVK5f+FhyRZnuSfSX6RZKcks0kemeS4Rn9Ekg2a/Js2aSuT/CfJO5I8VPQaZJckRzVpL+KCxN2TPLzRIauS3KRJg5kkj2jSLk/yoCQ3TLKDaHnsusMbHbJnktOT/CvJodLP1kmemORK0etekeTBTVquLJ6ZJMfIYFk8dv3PkyxrPp/SfH5AkzZjmReYTUTr9izRcr1FtJ1os8cluaTR37PJD9TR00Xbnmei7qjzJyc5QDT/ZdfkHmQL0ba5QPQ+S5I8JskZSb6W5G69rANgM1eLfsfrRL9zjyRfT3LnJD9s8l1H9BmwP/KeLdoOs43wbK9p0k5de4Vyf9H775rkHknemOSPSd6Z5FiXDy4Szbtdkvsk+UmSTye51OXhfvQhsyf6BjZAvS9NcpJLe0lzjfFA0b5H2glJtulPXttH3p3k36Lf+1LRtnxVkveJfvecZV5E8Jz0S9qctubZqGOek/4CW4n20TWN/mWifd2gbQ9u0qjv2SS3Fa1b2vkrTdqcaD3cuMljfgThM4It4APQ/Uj6bd38H2n4v9lGninq/3iOYf6Pe8yKlh//Z8/q/d+zRPvTFdLrT8ghon2MZ8QeFxOU79HSq08rM8+5T5ILRfvH0+yChvsmeZ7oNb8SvYfVEbJ3kvOaNKBO0a8UveYDot9Bn8uxuZRtwLcnsl+Sm6+9qsczknwnyfdEy4kvmZWeL0G4vy8zvoT+b75kS9G6wJ58/eyY5MWi/u/3on3Wk7OfUcbPkv3Qx7Af8i82+5mIv4oaVuTxog+5Iuhx4OifFPTGP0QHPYPGtgZDTnRpxjeS7BuV0rsm912/FU27VkxInC+ahuF6YllylMqCjoHhsCQbhbQnJPmz6D1n+pMWnP1Fy0V7eq6X5NwkVyW5XUjDJr4ZdEBn5F4PiwkNdBbSrx0TROvuT1HZQFm4jg5Mx/PQvgwKsb0oA7qjg95YJdqWxq9FA0wPAc5vZDAQoeMz8Bk4OgIiH4gYJVuin3xZNO0vSe7Sn7wWnjdnvwRCXIdjj3xOtD7mgn4xQBufGXQEIDyLBSKGDSabBT0QxJD28ZggGhyQRqAbKbUFdo4eW4+gz/k/u9c4/o/ANfo/oD8xAEbM7hnUFyOl+gTaGomYj809LxDYke4neVanMbApMYoNEFDmeLnoZMFjvqT0rOT3vgSYIJSuKemhzX5gXPv5kKj93DukrXfwkMxWc+Qq1CqSWU2O5dLfaGaYOBe+i79v5dIBpxRnjWDfT2Sdg6AGJ3/roCfq5rqbBX0sC4PQKGXZWvS6c4Lec13RPDNBPy3MEnID+6hYILJzTBCdmZNGUOcp2YTVAxIHkI9Kvi0MOs3PRDsUzsjYTfR+BztdhEGcwddjziMOFMYS6bdd/qYuItStD0Roe5xMjnEDkZNFHUUpD/YXob3Jy2ypBLO5uajsANpiGij30qgU1ZcCkY2DHtoCESYCpLFiFinVs9l5Lg1dztYJ+HLXjOv/gP4UdQZ9isCXGXKXMNBjS9OQe35jQ9FVAfqzD6bNx37b6SKrpN+nW52yKjAKbTbwLdE06jTChCsXPA0LRIA0Hzy1BSJMeNA/NSZI9/YDPGuuHOsVpUEHchVdqsgXNP9uK72lNzDDBFsm/az0Gy9OiWWtiH3/o2JCA8t4pB8Z9F9t9NHJlcriyZWFAYW8rHy0QZ6ZqJwSlo3vF5Vj0BaIMGiQRgDhKdnEvUTz/0HUERkMHHTw3MDhebPo9X7ms6bRxWXUyNnhcykQoa0MH2CRtxRI+kCE7Y/fyaDtwCSBCPf5qWgellY9rNJ4CLioR5xpGwR1c1HZAS+MijHhGXMB5ZXSXSDyJtG06H+g1BZm57k0dDlbLw00Of93mpT9H9CfWFErgV3+TYb3gXHBd0xD7vk9tDXpj3W6UiDit8VoV9t+AKvTpzhdG202wESiVO7Xi25JR0qBCNuGBr7kru5zyT4A/4E+F5Tn7AemtR/u2bX9zCulQQenyMN9MuitIon2NhLd/mBQt4qM+MEfbtN89oMfTmlv99mwhs4NokbOGEYJRMC2d7yBxbIQfJDnYqcrgeH6qLkLbi/TLd22BSIfEXWAfhsCcjZBu7FsyL3iCg3ROnr2Ldu4o2g+OqqRa78cW4XP5jyYSWKHrH7x/T4Q8bANQn620L4gev0N+nIoBMhWJranCHTi6o+nVH4LRAyCZfL5rUkGaI/N5kZZoiYIXxe8PyrGwOoCR/ox0a2laCuGBSI4T/qlFwYt0roKRLBz9Nh6BH20dSAgJK3N/2E/+D8+l/wf5PqTh/ME3GPaFYwIvuMOUTkGpfo0OJtA+mVOZz6WlRL6JeedOPOR2/4yrE5L2xWRNhsAa++4tYn/itv1YL4EoczXF/UlcaXYkwtEeNbljS5OnAxvP6OMn7BQ9jOv5B6SyHRVks8nuVFIs4qMUqpIM0yPXcN2BuCUcrMxy5cbRA3L4xk1EGGPkc8MAKWycOiJPKXZ9HywjwyeSxmVXCDCYMshTfS55UNs4u+iMyqEz+RluZpDgRHykB5n/BG2wWJ7xc+j4p2Hl5N9Jses9IIRE4Lho1weg6DT52NQ+kRfjh6l8tNPfFls687n/aX7GzhDQ/q6CjJGgdWbZVE5Iq+UwfbANjbwmRroZzFvlGkDEex8m0bHKl7O1knz/o/zQPg/9F34P8j5WM9zpPd9XYNvm9R3xPqMsNVBut8GMR+bkxJWp7k2zdFmA8ChUNLjdlfOnqDkS9rK7AMRbJxJhX3eS7Qecqxv9jNv8JDsv3PiG8EZ4ng5aJc7SGcVyRL2UtEB7lQpV2Qc/OGDjY6lesAp5a63RuI7Slgejzm5YYEIDCvLq0XTMbyFAkf+RZls6c0CEQZda2OCDDrOsS6fB5tgNeCWjbCPzUyZcyC5MtgAmgtSPDMy2F7x86iY82Cwxw4ZvA9qPpdghmjLpl7iWSJmNry5E/PlDoSVyk8/iWWhDchr52hwYB5L53kWCt5C4NDxpPC2GSsPvt7mZNCXWB+dFZ25erEJQm7gaBu07Pu8nfMZO1/i8nlI9/6Pz/i/5TJYZvD+j5VEfBOfc/7LGDaQPFf0Hl+KCR2ADeI7JsHqswT9yerLMB/LW27YMZMTBua4Delpa9Mcw/LjLwmo+U6bYLLKEQ/sG+ZLEMpMH8CX+OeK+EDE/CSBOLbvt6Ei3n5GGT9hIe1n3uAhV0dlCyUjiIO3kRv8YUdR/WoZHPwNa+hSIHJT0XRmup5RV0QMeyuDASiWxZYf1zidYdtMUdpgsDanN47YWzkHy3jsL3rd7kHfRsnwS89nnZKO2AaHy8jnl3JL94xQ1x5zHiuC3g/+w87W3EJ0L5sZHY6kBM7seNHvi7PqUvnpJ6cEHQObHYJkGy8GImxnkLZn0MNx0vsuL22slEE7GlW4d9w6moTtRe91UdDTz9DHPgpdnxFpg/yro7KFnP/7jJT9H5T6k/E20XvuGxMCsY1GlUl9x7D6ZGAn/QynMx9Lv/IwuBsECkxejFydepaFz202YFiQZCuZtFEJH4h4DnB/40sud599IOKx5/9U0BulZ50P+1nUdBWIbOf+/rD7uzT4gzVkHPwNSy8FIgzqpJ8Q9OMGIoeL6k+UfFkuFU1nKdKzoej+J+X4gWieeNC1K84RLdu4zEcgYgfEStsXxqGi+d7udLlXc3NwVsdTCkT8+Yrnu78ZEHNYoMn9IHcSH+xVS+zfU6oT8jHTibAaQn5WP2Igwu8ckBbtGfgtDQ4LM5iQ5wLpd+5dwquPzNjGPe9Uyk9541tP2DL62EdhfQtEGChL/g9K/ck4V3T2zeDZNZuI+g5fvlEZVp/Wn9kaMMzHxkCEoN+4k/Sf18nVqYdDpp42G/CQh3Mh9LncWzSG+ZL4rH4igy/hbJlRCkQAHf07R+lZp7Uf7rku7Gfe6CoQMWx/zigN/rCN9KL1OPiDNXTurRl+7AVjPiImiDYa18VthGFlse+LZSGCR+8PWUbOEs0zE/RdMCf5ffZRmDQQOT8qpVc/rBxFqDPS3hATGggQSD8s6FnpuEr0+2wZNcLKVzxPUQpEjE1FzwUYOI4S3IeABA6U/CFWIB8Hw6IuZ1P0E1Y4chwvek0MRABbJ+1dMaEB50j6XNB3BTbO9sokYGs5KG9cmrdAJPZRaAtEbNLAOY5IqS3aIP/qqGxhXP8H9KfSWw8MOuTfMiZ0xJkyue9oq08GZtL8GzNQCkQ8DJy+b1id5g6r8tJEDGLbbMBj27CXSLv/KwUiHnyJ7/vDApGcHrq2HyB/7F/rHTzkmqhsoc1ogNUDv7dmh/RK2AAWB3+wBs29jcEyGWkYfoRBjTQfhcOwstj35cryY9G0XNTJysgq0fSZ/qSpIVK+OirHwAKRPWNCC9jEhVEpvb1/O5T6VunvUKQRWOZg0CU99xbFTqJpJ4nu5UZOk8ET4eY8jg56g/Msvq35O/cjR9uK/tKinQc4MMl7r0ntQXDC88ffSTGbiTBbPD0qGzgAyW8w5AIRKN0TaEfS5oK+K+jfk4KdMnBEKO8xQWeByGZBD22BCBMP0vzKl9FWbyXI35X/21wG/R+UAntbZWP7ZF2A78gFeqPSVp/2Bl3EAhHemilBup+QWJ3mAgt7k8zTZgOe94jmY+u+tFoHwwIReyaCBGOcQITAyWizHxjXflhdxn5m+5PWH6yyvOC8SzDgxPwlsf0xomKvL3U4fuhqL/c53s8Lg8HFost7ERt8osAoZWEWHcviYbD6ruj1GAxLnhyIY8BhRkOUv8U1ubuBqD7n3IfhO5cXnHwJGxyiGKxM8LsrPDOHeznvEGE2zTXUI+1hW1Zx5hRhleUQ0XMJPDOBEOcKGNx8sLmxDJavJH5FhBP0rHrRyWm780SfY5XLAweKBrCcySDYXSlaBn8viN9lkusnpb1bv+ccYRvQVgv54TPa5grp2SZ11TVsx0zDLqKTBvoo7fd90fKzrWSsaHRRjKi3+os6kx0yOpM2Yl6ka/9X6k/YIK+GsopaWgWcFiZHbSu4bcTymrC9gU3Sd3IBTvSxbUKQNE6dAtveUY9gAyWwwaVR2TCuL8H/WyARBZ9iHCkaqLHaxYQEfzLOs45iP7QF9rNbk7fSAjO/3MnzhaDLsvBuPgczcdxLQlrX8D2LjT1ED3IRkedg1YBDnQwgz5bB3wBpgxUTfsfltaLBS2mbZFw2av6lLLuL/h8SDJo+yAHv1BhYeYZdJX+WIQcDC6s6Xdga92G1iGVwnPBsX2r37BwVE7K96Cvw1B1/V+Yf+s1i9B3zzY5RMU/wUwX7if70QqVSqVQqlUqlUqlUKpVKpVKpVCqVSqVSqVQqlUqlUqlUKpVKpVKpVCqVSqVS+Z/kv+bBUABB9k7qAAAAAElFTkSuQmCC>