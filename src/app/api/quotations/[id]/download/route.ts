import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../../../../convex/_generated/api";
import { Id } from "../../../../../../convex/_generated/dataModel";
import fs from "fs";
import path from "path";

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
const GENERATED_DOCS_DIR = path.join(process.cwd(), "generated-docs");

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const versionId = searchParams.get("versionId");
    const filename = searchParams.get("filename"); // Legacy support for local files

    // New: Get file from Convex storage by version ID
    if (versionId) {
      const fileInfo = await convex.query(api.files.getFileByVersionId, {
        versionId: versionId as Id<"quotationVersions">,
      });

      if (!fileInfo || !fileInfo.url) {
        return NextResponse.json(
          { error: "File not found in storage" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        url: fileInfo.url,
        fileName: fileInfo.fileName,
        fileSize: fileInfo.fileSize,
        version: fileInfo.version,
      });
    }

    // New: Get latest file from Convex storage
    if (!filename) {
      const latestFile = await convex.query(api.files.getLatestFile, {
        quotationId: id as Id<"quotations">,
      });

      if (latestFile && latestFile.url) {
        return NextResponse.json({
          url: latestFile.url,
          fileName: latestFile.fileName,
          fileSize: latestFile.fileSize,
          version: latestFile.version,
          generatedAt: latestFile.generatedAt,
        });
      }

      return NextResponse.json(
        { error: "No files found for this quotation" },
        { status: 404 }
      );
    }

    // Legacy: Download local file by filename
    const filePath = path.join(GENERATED_DOCS_DIR, filename);

    // Security check: ensure the file is within the generated-docs directory
    const resolvedPath = path.resolve(filePath);
    if (!resolvedPath.startsWith(path.resolve(GENERATED_DOCS_DIR))) {
      return NextResponse.json(
        { error: "Invalid file path" },
        { status: 403 }
      );
    }

    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { error: "File not found" },
        { status: 404 }
      );
    }

    const fileBuffer = fs.readFileSync(filePath);
    const contentType = filename.endsWith(".pdf")
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": fileBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error("Download error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to download file" },
      { status: 500 }
    );
  }
}
