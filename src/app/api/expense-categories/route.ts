import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDefaultExpenseCategories } from "@/lib/expenseCategories";
import { z } from "zod";

export async function GET() {
  try {
    await ensureDefaultExpenseCategories();
    const categories = await prisma.expenseCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return NextResponse.json(categories);
  } catch (err) {
    console.error("GET /api/expense-categories error:", err);
    return NextResponse.json({ error: "Failed to load categories" }, { status: 500 });
  }
}

const createSchema = z.object({
  name: z.string().min(1, "Category name is required"),
  color: z.string().default("emerald"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid category" },
        { status: 400 }
      );
    }

    const baseSlug = parsed.data.name
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || "CUSTOM";
    const slug = `${baseSlug}_${Date.now().toString().slice(-4)}`;

    const created = await prisma.expenseCategory.create({
      data: {
        name: parsed.data.name.trim(),
        slug,
        color: parsed.data.color,
        isSystem: false,
        sortOrder: 10,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/expense-categories error:", err);
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}

const updateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  color: z.string().min(1),
});

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    }
    const updated = await prisma.expenseCategory.update({
      where: { id: parsed.data.id },
      data: {
        name: parsed.data.name.trim(),
        color: parsed.data.color,
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/expense-categories error:", err);
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    const existing = await prisma.expenseCategory.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }
    if (existing.isSystem) {
      return NextResponse.json(
        { error: "Core categories cannot be deleted (you can rename them)." },
        { status: 400 }
      );
    }
    await prisma.expenseCategory.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/expense-categories error:", err);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}
