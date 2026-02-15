import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const inputDataValidator = v.object({
  capacityKW: v.number(),
  panelWattage: v.number(),
  interestModel: v.string(),
  tenureMonths: v.number(),
  location: v.string(),
  roofType: v.string(),
  includeZeroExport: v.boolean(),
  zeroExportCapacity: v.optional(v.number()),
  notes: v.optional(v.string()),
});

const calculatedSummaryValidator = v.object({
  monthlyEMI: v.number(),
  totalPanels: v.number(),
  spaceRequired: v.number(),
  tenureYears: v.number(),
  estimatedSavingsPerMonth: v.number(),
  co2SavingsPerYear: v.number(),
});

export const list = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const quotations = await ctx.db
      .query("quotations")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .order("desc")
      .collect();

    // Get client info for each quotation
    const withClients = await Promise.all(
      quotations.map(async (q) => {
        const client = await ctx.db.get(q.clientId);
        return { ...q, client };
      })
    );

    return withClients;
  },
});

export const listByStatus = query({
  args: { status: v.string() },
  handler: async (ctx, args) => {
    const quotations = await ctx.db
      .query("quotations")
      .withIndex("by_status", (q) => q.eq("status", args.status))
      .order("desc")
      .collect();

    const withClients = await Promise.all(
      quotations.map(async (q) => {
        const client = await ctx.db.get(q.clientId);
        return { ...q, client };
      })
    );

    return withClients;
  },
});

export const getById = query({
  args: { id: v.id("quotations") },
  handler: async (ctx, args) => {
    const quotation = await ctx.db.get(args.id);
    if (!quotation) return null;

    const client = await ctx.db.get(quotation.clientId);
    const user = await ctx.db.get(quotation.userId);
    const versions = await ctx.db
      .query("quotationVersions")
      .withIndex("by_quotationId", (q) => q.eq("quotationId", args.id))
      .order("desc")
      .collect();

    return { ...quotation, client, user, versions };
  },
});

export const getByNumber = query({
  args: { quotationNumber: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("quotations")
      .withIndex("by_quotationNumber", (q) =>
        q.eq("quotationNumber", args.quotationNumber)
      )
      .first();
  },
});

export const create = mutation({
  args: {
    clientId: v.id("clients"),
    userId: v.id("users"),
    inputData: inputDataValidator,
    calculatedSummary: calculatedSummaryValidator,
  },
  handler: async (ctx, args) => {
    // Generate quotation number
    const year = new Date().getFullYear();
    const count = await ctx.db.query("quotations").collect();
    const num = (count.length + 1).toString().padStart(3, "0");
    const quotationNumber = `UQT-${year}-${num}`;

    const now = Date.now();

    const quotationId = await ctx.db.insert("quotations", {
      quotationNumber,
      clientId: args.clientId,
      userId: args.userId,
      status: "draft",
      inputData: args.inputData,
      calculatedSummary: args.calculatedSummary,
      currentVersion: 0,
      createdAt: now,
      updatedAt: now,
    });

    // Log activity
    await ctx.db.insert("activityLogs", {
      quotationId,
      userId: args.userId,
      action: "created",
      details: `Created quotation ${quotationNumber}`,
      createdAt: now,
    });

    return quotationId;
  },
});

export const update = mutation({
  args: {
    id: v.id("quotations"),
    inputData: v.optional(inputDataValidator),
    calculatedSummary: v.optional(calculatedSummaryValidator),
    status: v.optional(v.string()),
    assignedTo: v.optional(v.id("users")),
    priority: v.optional(v.string()),
    dueDate: v.optional(v.number()),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const { id, userId, ...updates } = args;
    const quotation = await ctx.db.get(id);
    if (!quotation) throw new Error("Quotation not found");

    const cleanUpdates = Object.fromEntries(
      Object.entries(updates).filter(([, v]) => v !== undefined)
    );

    await ctx.db.patch(id, {
      ...cleanUpdates,
      updatedAt: Date.now(),
    });

    // Log status change
    if (updates.status && updates.status !== quotation.status) {
      await ctx.db.insert("activityLogs", {
        quotationId: id,
        userId,
        action: "status_changed",
        details: `Status changed from ${quotation.status} to ${updates.status}`,
        createdAt: Date.now(),
      });
    }

    return id;
  },
});

export const updateStatus = mutation({
  args: {
    id: v.id("quotations"),
    status: v.string(),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const quotation = await ctx.db.get(args.id);
    if (!quotation) throw new Error("Quotation not found");

    await ctx.db.patch(args.id, {
      status: args.status,
      updatedAt: Date.now(),
    });

    await ctx.db.insert("activityLogs", {
      quotationId: args.id,
      userId: args.userId,
      action: "status_changed",
      details: `Status changed from ${quotation.status} to ${args.status}`,
      createdAt: Date.now(),
    });

    return args.id;
  },
});

export const remove = mutation({
  args: { id: v.id("quotations") },
  handler: async (ctx, args) => {
    // Delete related versions
    const versions = await ctx.db
      .query("quotationVersions")
      .withIndex("by_quotationId", (q) => q.eq("quotationId", args.id))
      .collect();

    for (const version of versions) {
      await ctx.db.delete(version._id);
    }

    // Delete related chat messages
    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_quotationId", (q) => q.eq("quotationId", args.id))
      .collect();

    for (const msg of messages) {
      await ctx.db.delete(msg._id);
    }

    // Delete related activity logs
    const logs = await ctx.db
      .query("activityLogs")
      .withIndex("by_quotationId", (q) => q.eq("quotationId", args.id))
      .collect();

    for (const log of logs) {
      await ctx.db.delete(log._id);
    }

    return await ctx.db.delete(args.id);
  },
});

export const addVersion = mutation({
  args: {
    quotationId: v.id("quotations"),
    filePath: v.optional(v.string()),
    fileType: v.string(),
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
      filePath: args.filePath,
      fileType: args.fileType,
      changeDescription: args.changeDescription,
      generatedAt: Date.now(),
      generatedBy: args.userId,
    });

    await ctx.db.patch(args.quotationId, {
      currentVersion: newVersion,
      updatedAt: Date.now(),
    });

    await ctx.db.insert("activityLogs", {
      quotationId: args.quotationId,
      userId: args.userId,
      action: "document_generated",
      details: `Generated version ${newVersion}`,
      createdAt: Date.now(),
    });

    return versionId;
  },
});

export const getStats = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const quotations = await ctx.db
      .query("quotations")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .collect();

    const byStatus = {
      draft: 0,
      in_progress: 0,
      in_review: 0,
      completed: 0,
      rejected: 0,
    };

    let totalEMI = 0;
    let totalCapacity = 0;

    for (const q of quotations) {
      byStatus[q.status as keyof typeof byStatus]++;
      totalEMI += q.calculatedSummary.monthlyEMI;
      totalCapacity += q.inputData.capacityKW;
    }

    const thisMonth = quotations.filter(
      (q) => q.createdAt > Date.now() - 30 * 24 * 60 * 60 * 1000
    ).length;

    return {
      total: quotations.length,
      thisMonth,
      byStatus,
      totalMonthlyEMI: totalEMI,
      totalCapacityKW: totalCapacity,
      conversionRate:
        quotations.length > 0
          ? ((byStatus.completed / quotations.length) * 100).toFixed(1)
          : 0,
    };
  },
});

export const getRecentActivity = query({
  args: { userId: v.id("users"), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const logs = await ctx.db
      .query("activityLogs")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(args.limit || 10);

    const withDetails = await Promise.all(
      logs.map(async (log) => {
        let quotation = null;
        let client = null;

        if (log.quotationId) {
          quotation = await ctx.db.get(log.quotationId);
          if (quotation) {
            client = await ctx.db.get(quotation.clientId);
          }
        }

        return { ...log, quotation, client };
      })
    );

    return withDetails;
  },
});

// Generation status tracking
export const startGeneration = mutation({
  args: {
    id: v.id("quotations"),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      generationStatus: "generating",
      generationStartedAt: Date.now(),
      generationProgress: 0,
      generationMessage: "Starting document generation...",
      updatedAt: Date.now(),
    });
    return args.id;
  },
});

export const completeGeneration = mutation({
  args: {
    id: v.id("quotations"),
    success: v.boolean(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      generationStatus: args.success ? "completed" : "failed",
      lastGeneratedAt: args.success ? Date.now() : undefined,
      updatedAt: Date.now(),
    });
    return args.id;
  },
});

export const resetGenerationStatus = mutation({
  args: {
    id: v.id("quotations"),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      generationStatus: "idle",
      generationProgress: 0,
      generationMessage: undefined,
      updatedAt: Date.now(),
    });
    return args.id;
  },
});

export const updateGenerationProgress = mutation({
  args: {
    id: v.id("quotations"),
    progress: v.number(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      generationProgress: args.progress,
      generationMessage: args.message,
      updatedAt: Date.now(),
    });
    return args.id;
  },
});
