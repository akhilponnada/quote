import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const list = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("clients")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .order("desc")
      .collect();
  },
});

export const getById = query({
  args: { id: v.id("clients") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

export const search = query({
  args: { userId: v.id("users"), searchTerm: v.string() },
  handler: async (ctx, args) => {
    const clients = await ctx.db
      .query("clients")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .collect();

    const term = args.searchTerm.toLowerCase();
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        c.contactPerson?.toLowerCase().includes(term) ||
        c.email?.toLowerCase().includes(term) ||
        c.city?.toLowerCase().includes(term)
    );
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    contactPerson: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    address: v.optional(v.string()),
    city: v.optional(v.string()),
    state: v.optional(v.string()),
    pincode: v.optional(v.string()),
    gstNumber: v.optional(v.string()),
    avgMonthlyBill: v.optional(v.number()),
    avgUnitsConsumed: v.optional(v.number()),
    roofType: v.optional(v.string()),
    roofArea: v.optional(v.number()),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("clients", {
      ...args,
      createdAt: Date.now(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("clients"),
    name: v.optional(v.string()),
    contactPerson: v.optional(v.string()),
    email: v.optional(v.string()),
    phone: v.optional(v.string()),
    address: v.optional(v.string()),
    city: v.optional(v.string()),
    state: v.optional(v.string()),
    pincode: v.optional(v.string()),
    gstNumber: v.optional(v.string()),
    avgMonthlyBill: v.optional(v.number()),
    avgUnitsConsumed: v.optional(v.number()),
    roofType: v.optional(v.string()),
    roofArea: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    const cleanUpdates = Object.fromEntries(
      Object.entries(updates).filter(([, v]) => v !== undefined)
    );
    return await ctx.db.patch(id, cleanUpdates);
  },
});

export const remove = mutation({
  args: { id: v.id("clients") },
  handler: async (ctx, args) => {
    // Check if there are quotations for this client
    const quotations = await ctx.db
      .query("quotations")
      .withIndex("by_clientId", (q) => q.eq("clientId", args.id))
      .first();

    if (quotations) {
      throw new Error("Cannot delete client with existing quotations");
    }

    return await ctx.db.delete(args.id);
  },
});

export const getStats = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const clients = await ctx.db
      .query("clients")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .collect();

    return {
      total: clients.length,
      thisMonth: clients.filter(
        (c) => c.createdAt > Date.now() - 30 * 24 * 60 * 60 * 1000
      ).length,
    };
  },
});

export const listWithQuotationCounts = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const clients = await ctx.db
      .query("clients")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .order("desc")
      .collect();

    const clientsWithCounts = await Promise.all(
      clients.map(async (client) => {
        const quotations = await ctx.db
          .query("quotations")
          .withIndex("by_clientId", (q) => q.eq("clientId", client._id))
          .collect();
        return {
          ...client,
          quotationCount: quotations.length,
        };
      })
    );

    return clientsWithCounts;
  },
});
