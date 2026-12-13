import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const addImageSchema = z.object({
  url: z.string().min(1),
  caption: z.string().optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = addImageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid image data" }, { status: 400 });
    }
    const image = await prisma.jcbImage.create({
      data: {
        jcbId: id,
        url: parsed.data.url,
        caption: parsed.data.caption || null,
      },
    });
    return NextResponse.json(image, { status: 201 });
  } catch (err) {
    console.error("POST /api/jcbs/[id]/images error:", err);
    return NextResponse.json({ error: "Failed to save image" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const imageId = req.nextUrl.searchParams.get("imageId");
    if (!imageId) {
      return NextResponse.json({ error: "imageId is required" }, { status: 400 });
    }
    await prisma.jcbImage.delete({ where: { id: imageId } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/jcbs/[id]/images error:", err);
    return NextResponse.json({ error: "Failed to delete image" }, { status: 500 });
  }
}
