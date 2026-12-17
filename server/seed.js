require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");
const Resource = require("./models/Resource");
const BorrowRecord = require("./models/BorrowRecord");
const { calculateBaseDeposit } = require("./utils/rules");
const { getEmbedding } = require("./services/embeddingService");

const SAMPLE_ITEMS = [
  {
    name: "Engineering Mathematics (Kreyszig 10th Ed)",
    category: "book",
    description: "Advanced engineering mathematics textbook for calculus, linear algebra, and differential equations.",
    recommendedDays: 7,
    availableCount: 2,
    estimatedValue: 650,
  },
  {
    name: "The Pragmatic Programmer",
    category: "book",
    description: "Classic software engineering and coding best practices book in great condition.",
    recommendedDays: 7,
    availableCount: 1,
    estimatedValue: 500,
  },
  {
    name: "Casio fx-991EX ClassWiz Scientific Calculator",
    category: "calculator",
    description: "Non-programmable scientific calculator allowed in midsem and endsem engineering exams.",
    recommendedDays: 3,
    availableCount: 2,
    estimatedValue: 1200,
  },
  {
    name: "Navy Blue Placement Interview Blazer (Size M)",
    category: "blazer",
    description: "Formal navy coat and suit jacket for campus placements, interviews, and presentations.",
    recommendedDays: 2,
    availableCount: 1,
    estimatedValue: 3000,
  },
  {
    name: "Hero Sprint 21-Gear Mountain Bicycle",
    category: "cycle",
    description: "Well-maintained 21-speed gear cycle with lock for quick rides across campus and lecture halls.",
    recommendedDays: 2,
    availableCount: 1,
    estimatedValue: 8000,
  },
  {
    name: "Dune by Frank Herbert (Paperback)",
    category: "book",
    description: "Science fiction novel for weekend hostel reading.",
    recommendedDays: 10,
    availableCount: 1,
    estimatedValue: 400,
  },
];

async function seed() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required in .env to run seed");
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB Atlas for seeding...");

  await Promise.all([
    BorrowRecord.deleteMany({}),
    Resource.deleteMany({}),
    User.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash("password123", 10);

  const [aarav, diya] = await User.create([
    {
      collegeId: "2023CS101",
      name: "Aarav Sharma",
      hostelBlock: "Block A",
      roomNumber: "204",
      passwordHash,
      trustScore: 100,
    },
    {
      collegeId: "2023EC205",
      name: "Diya Nair",
      hostelBlock: "Block C",
      roomNumber: "112",
      passwordHash,
      trustScore: 95,
    },
  ]);

  for (let i = 0; i < SAMPLE_ITEMS.length; i += 1) {
    const item = SAMPLE_ITEMS[i];
    const owner = i % 2 === 0 ? aarav : diya;
    const depositAmount = calculateBaseDeposit(item.estimatedValue, item.category);
    const embedding =
      (await getEmbedding(`${item.name} ${item.category} ${item.description}`, "Document")) || [];

    await Resource.create({
      ownerId: owner._id,
      resourceType: "physical",
      name: item.name,
      category: item.category,
      description: item.description,
      photoUrl: "",
      recommendedDays: item.recommendedDays,
      availableCount: item.availableCount,
      estimatedValue: item.estimatedValue,
      depositAmount,
      embedding,
    });
  }

  console.log("Seeded 2 students (2023CS101 / 2023EC205, password: password123) and 6 items.");
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
