// prisma/seed.ts
import { PrismaClient } from '../generated/prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import * as dotenv from 'dotenv';
import bcrypt from 'bcrypt';

dotenv.config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const categories = [
  { id: 'FICTION_ROMANCE_UUID', name: 'Romance', description: 'Classic and modern romantic literature.' },
  { id: 'FICTION_SCI_FI_UUID', name: 'Sci-Fi', description: 'Science fiction and speculative novels.' },
  { id: 'FICTION_MYSTERY_UUID', name: 'Mystery', description: 'Thrillers, suspense, and detective fiction.' },
  { id: 'FICTION_FANTASY_UUID', name: 'Fantasy', description: 'Epic worlds, magic systems, and mythical tales.' },
  { id: 'FICTION_CLASSICS_UUID', name: 'Classics', description: 'Timeless masterpieces and historical fiction.' },
  { id: 'FICTION_HORROR_UUID', name: 'Horror', description: 'Gothic terror and spine-chilling fiction.' },
  { id: 'FICTION_PHILOSOPHICAL_UUID', name: 'Philosophical', description: 'Novels exploring existentialism and philosophy.' },
];

const books = [
  {
    title: "Pride and Prejudice",
    author: "Jane Austen",
    description: "A classic romantic novel charting the emotional development of protagonist Elizabeth Bennet, who learns the error of making hasty judgments.",
    price: 14.99,
    stock: 150,
    coverImage: "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400",
    categoryId: "FICTION_ROMANCE_UUID"
  },
  {
    title: "Frankenstein; Or, The Modern Prometheus",
    author: "Mary Wollstonecraft Shelley",
    description: "The story of gifted scientist Victor Frankenstein, who succeeds in giving life to a being of his own creation, only to reject the monster.",
    price: 12.50,
    stock: 85,
    coverImage: "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?auto=format&fit=crop&q=80&w=400",
    categoryId: "FICTION_SCI_FI_UUID"
  },
  {
    title: "The Adventures of Sherlock Holmes",
    author: "Arthur Conan Doyle",
    description: "A collection of twelve short stories featuring the legendary consulting detective Sherlock Holmes and his companion Dr. Watson.",
    price: 16.95,
    stock: 200,
    coverImage: "https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&q=80&w=400",
    categoryId: "FICTION_MYSTERY_UUID"
  },
  {
    title: "Alice's Adventures in Wonderland",
    author: "Lewis Carroll",
    description: "The fantasy tale of a young girl named Alice who falls through a rabbit hole into a subterranean fantasy world populated by peculiar creatures.",
    price: 9.99,
    stock: 120,
    coverImage: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&q=80&w=400",
    categoryId: "FICTION_FANTASY_UUID"
  },
  {
    title: "Moby Dick; Or, The Whale",
    author: "Herman Melville",
    description: "The sailor Ishmael's narrative of the obsessive quest of Ahab, captain of the whaling ship Pequod, for revenge on Moby Dick.",
    price: 18.00,
    stock: 60,
    coverImage: "https://images.unsplash.com/photo-1541963463532-d68292c34b19?auto=format&fit=crop&q=80&w=400",
    categoryId: "FICTION_CLASSICS_UUID"
  },
  {
    title: "Dracula",
    author: "Bram Stoker",
    description: "The legendary gothic horror novel that introduced the vampire Count Dracula and established many conventions of subsequent vampire fantasy.",
    price: 13.49,
    stock: 95,
    coverImage: "https://images.unsplash.com/photo-1509248961158-e54f6934749c?auto=format&fit=crop&q=80&w=400",
    categoryId: "FICTION_HORROR_UUID"
  },
  {
    title: "The Great Gatsby",
    author: "F. Scott Fitzgerald",
    description: "Set in the Jazz Age on Long Island, near New York City, the novel depicts first-person narrator Nick Carraway's interactions with mysterious millionaire Jay Gatsby.",
    price: 11.99,
    stock: 110,
    coverImage: "https://images.unsplash.com/photo-1495640388908-05fa85288e61?auto=format&fit=crop&q=80&w=400",
    categoryId: "FICTION_CLASSICS_UUID"
  },
  {
    title: "The Metamorphosis",
    author: "Franz Kafka",
    description: "The surrealist story of salesman Gregor Samsa, who wakes up one morning to find himself inexplicably transformed into a huge insect.",
    price: 8.99,
    stock: 70,
    coverImage: "https://images.unsplash.com/photo-1576872381149-78ef7871f4b8?auto=format&fit=crop&q=80&w=400",
    categoryId: "FICTION_PHILOSOPHICAL_UUID"
  },
  {
    title: "The Picture of Dorian Gray",
    author: "Oscar Wilde",
    description: "A philosophical novel centering on a refined man who trades his soul so that a painted portrait ages and bears the scars of his corruption while he remains young.",
    price: 12.99,
    stock: 130,
    coverImage: "https://images.unsplash.com/photo-1516979187457-637abb4f9353?auto=format&fit=crop&q=80&w=400",
    categoryId: "FICTION_PHILOSOPHICAL_UUID"
  },
  {
    title: "Ulysses",
    author: "James Joyce",
    description: "A modernist masterpiece chronicling the perambulations of Leopold Bloom through Dublin in the course of an ordinary day, 16 June 1904.",
    price: 24.99,
    stock: 40,
    coverImage: "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&q=80&w=400",
    categoryId: "FICTION_CLASSICS_UUID"
  }
];

async function main() {
  console.log('🌱 Initializing database inventory seeding operations...');

  // 1. Seed Categories using upsert to bypass structural identity violations
  for (const cat of categories) {
    await prisma.category.upsert({
      where: { id: cat.id },
      update: { name: cat.name, description: cat.description },
      create: cat,
    });
  }
  console.log(`   └─ Successfully synchronized ${categories.length} core book categories.`);

  // 2. Seed Books using upsert targeted on unique compound key bounds [title + author]
  for (const book of books) {
    await prisma.book.upsert({
      where: {
        title_author: {
          title: book.title,
          author: book.author,
        },
      },
      update: {
        description: book.description,
        price: book.price,
        stock: book.stock,
        coverImage: book.coverImage,
        categoryId: book.categoryId,
      },
      create: book,
    });
  }
  console.log(`   └─ Successfully synchronized ${books.length} inventory catalog records.`);

  // 3. Seed Admin User (secure method)
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@bookbazaar.local';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123'; // Change in production!
  const adminName = process.env.ADMIN_NAME || 'System Administrator';

  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    console.warn('⚠️  Admin credentials not set in .env. Using default credentials. Change immediately!');
  }

  const saltRounds = 12;
  const hashedPassword = await bcrypt.hash(adminPassword, saltRounds);

  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
      password: hashedPassword,
      role: 'ADMIN',
    },
    create: {
      email: adminEmail,
      name: adminName,
      password: hashedPassword,
      role: 'ADMIN',
    },
  });

  console.log(`   └─ Admin user seeded: ${adminUser.email} (role: ADMIN)`);

  console.log('🏁 Database seeding process finished perfectly!');
}

main()
  .catch((e) => {
    console.error('❌ Critical failure encountered during db data hydration:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });