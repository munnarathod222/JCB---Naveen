import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const MAX_FILE_BYTES = 3 * 1024 * 1024; // 3 MB max after compression

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 3 MB limit. Please compress or use a smaller file." },
        { status: 413 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_") || "upload";

    const saved = await prisma.mediaFile.create({
      data: {
        filename: safeName,
        mimeType: file.type || "application/octet-stream",
        size: buffer.length,
        data: buffer.toString("base64"),
      },
      select: { id: true, filename: true, mimeType: true, size: true },
    });

    return NextResponse.json({
      id: saved.id,
      url: `/api/files/${saved.id}`,
      mimeType: saved.mimeType,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
