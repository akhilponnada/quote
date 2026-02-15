import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../../../../convex/_generated/api";
import { Id } from "../../../../../../convex/_generated/dataModel";
import { runClaudeCode, getAssetsPath, readFileBuffer, getFileStats } from "@/lib/claude-code-runner";
import { buildQuotationPrompt } from "@/lib/prompt-builder";

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

// Helper to update progress
async function updateProgress(id: string, progress: number, message: string) {
  try {
    await convex.mutation(api.quotations.updateGenerationProgress, {
      id: id as Id<"quotations">,
      progress,
      message,
    });
  } catch (e) {
    console.error("Failed to update progress:", e);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const jobId = `${id}-${Date.now()}`;

    // Fetch actual quotation from Convex
    const quotation = await convex.query(api.quotations.getById, {
      id: id as Id<"quotations">,
    });

    if (!quotation) {
      return NextResponse.json(
        { success: false, error: "Quotation not found" },
        { status: 404 }
      );
    }

    // Mark generation as started (0%)
    await convex.mutation(api.quotations.startGeneration, {
      id: id as Id<"quotations">,
    });

    // Progress: 5% - Preparing prompt
    await updateProgress(id, 5, "Preparing document template...");

    // Get assets path for document generation
    const assetsPath = getAssetsPath();

    // Build the prompt using real data
    const prompt = buildQuotationPrompt(
      {
        quotationNumber: quotation.quotationNumber,
        client: {
          name: quotation.client?.name || "Unknown Client",
          contactPerson: quotation.client?.contactPerson,
          address: quotation.client?.address,
          city: quotation.client?.city,
          state: quotation.client?.state,
        },
        input: {
          capacityKW: quotation.inputData.capacityKW,
          panelWattage: quotation.inputData.panelWattage,
          interestModel: quotation.inputData.interestModel as "flat" | "reducing",
          tenureMonths: quotation.inputData.tenureMonths,
          location: quotation.inputData.location,
          roofType: quotation.inputData.roofType as "RCC" | "Sheet" | "Mixed",
          includeZeroExport: quotation.inputData.includeZeroExport,
          zeroExportCapacity: quotation.inputData.zeroExportCapacity || 0,
          notes: quotation.inputData.notes || "",
        },
        summary: quotation.calculatedSummary,
        createdAt: quotation.createdAt,
      },
      jobId,
      assetsPath
    );

    // Progress: 10% - Starting Claude
    await updateProgress(id, 10, "Starting AI document generation...");

    // Run Claude Code to generate the document with progress callback
    const result = await runClaudeCode(prompt, jobId, async (stage: string, pct: number) => {
      await updateProgress(id, pct, stage);
    });

    if (result.success && result.filePath) {
      // Progress: 80% - Document created, now uploading
      await updateProgress(id, 80, "Document created, uploading to cloud...");

      // Read the generated file
      const fileBuffer = readFileBuffer(result.filePath);
      const fileStats = getFileStats(result.filePath);

      if (fileBuffer && fileStats) {
        try {
          // Progress: 85% - Getting upload URL
          await updateProgress(id, 85, "Preparing cloud upload...");

          // Get upload URL from Convex
          const uploadUrl = await convex.mutation(api.files.generateUploadUrl, {});

          // Progress: 90% - Uploading
          await updateProgress(id, 90, "Uploading document...");

          // Upload file to Convex storage
          const uploadResponse = await fetch(uploadUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            },
            body: new Uint8Array(fileBuffer),
          });

          if (!uploadResponse.ok) {
            throw new Error(`Upload failed: ${uploadResponse.statusText}`);
          }

          const { storageId } = await uploadResponse.json();

          // Progress: 95% - Saving metadata
          await updateProgress(id, 95, "Saving document version...");

          // Store file metadata and create version
          const versionResult = await convex.mutation(api.files.storeFileMetadata, {
            quotationId: id as Id<"quotations">,
            storageId: storageId as Id<"_storage">,
            fileName: fileStats.name,
            fileSize: fileStats.size,
            changeDescription: "Generated quotation document",
            userId: quotation.userId,
          });

          // Progress: 100% - Complete
          await updateProgress(id, 100, "Document ready for download!");

          return NextResponse.json({
            success: true,
            storageId,
            version: versionResult.version,
            fileName: fileStats.name,
            fileSize: fileStats.size,
            message: "Quotation document generated and uploaded successfully",
          });
        } catch (uploadError) {
          console.error("Upload to Convex failed:", uploadError);

          // Mark generation as failed
          await convex.mutation(api.quotations.completeGeneration, {
            id: id as Id<"quotations">,
            success: false,
          });

          // Fall back to local file path
          return NextResponse.json({
            success: true,
            filePath: result.filePath,
            message: "Document generated locally (upload failed)",
            uploadError: uploadError instanceof Error ? uploadError.message : "Unknown upload error",
          });
        }
      }

      // File generated but couldn't read it
      return NextResponse.json({
        success: true,
        filePath: result.filePath,
        message: "Quotation document generated successfully",
      });
    } else {
      // Mark generation as failed
      await updateProgress(id, 0, "Generation failed: " + (result.error || "Unknown error"));
      await convex.mutation(api.quotations.completeGeneration, {
        id: id as Id<"quotations">,
        success: false,
      });

      return NextResponse.json(
        {
          success: false,
          error: result.error || "Failed to generate document",
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Document generation error:", error);

    // Try to mark as failed
    try {
      const { id } = await params;
      await convex.mutation(api.quotations.completeGeneration, {
        id: id as Id<"quotations">,
        success: false,
      });
    } catch {
      // ignore
    }

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
