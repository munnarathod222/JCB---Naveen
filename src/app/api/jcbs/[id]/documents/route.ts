import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const addDocSchema = z.object({
  docType: z.enum(["RC", "INSURANCE", "FITNESS", "PERMIT", "PUC", "OTHER"]),
  title: z.string().optional().nullable(),
  fileUrl: z.string().min(1),
  expiryDate: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = addDocSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid document data" }, { status: 400 });
    }
    const doc = await prisma.jcbDocument.create({
      data: {
        jcbId: id,
        docType: parsed.data.docType,
        title: parsed.data.title || null,
        fileUrl: parsed.data.fileUrl,
        expiryDate: parsed.data.expiryDate ? new Date(parsed.data.expiryDate) : null,
        notes: parsed.data.notes || null,
      },
    });
    return NextResponse.json(doc, { status: 201 });
  } catch (err) {
    console.error("POST /api/jcbs/[id]/documents error:", err);
    return NextResponse.json({ error: "Failed to save document" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const patchSchema = z.object({
      docId: z.string().min(1),
      jcbId: z.string().min(1).optional(),
      docType: z.enum(["RC", "INSURANCE", "FITNESS", "PERMIT", "PUC", "OTHER"]).optional(),
      title: z.string().optional().nullable(),
      fileUrl: z.string().min(1).optional(),
      expiryDate: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
    });
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update data" }, { status: 400 });
    }
    const { docId, jcbId, docType, title, fileUrl, expiryDate, notes } = parsed.data;
    const updated = await prisma.jcbDocument.update({
      where: { id: docId },
      data: {
        ...(jcbId !== undefined ? { jcbId } : {}),
        ...(docType !== undefined ? { docType } : {}),
        ...(title !== undefined ? { title: title || null } : {}),
        ...(fileUrl !== undefined ? { fileUrl } : {}),
        ...(expiryDate !== undefined
          ? { expiryDate: expiryDate ? new Date(expiryDate) : null }
          : {}),
        ...(notes !== undefined ? { notes: notes || null } : {}),
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/jcbs/[id]/documents error:", err);
    return NextResponse.json({ error: "Failed to update document" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const docId = req.nextUrl.searchParams.get("docId");
    if (!docId) {
      return NextResponse.json({ error: "docId is required" }, { status: 400 });
    }
    await prisma.jcbDocument.delete({ where: { id: docId } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/jcbs/[id]/documents error:", err);
    return NextResponse.json({ error: "Failed to delete document" }, { status: 500 });
  }
}
