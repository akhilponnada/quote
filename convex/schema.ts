import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    email: v.string(),
    password: v.string(),
    name: v.string(),
    role: v.string(), // admin | employee
    avatar: v.optional(v.string()),
  }).index("by_email", ["email"]),

  clients: defineTable({
    name: v.string(),
    contactPerson: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    address: v.optional(v.string()),
    city: v.optional(v.string()),
    state: v.optional(v.string()),
    pincode: v.optional(v.string()),
    gstNumber: v.optional(v.string()),
    avgMonthlyBill: v.optional(v.number()), // Average monthly electricity bill
    avgUnitsConsumed: v.optional(v.number()), // Average units consumed
    roofType: v.optional(v.string()), // RCC, Sheet, Mixed
    roofArea: v.optional(v.number()), // Available roof area in sq.ft
    userId: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_name", ["name"]),

  quotations: defineTable({
    quotationNumber: v.string(), // UQT-2026-001
    clientId: v.id("clients"),
    userId: v.id("users"),
    status: v.string(), // draft | in_progress | in_review | completed | rejected

    // Simple employee inputs
    inputData: v.object({
      capacityKW: v.number(),
      panelWattage: v.number(), // 590 or 610 (default 610)
      interestModel: v.string(), // flat | reducing
      tenureMonths: v.number(), // 60 or 72
      location: v.string(),
      roofType: v.string(), // RCC, Sheet, Mixed
      includeZeroExport: v.boolean(),
      zeroExportCapacity: v.optional(v.number()),
      notes: v.optional(v.string()),
    }),

    // Calculated summary (safe to show to clients)
    calculatedSummary: v.object({
      monthlyEMI: v.number(),
      totalPanels: v.number(),
      spaceRequired: v.number(), // sq.ft
      tenureYears: v.number(),
      estimatedSavingsPerMonth: v.number(),
      co2SavingsPerYear: v.number(), // kg
    }),

    currentVersion: v.number(),
    assignedTo: v.optional(v.id("users")),
    priority: v.optional(v.string()), // low | medium | high
    dueDate: v.optional(v.number()),

    // Document generation tracking
    generationStatus: v.optional(v.string()), // idle | generating | completed | failed
    generationStartedAt: v.optional(v.number()),
    lastGeneratedAt: v.optional(v.number()),
    generationProgress: v.optional(v.number()), // 0-100 percentage
    generationMessage: v.optional(v.string()), // Current step description

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_clientId", ["clientId"])
    .index("by_status", ["status"])
    .index("by_quotationNumber", ["quotationNumber"]),

  quotationVersions: defineTable({
    quotationId: v.id("quotations"),
    version: v.number(),
    filePath: v.optional(v.string()),
    fileId: v.optional(v.id("_storage")), // Convex file storage ID
    fileName: v.optional(v.string()), // Original filename
    fileSize: v.optional(v.number()), // File size in bytes
    fileType: v.string(), // docx
    changeDescription: v.string(),
    generatedAt: v.number(),
    generatedBy: v.id("users"),
  }).index("by_quotationId", ["quotationId"]),

  chatMessages: defineTable({
    quotationId: v.id("quotations"),
    role: v.string(), // user | assistant
    content: v.string(),
    resultVersionId: v.optional(v.id("quotationVersions")),
    createdAt: v.number(),
  }).index("by_quotationId", ["quotationId"]),

  activityLogs: defineTable({
    quotationId: v.optional(v.id("quotations")),
    clientId: v.optional(v.id("clients")),
    userId: v.id("users"),
    action: v.string(), // created | updated | status_changed | document_generated | downloaded
    details: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_quotationId", ["quotationId"])
    .index("by_userId", ["userId"])
    .index("by_createdAt", ["createdAt"]),

  // Settings for admin configuration
  settings: defineTable({
    key: v.string(),
    value: v.any(),
    updatedBy: v.id("users"),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),
});
