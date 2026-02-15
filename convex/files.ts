import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// Generate upload URL for client-side uploads
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

// Get download URL for a stored file
export const getDownloadUrl = query({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    return await ctx.storage.getUrl(args.storageId);
  },
});

// Store file metadata after upload (called from API route)
export const storeFileMetadata = mutation({
  args: {
    quotationId: v.id("quotations"),
    storageId: v.id("_storage"),
    fileName: v.string(),
    fileSize: v.number(),
    changeDescription: v.string(),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const quotation = await ctx.db.get(args.quotationId);
    if (!quotation) throw new Error("Quotation not found");

    const newVersion = quotation.currentVersion + 1;

    const versionId = await ctx.db.insert("quotationVersions", {
      quotationId: args.quotationId,
      version: newVersion,
      fileId: args.storageId,
      fileName: args.fileName,
      fileSize: args.fileSize,
      fileType: "docx",
      changeDescription: args.changeDescription,
      generatedAt: Date.now(),
      generatedBy: args.userId,
    });

    await ctx.db.patch(args.quotationId, {
      currentVersion: newVersion,
      generationStatus: "completed",
      lastGeneratedAt: Date.now(),
      updatedAt: Date.now(),
    });

    await ctx.db.insert("activityLogs", {
      quotationId: args.quotationId,
      userId: args.userId,
      action: "document_generated",
      details: `Generated version ${newVersion}: ${args.fileName}`,
      createdAt: Date.now(),
    });

    return { versionId, version: newVersion };
  },
});

// Get file URL by version ID
export const getFileByVersionId = query({
  args: { versionId: v.id("quotationVersions") },
  handler: async (ctx, args) => {
    const version = await ctx.db.get(args.versionId);
    if (!version || !version.fileId) return null;

    const url = await ctx.storage.getUrl(version.fileId);
    return {
      url,
      fileName: version.fileName,
      fileSize: version.fileSize,
      version: version.version,
    };
  },
});

// Get latest file for a quotation
export const getLatestFile = query({
  args: { quotationId: v.id("quotations") },
  handler: async (ctx, args) => {
    const versions = await ctx.db
      .query("quotationVersions")
      .withIndex("by_quotationId", (q) => q.eq("quotationId", args.quotationId))
      .order("desc")
      .first();

    if (!versions || !versions.fileId) return null;

    const url = await ctx.storage.getUrl(versions.fileId);
    return {
      url,
      fileName: versions.fileName,
      fileSize: versions.fileSize,
      version: versions.version,
      generatedAt: versions.generatedAt,
    };
  },
});
