"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { useCurrentUser } from "@/lib/useCurrentUser";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatINR, getInitials } from "@/lib/utils";
import { ROOF_TYPES } from "@/types/quotation";
import {
  Plus,
  Search,
  Building2,
  Phone,
  Mail,
  MapPin,
  MoreVertical,
  FileText,
  Edit,
  Trash2,
  Zap,
  Loader2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

interface ClientFormData {
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  roofType: string;
  roofArea: number;
  avgMonthlyBill: number;
}

interface FormErrors {
  name?: string;
  email?: string;
  phone?: string;
}

const initialFormData: ClientFormData = {
  name: "",
  contactPerson: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  roofType: "RCC",
  roofArea: 0,
  avgMonthlyBill: 0,
};

function ClientCardSkeleton() {
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Skeleton className="h-12 w-12 rounded-full" />
            <div>
              <Skeleton className="h-5 w-32 mb-2" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>
          <Skeleton className="h-8 w-8 rounded" />
        </div>
        <div className="mt-4 space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function ClientsPage() {
  const { userId } = useCurrentUser();
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<ClientFormData>(initialFormData);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [editingClientId, setEditingClientId] = useState<Id<"clients"> | null>(null);
  const [cityFilter, setCityFilter] = useState<string>("all");

  const createClient = useMutation(api.clients.create);
  const updateClient = useMutation(api.clients.update);
  const deleteClient = useMutation(api.clients.remove);

  // Fetch clients with quotation counts
  const clients = useQuery(
    api.clients.listWithQuotationCounts,
    userId ? { userId } : "skip"
  );

  // Get unique cities for filter
  const uniqueCities = clients
    ? [...new Set(clients.map((c) => c.city).filter(Boolean))]
    : [];

  // Filter clients
  const filteredClients = (clients || []).filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.contactPerson?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.city?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCity = cityFilter === "all" || c.city === cityFilter;

    return matchesSearch && matchesCity;
  });

  // Form validation
  function validateForm(): boolean {
    const errors: FormErrors = {};

    if (!formData.name.trim()) {
      errors.name = "Company name is required";
    }

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = "Please enter a valid email address";
    }

    if (formData.phone && !/^[\d\s+\-()]{10,}$/.test(formData.phone)) {
      errors.phone = "Please enter a valid phone number";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  // Reset form
  function resetForm() {
    setFormData(initialFormData);
    setFormErrors({});
    setEditingClientId(null);
  }

  // Handle add client
  async function handleAddClient() {
    if (!validateForm()) return;

    if (!userId) {
      toast.error("Please login first");
      return;
    }

    setIsSubmitting(true);
    try {
      await createClient({
        name: formData.name,
        contactPerson: formData.contactPerson || undefined,
        email: formData.email || undefined,
        phone: formData.phone || undefined,
        address: formData.address || undefined,
        city: formData.city || undefined,
        state: formData.state || undefined,
        pincode: formData.pincode || undefined,
        roofType: formData.roofType || undefined,
        roofArea: formData.roofArea || undefined,
        avgMonthlyBill: formData.avgMonthlyBill || undefined,
        userId,
      });

      toast.success("Client added successfully!");
      setIsAddDialogOpen(false);
      resetForm();
    } catch (error) {
      toast.error("Failed to add client");
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  }

  // Handle edit client
  function openEditDialog(client: typeof clients extends (infer T)[] | undefined ? NonNullable<T> : never) {
    setEditingClientId(client._id);
    setFormData({
      name: client.name,
      contactPerson: client.contactPerson || "",
      email: client.email || "",
      phone: client.phone || "",
      address: client.address || "",
      city: client.city || "",
      state: client.state || "",
      pincode: client.pincode || "",
      roofType: client.roofType || "RCC",
      roofArea: client.roofArea || 0,
      avgMonthlyBill: client.avgMonthlyBill || 0,
    });
    setFormErrors({});
    setIsEditDialogOpen(true);
  }

  async function handleUpdateClient() {
    if (!validateForm() || !editingClientId) return;

    setIsSubmitting(true);
    try {
      await updateClient({
        id: editingClientId,
        name: formData.name,
        contactPerson: formData.contactPerson || undefined,
        email: formData.email || undefined,
        phone: formData.phone || undefined,
        address: formData.address || undefined,
        city: formData.city || undefined,
        state: formData.state || undefined,
        pincode: formData.pincode || undefined,
        roofType: formData.roofType || undefined,
        roofArea: formData.roofArea || undefined,
        avgMonthlyBill: formData.avgMonthlyBill || undefined,
      });

      toast.success("Client updated successfully!");
      setIsEditDialogOpen(false);
      resetForm();
    } catch (error) {
      toast.error("Failed to update client");
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  }

  // Handle delete client
  async function handleDeleteClient(clientId: Id<"clients">) {
    if (!confirm("Are you sure you want to delete this client?")) return;

    try {
      await deleteClient({ id: clientId });
      toast.success("Client deleted");
    } catch (error) {
      toast.error("Failed to delete client. They may have existing quotations.");
      console.error(error);
    }
  }

  // Client form component (reused for add and edit)
  function ClientForm({ onSubmit, submitLabel }: { onSubmit: () => void; submitLabel: string }) {
    return (
      <>
        <div className="grid grid-cols-2 gap-4 py-4">
          <div className="space-y-2">
            <Label>Company Name *</Label>
            <Input
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              placeholder="e.g., ABC Industries Pvt Ltd"
              className={formErrors.name ? "border-red-500" : ""}
            />
            {formErrors.name && (
              <p className="text-sm text-red-500">{formErrors.name}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label>Contact Person</Label>
            <Input
              value={formData.contactPerson}
              onChange={(e) =>
                setFormData({ ...formData, contactPerson: e.target.value })
              }
              placeholder="e.g., John Doe"
            />
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input
              type="email"
              value={formData.email}
              onChange={(e) =>
                setFormData({ ...formData, email: e.target.value })
              }
              placeholder="email@company.com"
              className={formErrors.email ? "border-red-500" : ""}
            />
            {formErrors.email && (
              <p className="text-sm text-red-500">{formErrors.email}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label>Phone</Label>
            <Input
              value={formData.phone}
              onChange={(e) =>
                setFormData({ ...formData, phone: e.target.value })
              }
              placeholder="+91 9876543210"
              className={formErrors.phone ? "border-red-500" : ""}
            />
            {formErrors.phone && (
              <p className="text-sm text-red-500">{formErrors.phone}</p>
            )}
          </div>
          <div className="col-span-2 space-y-2">
            <Label>Address</Label>
            <Input
              value={formData.address}
              onChange={(e) =>
                setFormData({ ...formData, address: e.target.value })
              }
              placeholder="Street address"
            />
          </div>
          <div className="space-y-2">
            <Label>City</Label>
            <Input
              value={formData.city}
              onChange={(e) =>
                setFormData({ ...formData, city: e.target.value })
              }
              placeholder="e.g., Hyderabad"
            />
          </div>
          <div className="space-y-2">
            <Label>State</Label>
            <Input
              value={formData.state}
              onChange={(e) =>
                setFormData({ ...formData, state: e.target.value })
              }
              placeholder="e.g., Telangana"
            />
          </div>
          <div className="space-y-2">
            <Label>Roof Type</Label>
            <Select
              value={formData.roofType}
              onValueChange={(v) =>
                setFormData({ ...formData, roofType: v })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROOF_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Available Roof Area (sq.ft)</Label>
            <Input
              type="number"
              value={formData.roofArea || ""}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  roofArea: parseInt(e.target.value) || 0,
                })
              }
              placeholder="e.g., 10000"
            />
          </div>
          <div className="space-y-2">
            <Label>Avg Monthly Bill (Rs.)</Label>
            <Input
              type="number"
              value={formData.avgMonthlyBill || ""}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  avgMonthlyBill: parseInt(e.target.value) || 0,
                })
              }
              placeholder="e.g., 150000"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              setIsAddDialogOpen(false);
              setIsEditDialogOpen(false);
              resetForm();
            }}
          >
            Cancel
          </Button>
          <Button
            className="bg-sage-600 hover:bg-sage-700"
            onClick={onSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {submitLabel === "Add Client" ? "Adding..." : "Saving..."}
              </>
            ) : (
              submitLabel
            )}
          </Button>
        </DialogFooter>
      </>
    );
  }

  // Loading state with skeleton
  if (clients === undefined) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Skeleton className="h-8 w-32 mb-2" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Skeleton className="h-10 w-32" />
        </div>
        <Card>
          <CardContent className="p-4">
            <div className="flex gap-4">
              <Skeleton className="h-10 w-80" />
              <Skeleton className="h-10 w-40" />
            </div>
          </CardContent>
        </Card>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <ClientCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Clients</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your solar installation clients ({clients.length} total)
          </p>
        </div>

        <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
          setIsAddDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button className="bg-sage-600 hover:bg-sage-700">
              <Plus className="h-4 w-4 mr-2" />
              Add Client
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Add New Client</DialogTitle>
              <DialogDescription>
                Enter the client details for solar quotation
              </DialogDescription>
            </DialogHeader>
            <ClientForm onSubmit={handleAddClient} submitLabel="Add Client" />
          </DialogContent>
        </Dialog>
      </div>

      {/* Search and Filter */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search clients by name, contact, email, or city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-10"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            {uniqueCities.length > 0 && (
              <Select value={cityFilter} onValueChange={setCityFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Filter by city" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Cities</SelectItem>
                  {uniqueCities.map((city) => (
                    <SelectItem key={city} value={city!}>
                      {city}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          {(searchQuery || cityFilter !== "all") && (
            <div className="mt-3 flex items-center gap-2 text-sm text-gray-500">
              <span>Showing {filteredClients.length} of {clients.length} clients</span>
              {(searchQuery || cityFilter !== "all") && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setCityFilter("all");
                  }}
                  className="text-sage-600 hover:text-sage-700 underline"
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Clients Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredClients.map((client) => (
          <Card key={client._id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <Avatar className="h-12 w-12 bg-sage-100">
                    <AvatarFallback className="bg-sage-100 text-sage-700 font-semibold">
                      {getInitials(client.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-semibold text-gray-900 line-clamp-1">
                      {client.name}
                    </h3>
                    <p className="text-sm text-gray-500">{client.contactPerson || "No contact"}</p>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                      <Link href={`/quotations/new?clientId=${client._id}`}>
                        <FileText className="h-4 w-4 mr-2" />
                        Create Quotation
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => openEditDialog(client)}>
                      <Edit className="h-4 w-4 mr-2" />
                      Edit Client
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-red-600"
                      onClick={() => handleDeleteClient(client._id)}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {/* Contact Info */}
              <div className="mt-4 space-y-2">
                {client.email && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Mail className="h-4 w-4 text-gray-400" />
                    <span className="truncate">{client.email}</span>
                  </div>
                )}
                {client.phone && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Phone className="h-4 w-4 text-gray-400" />
                    <span>{client.phone}</span>
                  </div>
                )}
                {(client.city || client.state) && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <MapPin className="h-4 w-4 text-gray-400" />
                    <span>
                      {[client.city, client.state].filter(Boolean).join(", ")}
                    </span>
                  </div>
                )}
              </div>

              {/* Property Info & Quotation Count */}
              <div className="mt-3 flex flex-wrap gap-2">
                {client.quotationCount > 0 && (
                  <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-200">
                    <FileText className="h-3 w-3 mr-1" />
                    {client.quotationCount} quotation{client.quotationCount !== 1 ? "s" : ""}
                  </Badge>
                )}
                {client.roofType && (
                  <Badge variant="outline" className="text-xs">
                    <Building2 className="h-3 w-3 mr-1" />
                    {client.roofType} Roof
                  </Badge>
                )}
                {client.roofArea && client.roofArea > 0 && (
                  <Badge variant="outline" className="text-xs">
                    {client.roofArea.toLocaleString()} sq.ft
                  </Badge>
                )}
                {client.avgMonthlyBill && client.avgMonthlyBill > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    <Zap className="h-3 w-3 mr-1" />
                    {formatINR(client.avgMonthlyBill)}/mo bill
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Empty State */}
      {filteredClients.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <Building2 className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-1">
              No clients found
            </h3>
            <p className="text-gray-500 mb-4">
              {searchQuery || cityFilter !== "all"
                ? "Try adjusting your search terms or filters"
                : "Add your first client to get started"}
            </p>
            {!searchQuery && cityFilter === "all" && (
              <Button
                className="bg-sage-600 hover:bg-sage-700"
                onClick={() => setIsAddDialogOpen(true)}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Client
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={(open) => {
        setIsEditDialogOpen(open);
        if (!open) resetForm();
      }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Client</DialogTitle>
            <DialogDescription>
              Update the client details
            </DialogDescription>
          </DialogHeader>
          <ClientForm onSubmit={handleUpdateClient} submitLabel="Save Changes" />
        </DialogContent>
      </Dialog>
    </div>
  );
}
